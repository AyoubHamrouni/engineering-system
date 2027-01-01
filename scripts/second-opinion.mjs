#!/usr/bin/env node
// Second-vendor review: hand a diff (+ optional spec) to a different model
// family's CLI and save its findings. Different vendors have different blind
// spots, so this catches what the author's model family tends to miss.
//
//   second-opinion.mjs [--base BRANCH] [--spec FILE] [--diff FILE] [--vendor codex|gemini|opencode]
//                      [--out FILE] [--timeout SEC] [--allow-truncated]
//
// Reviews the repo you run it in: everything since it left the default branch, uncommitted edits
// included. --base HEAD reviews uncommitted edits only. An oversized diff or spec is refused, not cut.
// Vendor detection order: codex, gemini, opencode — first installed wins,
// skipping the vendor matching the current agent (CODEX_*/GEMINI_*/OPENCODE_*
// env) and any that failed in the last 7 days; if one fails, the next is tried. --vendor forces
// one. Output lands in that repo's .agent-work/second-opinion/ by default. Best-effort:
// no vendor that answers exits 1 with a clear message, never hangs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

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

// A vendor that could not answer (no sign-in, no quota, a hang) is skipped for a week, so that
// every review does not wait for it again. A success clears it.
const FAILED = () => path.join(os.homedir(), '.engineering-system/second-opinion-failed.json');
const SKIP_MS = 7 * 24 * 3600_000;
export function failedVendors(now = Date.now()) {
  let all = {}; try { all = JSON.parse(fs.readFileSync(FAILED(), 'utf8')); } catch { /* none recorded */ }
  return Object.fromEntries(Object.entries(all ?? {}).filter(([v, at]) => VENDORS[v] && now - Date.parse(at) >= 0 && now - Date.parse(at) < SKIP_MS));
}
function remember(vendor, ok) {
  const all = failedVendors();
  if (ok) { if (!(vendor in all)) return; delete all[vendor]; } else all[vendor] = new Date().toISOString();
  try { fs.mkdirSync(path.dirname(FAILED()), { recursive: true }); fs.writeFileSync(FAILED(), JSON.stringify(all) + '\n'); } catch { /* only costs a retry */ }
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
    if (a === '--allow-truncated') { opts.allowTruncated = true; continue; }
    if (VAL.has(a)) {
      if (i + 1 >= argv.length) throw new Error(`missing value for ${a}`);
      opts[a.slice(2)] = argv[++i];
      continue;
    }
    throw new Error(`unknown argument: ${a}`);
  }
  return { opts };
}

function git(cwd, ...args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return r.status === 0 ? r.stdout.trim() : null;
}

function defaultBranch(root) {
  const candidates = [git(root, 'symbolic-ref', '--short', 'refs/remotes/origin/HEAD'), 'origin/main', 'origin/master', 'main', 'master'];
  return candidates.find((b) => b && git(root, 'rev-parse', '--verify', '--quiet', `${b}^{commit}`) !== null);
}

function getDiff(opts, root) {
  if (opts.diff) return { text: fs.readFileSync(opts.diff, 'utf8'), source: opts.diff };
  const base = opts.base || defaultBranch(root);
  if (!base) throw new Error('no default branch found; pass --base');
  const from = git(root, 'merge-base', base, 'HEAD');
  if (!from) throw new Error(`no common history between ${base} and HEAD`);
  const text = git(root, 'diff', '--no-ext-diff', '--no-textconv', '--no-color', from); // not the user's own diff settings
  if (text === null) throw new Error(`git diff ${from} failed`);
  const untracked = (git(root, 'ls-files', '--others', '--exclude-standard') || '').split('\n').filter(Boolean);
  if (untracked.length) console.error(`second-opinion: ${untracked.length} untracked file(s) not reviewed (git add them first): ${untracked.slice(0, 5).join(', ')}`);
  if (!text) throw new Error(`empty diff since ${base} — nothing to review`);
  return { text, source: `git diff ${from.slice(0, 12)} (since ${base}, uncommitted edits included)` };
}

