#!/usr/bin/env node
// Durable learnings ledger and compaction bridge for improve-the-system and checkpoint-and-resume.
// Stores concise summaries only (never raw prompts or secrets) in ~/.engineering-system/learnings/learnings.jsonl.
// Usage:
//   learn.mjs add --kind <k> --summary <s> [--area <a>] [--evidence <e>] [--home DIR]
//   learn.mjs list [--status open|promoted|dismissed] [--home DIR]
//   learn.mjs resolve <id> --status promoted|dismissed --resolution <r> [--home DIR]
//   learn.mjs compact [--file <handoff.md>] [--max N] [--home DIR]
//   learn.mjs digest [--days N] [--home DIR]
//   learn.mjs query <text> [--kind k] [--area a] [--status s] [--limit N] [--json] [--home DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { findSecret } from '../hooks/guard-edit-core.mjs';
import { report as usageReport } from './usage-report.mjs';

export const KINDS = new Set(['correction', 'repeated-mistake', 'missing-check', 'navigation', 'tool-economy', 'no-op', 'incident']);
export const STATUSES = new Set(['open', 'promoted', 'dismissed']);
const USAGE = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 10).join('\n').replace(/^\/\/ ?/gm, '');

export const ledgerPath = (home = os.homedir()) =>
  process.env.ES_LEARNINGS_FILE || path.join(home, '.engineering-system/learnings/learnings.jsonl');

export function readEntries(file) {
  let raw = '';
  try { raw = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  const out = [];
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue;
    try { out.push(JSON.parse(line)); } catch { /* skip corrupt line */ }
  }
  return out;
}

function writeEntriesAtomic(file, entries) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, entries.map((e) => JSON.stringify(e)).join('\n') + (entries.length ? '\n' : ''));
  fs.renameSync(tmp, file);
}

function assertClean(label, value) {
  if (!value) return;
  const hit = findSecret(String(value), 'learnings.jsonl');
  if (hit) throw new Error(`${label} looks like a secret (${hit}); refusing to store it`);
}

export function addEntry(file, { kind, summary, area = '', evidence = '' }) {
  if (!KINDS.has(kind)) throw new Error(`invalid kind "${kind}" (expected: ${[...KINDS].join(', ')})`);
  const s = String(summary ?? '').trim();
  if (!s) throw new Error('summary is required');
  assertClean('summary', s);
  assertClean('evidence', evidence);
  assertClean('area', area);
  const entry = {
    id: crypto.randomBytes(4).toString('hex'),
    ts: new Date().toISOString(),
    kind,
    area: String(area).trim(),
    summary: s.slice(0, 240),
    evidence: String(evidence).trim().slice(0, 240),
    status: 'open',
    resolution: '',
  };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, JSON.stringify(entry) + '\n');
  return entry;
}

export function resolveEntry(file, id, { status, resolution = '' }) {
  if (!['promoted', 'dismissed'].includes(status)) throw new Error('status must be promoted or dismissed');
  assertClean('resolution', resolution);
  const entries = readEntries(file);
  const idx = entries.findIndex((e) => e.id === id);
  if (idx < 0) throw new Error(`learning id not found: ${id}`);
  entries[idx] = { ...entries[idx], status, resolution: String(resolution).trim().slice(0, 240), resolvedAt: new Date().toISOString() };
  writeEntriesAtomic(file, entries);
  return entries[idx];
}

export function compactBlock(file, { handoffFile = '', max = 10 } = {}) {
  const open = readEntries(file).filter((e) => e.status === 'open');
  const limit = Math.max(1, Math.min(12, Number(max) || 10));
  const lines = ['## Open learnings'];
  if (handoffFile) lines.push(`Handoff: \`${handoffFile}\``);
  if (!open.length) {
    lines.push('- none');
  } else {
    for (const e of open.slice(-limit)) {
      const area = e.area ? ` [${e.area}]` : '';
      lines.push(`- (${e.id}, ${e.kind}${area}) ${e.summary}`);
    }
    if (open.length > limit) lines.push(`- (+${open.length - limit} older open; run learn.mjs list --status open)`);
  }
  return lines.slice(0, 15).join('\n') + '\n';
}

