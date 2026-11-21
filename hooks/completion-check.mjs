#!/usr/bin/env node
// Stop hook: block finishing a turn when code was edited after the last verification run.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

import { EDIT_TOOLS, VERIFY, REASON, isCodeFile, isSpecFile, uncheckedCriteria, specReason } from './completion-core.mjs';

// Returns [{kind:'edit'|'verify'}] for one transcript entry (Claude Code or Codex rollout format).
function events(e) {
  const out = [];
  const content = e?.message?.content;
  if (Array.isArray(content) && e.message.role === 'assistant') {
    for (const b of content) {
      if (b?.type !== 'tool_use') continue;
      if (EDIT_TOOLS.has(b.name)) {
        const fp = b.input?.file_path ?? b.input?.notebook_path;
        if (isCodeFile(fp)) out.push('edit');
        if (isSpecFile(fp)) out.push({ spec: fp, cwd: e.cwd });
      }
      else if (b.name === 'Bash' && VERIFY.test(String(b.input?.command ?? ''))) out.push('verify');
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

async function needsVerification(file, sessionId) {
  let pending = false;
  const specs = new Map();
  const rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line.includes('tool_use') && !line.includes('function_call') && !line.includes('custom_tool_call')) continue;
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (e.type === 'api-request-blob') continue;
    if (sessionId && e.sessionId && e.sessionId !== sessionId) continue;
    for (const ev of events(e)) {
      if (typeof ev === 'object') specs.set(ev.spec, ev.cwd);
      else pending = ev === 'edit';
    }
  }
  return { pending, specs };
}

let data = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => (data += c));
process.stdin.on('end', async () => {
  try {
    const input = JSON.parse(data);
    if (input.stop_hook_active || !input.transcript_path) return;
    const { pending, specs } = await needsVerification(input.transcript_path, input.session_id);
    const reasons = [];
    for (const [p, cwd] of specs) {
      let text; try { text = fs.readFileSync(path.resolve(cwd ?? input.cwd ?? '.', p), 'utf8'); } catch { continue; }
      const n = uncheckedCriteria(text);
      if (n > 0) reasons.push(specReason(p, n));
    }
    if (pending) reasons.push(REASON);
    if (reasons.length) process.stdout.write(JSON.stringify({ decision: 'block', reason: reasons.join(' ') }));
  } catch (e) {
    process.stderr.write(`completion-check: ignored internal error: ${e?.message}\n`);
  }
});
