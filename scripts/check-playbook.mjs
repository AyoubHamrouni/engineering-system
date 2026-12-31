#!/usr/bin/env node
// Checks PLAYBOOK.md against the repo: every play names a skill that exists, every skill
// folder is named in the plays section, and every repo path/hook/agent it names exists.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export function check(root = ROOT) {
  const errors = [];
  const text = readFileSync(join(root, 'PLAYBOOK.md'), 'utf8');
  const skills = readdirSync(join(root, 'skills'), { withFileTypes: true })
    .filter((d) => d.isDirectory()).map((d) => d.name);
  const start = text.indexOf('## 4. The plays');
  const end = text.indexOf('## 5.');
  if (start < 0 || end < 0) return ['PLAYBOOK.md: plays section (## 4 ... ## 5) not found'];
  const plays = text.slice(start, end);
  const ticks = (s) => [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  // one row per play in the table
  const rows = plays.split('\n').filter((l) => /^\| \d+ \|/.test(l));
  if (rows.length !== 13) errors.push(`expected 13 plays, found ${rows.length}`);
  for (const r of rows) {
    const cells = r.split('|').map((c) => c.trim());
    const named = ticks(cells[4]).filter((n) => skills.includes(n));
    if (!named.length) errors.push(`play ${cells[1]} (${cells[2]}) names no skill that exists`);
  }
  const named = new Set(ticks(plays));
  for (const s of skills) if (!named.has(s)) errors.push(`skill ${s} is not named by any play`);
  // paths, hooks and agents named anywhere
  const dirs = ['skills/', 'hooks/', 'scripts/', 'templates/', 'agents/', 'core/', 'docs/', 'evals/', 'adapters/', '.github/'];
  for (const t of new Set(ticks(text))) {
    if (t.includes('<') || t.includes('*') || t.includes(' ')) continue;
    if (dirs.some((d) => t.startsWith(d)) || /^(PLAYBOOK|SCOPE|GAPS|VALIDATION|QUICKSTART|README)\.md$/.test(t)) {
      if (!existsSync(join(root, t))) errors.push(`path does not exist: ${t}`);
    }
  }
  for (const h of ['guard-command', 'guard-mcp', 'guard-edit', 'completion-check', 'skill-hint']) {
    if (text.includes('`' + h + '`') && !existsSync(join(root, 'hooks', h + '.mjs'))) errors.push(`hook missing: hooks/${h}.mjs`);
  }
  if (text.includes('`reviewer` agent') && !existsSync(join(root, 'agents', 'reviewer.md'))) errors.push('agent missing: agents/reviewer.md');
  return errors;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const errors = check();
  for (const e of errors) console.error('playbook: ' + e);
  console.log(`playbook: ${errors.length} error(s)`);
  process.exit(errors.length ? 1 : 0);
}