export function runReview(vendor, prompt, { cwd = process.cwd(), timeoutSec = 180, spawn = spawnSync } = {}) {
  const v = VENDORS[vendor];
  if (!v) throw new Error(`unknown vendor "${vendor}" (expected: ${Object.keys(VENDORS).join(', ')})`);
  const r = spawn(v.bin, v.args(prompt), { cwd, encoding: 'utf8', timeout: timeoutSec * 1000, maxBuffer: 32 * 1024 * 1024 });
  return { status: r.status, error: r.error?.message || '', stdout: r.stdout || '', stderr: r.stderr || '' };
}

function main() {
  const { help, opts } = parseArgs(process.argv.slice(2));
  if (help) {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 15).join('\n').replace(/^\/\/ ?/gm, ''));
    return;
  }
  const skipped = opts.vendor ? {} : failedVendors();
  const vendors = opts.vendor ? [opts.vendor] : findVendors().filter((v) => !(v in skipped));
  for (const [v, at] of Object.entries(skipped)) console.error(`second-opinion: skipping ${v}, it could not answer on ${at.slice(0, 10)} (--vendor ${v} tries again)`);
  if (!vendors.length) {
    console.error('second-opinion: no second vendor available, so nothing was reviewed. Report a same-model review.');
    process.exit(1);
  }
  const top = git(process.cwd(), 'rev-parse', '--show-toplevel');
  if (!top && !opts.diff) throw new Error(`not inside a git repo: ${process.cwd()}. Run it in the repo to review, or pass --diff.`);
  const root = top ?? process.cwd();
  const { text: diff, source } = getDiff(opts, root);
  const spec = opts.spec ? fs.readFileSync(opts.spec, 'utf8') : '';
  if (!opts.allowTruncated) for (const [what, text, max] of [['diff', diff, MAX_DIFF], ['spec', spec, MAX_SPEC]]) {
    if (text.length > max) throw new Error(`the ${what} is ${text.length} characters and only ${max} would be reviewed. Review it in parts with --diff FILE, or pass --allow-truncated.`);
  }
  const prompt = buildPrompt({ spec, diff });
  // Linux allows about 128 KB in one argument; past that no vendor can even start
  if (Buffer.byteLength(prompt) > 120_000) throw new Error('the diff and spec are too large to hand over in one piece. Review them in parts with --diff FILE.');
  const timeout = Math.max(10, parseInt(opts.timeout || '180', 10));
  const outDir = path.join(root, '.agent-work/second-opinion');
  fs.mkdirSync(outDir, { recursive: true });
  for (const vendor of vendors) if (review(vendor)) return;
  process.exit(1);

  function review(vendor) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const out = opts.out ? path.resolve(opts.out) : path.join(outDir, `${stamp}-${vendor}.md`);

    const r = runReview(vendor, prompt, { cwd: root, timeoutSec: timeout });
    const body = [
      `# Second opinion — ${vendor}`,
      `Date: ${new Date().toISOString()}`,
      `Repo: ${root}`,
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
    console.log(`repo ${root}`);
    console.log(`vendor ${vendor} · diff from ${source}`);
    console.log(`saved ${out}`);
    const ok = r.status === 0 && !r.error && Boolean(r.stdout.trim()); // a vendor stopped by the timeout can still exit 0
    remember(vendor, ok);
    if (!ok) console.error(r.status === 0 && !r.error ? `second-opinion: ${vendor} gave no output, so nothing was reviewed — see ${out}` : `second-opinion: ${vendor} failed (${r.error || `exit ${r.status}`}) — see ${out}`);
    return ok;
  }
}

// Real path: the installed launcher is a symlink to this file.
const isMain = process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) { try { main(); } catch (e) { console.error('second-opinion: ' + (e.message || e)); process.exit(1); } }
