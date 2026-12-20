#!/usr/bin/env node
// Second-vendor review: hand a diff (+ optional spec) to a different model
// family's CLI and save its findings. Different vendors have different blind
// spots, so this catches what the author's model family tends to miss.
//
//   second-opinion.mjs [--base main] [--spec FILE] [--diff FILE] [--vendor codex|gemini|opencode]
//                      [--out FILE] [--timeout SEC]
//
// Vendor detection order: codex, gemini, opencode — first installed wins,
// skipping the vendor matching the current agent (CODEX_*/GEMINI_*/OPENCODE_*
// env). Output lands in .agent-work/second-opinion/ by default. Best-effort:
// a missing CLI or a failed run exits 1 with a clear message, never hangs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_DIFF = 60_000;
const MAX_SPEC = 20_000;

// vendor -> { bin, args(prompt) } — non-interactive invocations only.
export const VENDORS = {
  codex: { bin: 'codex', args: (p) => ['exec', '--sandbox', 'read-only', p] },
  gemini: { bin: 'gemini', args: (p) => ['-p', p] },
  opencode: { bin: 'opencode', args: (p) => ['run', p] },
};

// Which vendor is "self" for this session, if detectable.
export function selfVendor(env = process.env) {
  if (env.CODEX_CI || env.CODEX_SANDBOX || env.CODEX_SESSION_ID || env.CODEX_THREAD_ID) return 'codex';
  if (env.GEMINI_CLI || env.GEMINI_SESSION_ID) return 'gemini';
  if (env.OPENCODE || env.OPENCODE_SESSION_ID) return 'opencode';
  return null;
}

export function findVendors({ env = process.env, which = (b) => spawnSync('which', [b], { encoding: 'utf8' }).status === 0 } = {}) {
  const self = selfVendor(env);
  return Object.keys(VENDORS).filter((v) => v !== self && which(VENDORS[v].bin));
}

export function buildPrompt({ spec = '', diff = '', truncated = false }) {
  return [
    'You are a hostile code reviewer from a different model family. Review the diff below against the spec (if given).',
    'Look for: real bugs, missed edge cases, broken callers, security issues, claims the diff does not support, and simpler alternatives the author missed.',
    'Do NOT praise. Do NOT restate the diff. Output findings grouped Must / Should / Nice, each with file:line and a one-line reason. If clean, say "no findings" and name what you checked.',
    '',
    spec ? `## Spec\n${spec.slice(0, MAX_SPEC)}${spec.length > MAX_SPEC ? '\n[spec truncated]' : ''}\n` : '',
    `## Diff${truncated ? ' (truncated)' : ''}\n\`\`\`diff\n${diff.slice(0, MAX_DIFF)}${diff.length > MAX_DIFF ? '\n[diff truncated]' : ''}\n\`\`\``,
  ].filter(Boolean).join('\n');
}

export function parseArgs(argv) {
  const opts = {};
  const VAL = new Set(['--base', '--spec', '--diff', '--vendor', '--out', '--timeout']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') return { help: true };
    if (VAL.has(a)) {
      if (i + 1 >= argv.length) throw new Error(`missing value for ${a}`);
      opts[a.slice(2)] = argv[++i];
      continue;
    }
    throw new Error(`unknown argument: ${a}`);
  }
  return { opts };
}

function getDiff(opts, cwd) {
  if (opts.diff) return { text: fs.readFileSync(opts.diff, 'utf8'), source: opts.diff };
  const base = opts.base || 'HEAD';
  const range = base === 'HEAD' ? 'HEAD' : `${base}...HEAD`;
  const r = spawnSync('git', ['diff', range], { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git diff failed: ${(r.stderr || '').trim()}`);
  if (!r.stdout.trim()) throw new Error('empty diff — nothing to review');
  return { text: r.stdout, source: `git diff ${range}` };
}

export function runReview(vendor, prompt, { cwd = ROOT, timeoutSec = 180, spawn = spawnSync } = {}) {
  const v = VENDORS[vendor];
  if (!v) throw new Error(`unknown vendor "${vendor}" (expected: ${Object.keys(VENDORS).join(', ')})`);
  const r = spawn(v.bin, v.args(prompt), { cwd, encoding: 'utf8', timeout: timeoutSec * 1000, maxBuffer: 32 * 1024 * 1024 });
  return { status: r.status, error: r.error?.message || '', stdout: r.stdout || '', stderr: r.stderr || '' };
}

function main() {
  const { help, opts } = parseArgs(process.argv.slice(2));
  if (help) {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 12).join('\n').replace(/^\/\/ ?/gm, ''));
    return;
  }
  const vendors = opts.vendor ? [opts.vendor] : findVendors();
  if (!vendors.length) {
    console.error('second-opinion: no second-vendor CLI found (looked for codex, gemini, opencode). Install one, or pass --vendor.');
    process.exit(1);
  }
  const vendor = vendors[0];
  const { text: diff, source } = getDiff(opts, ROOT);
  const spec = opts.spec ? fs.readFileSync(opts.spec, 'utf8') : '';
  const prompt = buildPrompt({ spec, diff });
  const timeout = Math.max(10, parseInt(opts.timeout || '180', 10));
  const outDir = path.join(ROOT, '.agent-work/second-opinion');
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const out = opts.out ? path.resolve(opts.out) : path.join(outDir, `${stamp}-${vendor}.md`);

  const r = runReview(vendor, prompt, { cwd: ROOT, timeoutSec: timeout });
  const body = [
    `# Second opinion — ${vendor}`,
    `Date: ${new Date().toISOString()}`,
    `Source: ${source}${opts.spec ? ` · spec: ${opts.spec}` : ''}`,
    `Exit: ${r.status ?? 'timeout/error'}${r.error ? ` (${r.error})` : ''}`,
    '',
    '## Output',
    '',
    r.stdout.trim() || '(no stdout)',
    r.stderr.trim() ? `\n## Stderr\n\n${r.stderr.trim().slice(0, 4000)}` : '',
  ].join('\n');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, body + '\n');
  console.log(`vendor ${vendor} · diff from ${source}`);
  console.log(`saved ${out}`);
  if (r.status !== 0) { console.error(`second-opinion: ${vendor} exited ${r.status ?? 'error'} — see ${out}`); process.exit(1); }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) { try { main(); } catch (e) { console.error('second-opinion: ' + (e.message || e)); process.exit(1); } }
