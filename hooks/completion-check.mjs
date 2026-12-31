#!/usr/bin/env node
// Stop hook: block finishing a turn when code was edited and no verification has passed since.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

import { EDIT_TOOLS, VERIFY, verification, reportsFailure, REASON, isCodeFile, isSpecFile, uncheckedCriteria, awaitsApproval, specReason, addsSuppression, suppressReason } from './completion-core.mjs';

// Events for one transcript entry (Claude Code or Codex rollout format): 'edit', 'verify' (Codex: the result is not read),
// { check } a check started, { suppress }, { spec }.
function events(e) {
  const out = [];
  const content = e?.message?.content;
  if (Array.isArray(content) && e.message.role === 'assistant') {
    for (const b of content) {
      if (b?.type !== 'tool_use') continue;
      if (EDIT_TOOLS.has(b.name)) {
        const fp = b.input?.file_path ?? b.input?.notebook_path;
        if (isCodeFile(fp)) out.push('edit');
        if (isCodeFile(fp) && addsSuppression(b.input)) out.push({ suppress: fp });
        if (isSpecFile(fp)) out.push({ spec: fp, cwd: e.cwd });
      }
      else if (b.name === 'Bash') {
        const command = String(b.input?.command ?? ''), v = verification(command);
        if (v) out.push({ check: b.id, command, hidden: v.hidden });
      }
    }
  }
  const p = e?.payload; // Codex rollout (format not verified against a live session)
  if (p?.type === 'function_call') {
    let a = {}; try { a = JSON.parse(p.arguments); } catch { /* ignore */ }
    const cmd = Array.isArray(a.command) ? a.command.join(' ') : a.cmd ?? a.command ?? '';
    if (VERIFY.test(String(cmd))) out.push('verify');
  } else if (p?.type === 'custom_tool_call' && p.name === 'apply_patch') {
    const files = [...String(p.input ?? '').matchAll(/^\*\*\* (?:Update|Add) File: (.+)$/gm)].map((m) => m[1].trim());
    if (files.some(isCodeFile)) out.push('edit');
  }
  return out;
}

// The end of a saved output, where runners print their summary. Empty when the file is gone: trust the status then.
function endOf(file, bytes = 1_000_000) {
  try {
    const fd = fs.openSync(file, 'r');
    try {
      const size = fs.fstatSync(fd).size, buf = Buffer.alloc(Math.min(size, bytes));
      fs.readSync(fd, buf, 0, buf.length, size - buf.length);
      return buf.toString('utf8');
    } finally { fs.closeSync(fd); }
  } catch { return ''; }
}

// Outcomes of started checks in one entry: [{ id, passed() }]. Read lazily, because only the latest one is judged.
// A background run answers twice: "running in background" (no outcome yet), then a task notification that carries
// its status, exit code and output file.
function outcomes(e, checks) {
  const out = [];
  const content = e?.message?.content;
  for (const b of Array.isArray(content) ? content : []) {
    const c = b?.type === 'tool_result' && checks.get(b.tool_use_id);
    if (!c) continue;
    const meta = e.toolUseResult ?? {};
    if (meta.backgroundTaskId) { c.task = meta.backgroundTaskId; continue; }
    const text = typeof b.content === 'string' ? b.content : (b.content ?? []).map((x) => x?.text ?? '').join('\n');
    out.push({ id: b.tool_use_id, passed: () => !(b.is_error || meta.interrupted || meta.hiddenRunFailure || (c.hidden && reportsFailure(`${meta.stdout ?? ''}\n${text}\n${meta.persistedOutputPath ? endOf(meta.persistedOutputPath) : ''}`, c.command))) });
  }
  const note = typeof content === 'string' ? content
    : Array.isArray(content) ? content.map((b) => (b?.type === 'text' ? b.text : '')).join('\n')
      : typeof e?.content === 'string' ? e.content : JSON.stringify(e?.attachment ?? '');
  for (const [, n] of note.matchAll(/<task-notification>([\s\S]*?)<\/task-notification>/g)) {
    const field = (t) => n.match(new RegExp(`<${t}>([^<]*)</${t}>`))?.[1];
    const c = checks.get(field('tool-use-id'));
    if (!c) continue;
    out.push({ id: field('tool-use-id'), passed: () => {
      if (field('status') !== 'completed' || /exit code [1-9]/.test(field('summary') ?? '')) return false;
      return !(c.hidden && reportsFailure(endOf(field('output-file')), c.command));
    } });
  }
  return out;
}

async function needsVerification(file, sessionId, running) {
  let edited = false, unchecked = false; // unchecked: the last edit has no check after it
  let outcome = null; // of `latest`, once known
  let latest = null; // the newest check since the last edit; only its outcome counts
  const checks = new Map();
  const specs = new Map();
  const suppressed = new Set();
  const rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity });
  for await (const line of rl) {
    // A real user message starts a new turn: suppressions from earlier turns were already raised.
    if (line.includes('"type":"user"') && !line.includes('tool_result')) suppressed.clear();
    if (!line.includes('tool_use') && !line.includes('function_call') && !line.includes('custom_tool_call') && !(checks.size && line.includes('<task-notification>'))) continue;
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (e.type === 'api-request-blob') continue;
    if (sessionId && e.sessionId && e.sessionId !== sessionId) continue;
    for (const ev of events(e)) {
      if (typeof ev === 'object' && ev.suppress) suppressed.add(ev.suppress);
      else if (typeof ev === 'object' && ev.spec) specs.set(ev.spec, ev.cwd);
      else if (ev.check) { checks.set(ev.check, ev); latest = ev.check; outcome = null; unchecked = false; }
      else { edited ||= ev === 'edit'; unchecked = ev === 'edit'; latest = outcome = null; }
    }
    for (const o of outcomes(e, checks)) if (o.id === latest) outcome = o;
  }
  // A check still running in the background is not a claim to be done: the hook runs again when it ends.
  const waiting = latest !== null && !outcome && running.has(checks.get(latest).task);
  const pending = edited && !waiting && (unchecked || (latest !== null && !outcome?.passed()));
  return { pending, specs, suppressed };
}

let data = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => (data += c));
process.stdin.on('end', async () => {
  try {
    const input = JSON.parse(data);
    if (input.stop_hook_active || !input.transcript_path) return;
    const { pending, specs, suppressed } = await needsVerification(input.transcript_path, input.session_id, new Set((input.background_tasks ?? []).map((t) => t.id)));
    const reasons = [];
    for (const [p, cwd] of specs) {
      let text; try { text = fs.readFileSync(path.resolve(cwd ?? input.cwd ?? '.', p), 'utf8'); } catch { continue; }
      if (awaitsApproval(p, text)) continue;
      const n = uncheckedCriteria(text);
      if (n > 0) reasons.push(specReason(p, n));
    }
    if (pending) reasons.push(REASON);
    if (suppressed.size) reasons.push(suppressReason([...suppressed].map((f) => path.basename(f))));
    if (reasons.length) process.stdout.write(JSON.stringify({ decision: 'block', reason: reasons.join(' ') }));
  } catch (e) {
    process.stderr.write(`completion-check: ignored internal error: ${e?.message}\n`);
  }
});
