import './tmp-clean.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { VENDORS, selfVendor, findVendors, buildPrompt, parseArgs, runReview } from './second-opinion.mjs';

test('selfVendor detects codex/gemini/opencode env, ignores claude', () => {
  assert.equal(selfVendor({ CODEX_CI: '1' }), 'codex');
  assert.equal(selfVendor({ GEMINI_SESSION_ID: 'x' }), 'gemini');
  assert.equal(selfVendor({ OPENCODE: '1' }), 'opencode');
  assert.equal(selfVendor({ CLAUDECODE: '1' }), null);
  assert.equal(selfVendor({}), null);
});

test('findVendors skips self and missing binaries, keeps order', () => {
  const which = (b) => ['codex', 'gemini'].includes(b);
  assert.deepEqual(findVendors({ env: {}, which }), ['codex', 'gemini']);
  assert.deepEqual(findVendors({ env: { CODEX_CI: '1' }, which }), ['gemini']);
  assert.deepEqual(findVendors({ env: {}, which: () => false }), []);
});

test('buildPrompt includes spec, diff, truncation markers', () => {
  const p = buildPrompt({ spec: 'do the thing', diff: 'diff --git a/x b/x' });
  assert.match(p, /hostile code reviewer/);
  assert.match(p, /do the thing/);
  assert.match(p, /diff --git/);
  const big = buildPrompt({ spec: 's'.repeat(30_000), diff: 'd'.repeat(70_000) });
  assert.match(big, /spec truncated/);
  assert.match(big, /diff truncated/);
});

test('parseArgs handles values and rejects unknowns', () => {
  assert.deepEqual(parseArgs(['--base', 'main', '--vendor', 'gemini']).opts, { base: 'main', vendor: 'gemini' });
  assert.throws(() => parseArgs(['--bogus']), /unknown argument/);
  assert.throws(() => parseArgs(['--base']), /missing value/);
  assert.equal(parseArgs(['--help']).help, true);
});

test('runReview invokes vendor args and returns output', () => {
  const calls = [];
  const spawn = (bin, args) => { calls.push([bin, args[0], args.length]); return { status: 0, stdout: 'ok', stderr: '' }; };
  const r = runReview('codex', 'PROMPT', { spawn });
  assert.equal(r.stdout, 'ok');
  assert.deepEqual(calls[0][0], 'codex');
  assert.equal(calls[0][1], 'exec');
  assert.ok(calls[0][2] >= 3);
  assert.throws(() => runReview('nope', 'x'), /unknown vendor/);
});

test('vendor table has non-interactive invocations', () => {
  for (const [name, v] of Object.entries(VENDORS)) {
    assert.ok(v.bin && typeof v.args === 'function', name);
    const args = v.args('P');
    assert.ok(args.includes('P'), `${name} prompt not passed`);
  }
});

// ---- which repo and which changes are reviewed, run for real against a stub vendor
const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'second-opinion.mjs');
const git = (cwd, ...a) => { const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { cwd, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
function otherRepo() {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'so-')));
  const repo = path.join(root, 'other'), bin = path.join(root, 'bin');
  fs.mkdirSync(path.join(repo, 'sub'), { recursive: true }); fs.mkdirSync(bin);
  // The stub answers with the prompt it was given, so the saved file shows what would be reviewed.
  fs.writeFileSync(path.join(bin, 'gemini'), '#!/bin/sh\necho "cwd=$(pwd)"\nprintf "%s" "$2"\n', { mode: 0o755 });
  git(repo, 'init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(repo, 'sub/a.txt'), 'one\n');
  git(repo, 'add', '.'); git(repo, 'commit', '-qm', 'one');
  git(repo, 'checkout', '-qb', 'feature');
  const env = { ...process.env, HOME: root, PATH: `${bin}:${process.env.PATH}` };
  for (const k of Object.keys(env)) if (/^(CODEX|GEMINI|OPENCODE)/.test(k)) delete env[k];
  const any = (cwd, ...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: 'utf8', env });
  const run = (cwd, ...args) => any(cwd, '--vendor', 'gemini', ...args);
  const saved = (r) => fs.readFileSync(r.stdout.match(/^saved (.+)$/m)[1], 'utf8');
  return { repo, run, any, saved, bin, root };
}