// Case-insensitive substring match over summary/area/evidence (+kind via filter).
// Newest first; exact (kind, area, summary) duplicates collapse to the newest.
export function queryEntries(file, { text = '', kind = '', area = '', status = '', limit = 10 } = {}) {
  const q = String(text).toLowerCase();
  const seen = new Set();
  const out = [];
  const rows = readEntries(file)
    .filter((e) => !status || e.status === status)
    .filter((e) => !kind || e.kind === kind)
    .filter((e) => !area || (e.area || '').toLowerCase().includes(area.toLowerCase()))
    .sort((a, b) => String(b.ts).localeCompare(String(a.ts)));
  for (const e of rows) {
    if (q) {
      const hay = `${e.summary} ${e.area || ''} ${e.evidence || ''}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    const key = `${e.kind}|${e.area || ''}|${e.summary}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(e);
    if (out.length >= Math.max(1, Math.min(100, Number(limit) || 10))) break;
  }
  return out;
}

function parseArgs(argv) {
  const opts = {};
  const pos = [];
  const VAL = new Set(['--kind', '--summary', '--area', '--evidence', '--status', '--resolution', '--home', '--file', '--max', '--days', '--limit']);
  const BOOL = new Set(['--json']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') return { help: true };
    if (BOOL.has(a)) { opts[a.slice(2)] = true; continue; }
    if (VAL.has(a)) {
      if (i + 1 >= argv.length) throw new Error(`missing value for ${a}`);
      opts[a.slice(2)] = argv[++i];
      continue;
    }
    if (a.startsWith('-')) throw new Error(`unknown argument: ${a}`);
    pos.push(a);
  }
  return { cmd: pos[0], arg: pos[1], opts, extra: pos.slice(2) };
}

// Real path: the installed launcher is a symlink to this file.
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const parsed = parseArgs(process.argv.slice(2));
    if (parsed.help || !parsed.cmd) { console.log(USAGE); process.exit(parsed.help ? 0 : 2); }
    const isQuery = parsed.cmd === 'query';
    if (parsed.extra.length && !isQuery) throw new Error(`unexpected argument: ${parsed.extra[0]}`);
    const file = ledgerPath(parsed.opts.home || os.homedir());
    if (parsed.cmd === 'add') {
      const e = addEntry(file, parsed.opts);
      console.log(`added ${e.id} (${e.kind}): ${e.summary}`);
    } else if (parsed.cmd === 'list') {
      const filter = parsed.opts.status;
      if (filter && !STATUSES.has(filter)) throw new Error(`invalid status: ${filter}`);
      const rows = readEntries(file).filter((e) => !filter || e.status === filter);
      if (!rows.length) console.log('none');
      else for (const e of rows) console.log(`${e.id}\t${e.status}\t${e.kind}\t${e.area || '-'}\t${e.summary}`);
    } else if (parsed.cmd === 'resolve') {
      if (!parsed.arg) throw new Error('missing learning id');
      const e = resolveEntry(file, parsed.arg, parsed.opts);
      console.log(`resolved ${e.id} -> ${e.status}`);
    } else if (parsed.cmd === 'compact') {
      process.stdout.write(compactBlock(file, { handoffFile: parsed.opts.file, max: parsed.opts.max }));
    } else if (parsed.cmd === 'query') {
      const text = [parsed.arg, ...parsed.extra].filter(Boolean).join(' ');
      if (parsed.opts.status && !STATUSES.has(parsed.opts.status)) throw new Error(`invalid status: ${parsed.opts.status}`);
      if (parsed.opts.kind && !KINDS.has(parsed.opts.kind)) throw new Error(`invalid kind: ${parsed.opts.kind}`);
      const rows = queryEntries(file, { text, kind: parsed.opts.kind, area: parsed.opts.area, status: parsed.opts.status, limit: parsed.opts.limit });
      if (parsed.opts.json) { console.log(JSON.stringify(rows, null, 2)); }
      else if (!rows.length) console.log('none');
      else for (const e of rows) console.log(`${e.id}\t${e.status}\t${e.ts}\t${e.kind}\t${e.area || '-'}\t${e.summary}`);
    } else if (parsed.cmd === 'digest') {
      const days = Number(parsed.opts.days) || 30;
      const open = readEntries(file).filter((e) => e.status === 'open');
      console.log(`# Learnings digest (${open.length} open)\n`);
      for (const e of open) console.log(`- (${e.id}, ${e.kind}${e.area ? `, ${e.area}` : ''}) ${e.summary}${e.evidence ? ` — ${e.evidence}` : ''}`);
      if (!open.length) console.log('- no open learnings');
      console.log('\n' + usageReport(parsed.opts.home || os.homedir(), days).trim());
    } else {
      throw new Error(`unknown command: ${parsed.cmd}`);
    }
  } catch (e) {
    console.error(`learn: ${e.message}`);
    process.exit(2);
  }
}
