import test from 'node:test';
import assert from 'node:assert/strict';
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