test('reviews the repo it is run in: commits and uncommitted edits since the default branch', () => {
  const { repo, run, saved } = otherRepo();
  fs.writeFileSync(path.join(repo, 'sub/a.txt'), 'one\nCOMMITTED\n');
  git(repo, 'commit', '-qam', 'two');
  fs.appendFileSync(path.join(repo, 'sub/a.txt'), 'UNCOMMITTED\n');
  fs.writeFileSync(path.join(repo, 'new.txt'), 'x');
  const r = run(path.join(repo, 'sub'));
  assert.equal(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes(`repo ${repo}`), r.stdout);
  assert.match(r.stderr, /1 untracked file/);
  const body = saved(r);
  assert.ok(r.stdout.includes(`saved ${path.join(repo, '.agent-work/second-opinion')}`), r.stdout);
  assert.match(body, /\+COMMITTED/); assert.match(body, /\+UNCOMMITTED/);
  assert.ok(body.includes(`cwd=${repo}`));
});
test('--base HEAD reviews only uncommitted edits; nothing to review is an error', () => {
  const { repo, run, saved } = otherRepo();
  assert.equal(run(repo).status, 1);
  fs.writeFileSync(path.join(repo, 'sub/a.txt'), 'COMMITTED\n'); git(repo, 'commit', '-qam', 'two');
  fs.appendFileSync(path.join(repo, 'sub/a.txt'), 'UNCOMMITTED\n');
  const body = saved(run(repo, '--base', 'HEAD'));
  assert.match(body, /\+UNCOMMITTED/); assert.doesNotMatch(body, /\+COMMITTED/);
});
test('an oversized diff or spec is refused unless truncation is allowed', () => {
  const { repo, run, saved } = otherRepo();
  fs.writeFileSync(path.join(repo, 'spec.md'), 's'.repeat(21_000));
  fs.writeFileSync(path.join(repo, 'sub/a.txt'), 'y\n');
  assert.match(run(repo, '--spec', 'spec.md').stderr, /spec is 21000 characters/);
  fs.writeFileSync(path.join(repo, 'sub/a.txt'), 'z'.repeat(70) .concat('\n').repeat(1000));
  const r = run(repo);
  assert.equal(r.status, 1); assert.match(r.stderr, /diff is \d+ characters.*--allow-truncated/s);
  const ok = run(repo, '--allow-truncated');
  assert.equal(ok.status, 0, ok.stderr); assert.match(saved(ok), /diff truncated/);
});
test('outside a repo it fails, and says so; --diff still works there', () => {
  const { run, saved } = otherRepo();
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'so-none-'));
  const r = run(d);
  assert.equal(r.status, 1); assert.match(r.stderr, /not inside a git repo/);
  fs.writeFileSync(path.join(d, 'x.diff'), '+FROMFILE\n');
  assert.match(saved(run(d, '--diff', 'x.diff')), /FROMFILE/);
});
test('a vendor that answers nothing is a failure', () => {
  const { repo, run, bin } = otherRepo();
  fs.writeFileSync(path.join(bin, 'gemini'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  fs.writeFileSync(path.join(repo, 'sub/a.txt'), 'y\n');
  const r = run(repo);
  assert.equal(r.status, 1); assert.match(r.stderr, /no output/);
});
test("the user's own diff settings do not change what is reviewed", () => {
  const { repo, run, saved } = otherRepo();
  git(repo, 'config', 'diff.external', 'echo EXTERNAL'); git(repo, 'config', 'color.ui', 'always');
  fs.writeFileSync(path.join(repo, 'sub/a.txt'), 'CHANGED\n');
  const body = saved(run(repo));
  assert.match(body, /^\+CHANGED$/m); assert.doesNotMatch(body, /EXTERNAL/);
});

test('a vendor that cannot answer is skipped for a week, and the next one is tried', () => {
  const { repo, run, any, bin, root } = otherRepo();
  const stub = (name, body) => fs.writeFileSync(path.join(bin, name), `#!/bin/sh\necho ${name} >> "${root}/calls"\n${body}\n`, { mode: 0o755 });
  const calls = () => { const f = path.join(root, 'calls'); const c = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split('\n') : []; fs.rmSync(f, { force: true }); return c; };
  fs.writeFileSync(path.join(repo, 'sub/a.txt'), 'y\n');
  stub('codex', 'exit 1'); stub('gemini', 'echo fine'); stub('opencode', 'exit 1');
  assert.equal(any(repo).status, 0); assert.deepEqual(calls(), ['codex', 'gemini']);
  const again = any(repo);
  assert.equal(again.status, 0); assert.deepEqual(calls(), ['gemini']); assert.match(again.stderr, /skipping codex/);
  stub('gemini', 'exit 1');
  assert.equal(any(repo).status, 1); assert.deepEqual(calls(), ['gemini', 'opencode']);
  const none = any(repo);
  assert.equal(none.status, 1, 'no review must never look like a passed one'); assert.match(none.stderr, /nothing was reviewed/); assert.deepEqual(calls(), []);
  stub('gemini', 'echo fine');
  assert.equal(run(repo).status, 0, '--vendor tries again'); calls();
  assert.equal(any(repo).status, 0, 'and a success clears the skip'); assert.deepEqual(calls(), ['gemini']);
  fs.writeFileSync(path.join(root, '.engineering-system/second-opinion-failed.json'), JSON.stringify({ codex: new Date(Date.now() - 8 * 24 * 3600_000).toISOString() }));
  any(repo); assert.equal(calls()[0], 'codex', 'after a week it is tried again');
});

test('a review cut off by the timeout never counts, even when the vendor exits cleanly', () => {
  const { repo, any, bin, root } = otherRepo();
  fs.writeFileSync(path.join(repo, 'sub/a.txt'), 'y\n');
  fs.writeFileSync(path.join(bin, 'codex'), '#!/bin/sh\ntrap "exit 0" TERM\necho Loading...\ni=0; while [ $i -lt 300 ]; do sleep 0.1; i=$((i+1)); done\n', { mode: 0o755 });
  const r = any(repo, '--timeout', '10');
  assert.match(r.stderr, /codex.*ETIMEDOUT/); assert.match(r.stdout, /vendor gemini/); assert.equal(r.status, 0);
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(root, '.engineering-system/second-opinion-failed.json'), 'utf8'))), ['codex']);
});
test('a diff too large to hand over is refused, and blames no vendor', () => {
  const { repo, any, root } = otherRepo();
  fs.writeFileSync(path.join(repo, 'sub/a.txt'), '\u754c'.repeat(50_000) + '\n');
  const r = any(repo);
  assert.equal(r.status, 1); assert.match(r.stderr, /too large/);
  assert.ok(!fs.existsSync(path.join(root, '.engineering-system/second-opinion-failed.json')));
});
