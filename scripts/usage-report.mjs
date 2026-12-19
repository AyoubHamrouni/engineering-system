#!/usr/bin/env node
// Usage ledger: how often each skill was used, per agent. Names and counts only; no prompt or file content is kept.
// Reads local history read-only: Claude Code and Pi transcripts, Codex rollouts, the OpenCode database (sqlite3 -readonly),
// and the skill-hint log written by hooks/skill-hint.mjs.
// Usage: node scripts/usage-report.mjs [--home DIR] [--days N] [--out FILE]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const NAME = /^[a-z0-9][a-z0-9:_-]{0,63}$/i;
const ok = (n) => typeof n === 'string' && NAME.test(n);

function* files(dir, ext) {
  let ents = [];
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* files(p, ext);
    else if (e.name.endsWith(ext)) yield p;
  }
}
const recent = (p, since) => { try { return fs.statSync(p).mtimeMs >= since; } catch { return false; } };
const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);

export function claudeCounts(home, since) {
  const m = new Map();
  for (const f of files(path.join(home, '.claude/projects'), '.jsonl')) {
    if (!recent(f, since)) continue;
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      if (!line.includes('"name":"Skill"')) continue;
      try {
        const c = JSON.parse(line)?.message?.content;
        if (Array.isArray(c)) for (const x of c) if (x?.type === 'tool_use' && x.name === 'Skill' && ok(x.input?.skill)) bump(m, x.input.skill);
      } catch { /* skip */ }
    }
  }
  return m;
}

// Codex and Pi load a skill by reading its SKILL.md; count those reads in tool calls only.
const SKILL_READ = /skills\/([a-z0-9][a-z0-9_-]*)\/SKILL\.md/gi;
export function fileReadCounts(dir, since, isCall) {
  const m = new Map();
  for (const f of files(dir, '.jsonl')) {
    if (!recent(f, since)) continue;
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      if (!isCall(line)) continue;
      const seen = new Set();
      for (const mm of line.matchAll(SKILL_READ)) seen.add(mm[1]);
      for (const n of seen) bump(m, n);
    }
  }
  return m;
}
export const codexCounts = (home, since) => fileReadCounts(path.join(home, '.codex/sessions'), since, (l) => /"type":"(function_call|local_shell_call|custom_tool_call)"/.test(l));
export const piCounts = (home, since) => fileReadCounts(path.join(home, '.pi/agent/sessions'), since, (l) => /"type":"toolCall"|"toolCall"|"tool_call"|"toolUse"/.test(l) && !/"role":"user"/.test(l));

export function opencodeCounts(home, since) {
  const m = new Map();
  if (!Number.isFinite(since)) return m;
  const db = path.join(home, '.local/share/opencode/opencode.db');
  if (!fs.existsSync(db)) return m;
  try {
    const out = execFileSync('sqlite3', ['-readonly', db,
      `select json_extract(data,'$.state.input.name'), count(*) from part where json_extract(data,'$.tool')='skill' and time_created >= ${Math.floor(since)} group by 1`],
    { encoding: 'utf8', timeout: 60000 });
    for (const l of out.split('\n')) { const [n, c] = l.split('|'); if (ok(n)) m.set(n, Number(c)); }
  } catch { /* sqlite3 missing or db busy: report nothing */ }
  return m;
}

export function hintCounts(home, since) {
  const m = new Map();
  const f = path.join(home, '.engineering-system/usage/hints.log');
  let t = '';
  try { t = fs.readFileSync(f, 'utf8'); } catch { return m; }
  for (const l of t.split('\n')) {
    const [ts, names] = l.split('\t');
    if (!names || Date.parse(ts) < since) continue;
    for (const n of names.split(',')) if (ok(n)) bump(m, n);
  }
  return m;
}

export function report(home, days = 30) {
  const since = Date.now() - days * 86400000;
  const sources = {
    'claude-code': claudeCounts(home, since),
    codex: codexCounts(home, since),
    opencode: opencodeCounts(home, since),
    pi: piCounts(home, since),
    'skill-hints shown': hintCounts(home, since),
  };
  const installed = new Set();
  for (const d of ['.claude/skills', '.agents/skills', '.gemini/config/skills', '.config/opencode/skills']) {
    try { for (const n of fs.readdirSync(path.join(home, d))) if (ok(n)) installed.add(n); } catch { /* absent */ }
  }
  const used = new Set();
  for (const [k, m] of Object.entries(sources)) if (k !== 'skill-hints shown') for (const n of m.keys()) used.add(n);
  const lines = [`# Skill usage, last ${days} days`, '', 'Names and counts only. Reads: skill calls (Claude Code, OpenCode), SKILL.md reads (Codex, Pi), hints shown.', ''];
  for (const [k, m] of Object.entries(sources)) {
    lines.push(`## ${k}`);
    const rows = [...m].sort((a, b) => b[1] - a[1]);
    lines.push(rows.length ? rows.map(([n, c]) => `- ${n}: ${c}`).join('\n') : '- none');
    lines.push('');
  }
  const idle = [...installed].filter((n) => !used.has(n)).sort();
  lines.push('## Installed but not used in this window', idle.length ? idle.join(', ') : 'none', '', 'Not used means no evidence in the history above, not proof of no value. Review before removing.');
  return lines.join('\n') + '\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const opt = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
  const home = opt('--home', os.homedir());
  const days = Number(opt('--days', 30));
  const text = report(home, days);
  const out = opt('--out', path.join(home, '.engineering-system/usage', `report-${new Date().toISOString().slice(0, 10)}.md`));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, text);
  process.stdout.write(text + `\nSaved to ${out}\n`);
}
