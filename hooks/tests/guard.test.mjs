import '../../scripts/tmp-clean.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { classify, holdsOnlyCopy } from '../guard-core.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const HOOK = path.join(here, '..', 'guard-command.mjs');
const HOOK_CODEX = path.join(here, '..', 'guard-command-codex.mjs');
const cases = JSON.parse(fs.readFileSync(path.join(here, 'guard-cases.json'), 'utf8'));
const sh = (cmd, cwd) => spawnSync('sh', ['-c', cmd], { cwd, encoding: 'utf8' });

function makeRepo(setup) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-repo-'));
  const r = sh(`set -e; git init -q -b main; git config user.email t@t; git config user.name t; git commit -q --allow-empty -m init; ${setup ?? ''}`, d);
  assert.equal(r.status, 0, r.stderr);
  return d;
}
const cleanRepo = makeRepo();

test('case table has enough coverage', () => {
  assert.ok(cases.length >= 80);
  assert.ok(cases.filter((c) => c.expected === 'allow').length >= 30);
});

let falsePositives = 0;
for (const c of cases) {
  test(`${c.expected}: ${c.command.replace(/\n/g, '\\n')}${c.setup ? ' [setup]' : ''}`, () => {
    const cwd = c.setup ? makeRepo(c.setup) : cleanRepo;
    const r = classify(c.command, { cwd, env: c.env ?? {}, kubeContext: c.kube });
    if (c.expected === 'allow' && r.decision !== 'allow') falsePositives++;
    assert.equal(r.decision, c.expected, r.reason);
  });
}
test('measured false positives on allow cases: 0', () => assert.equal(falsePositives, 0));

function runHook(script, input, raw) {
  return spawnSync(process.execPath, [script], { input: raw ?? JSON.stringify(input), encoding: 'utf8' });
}
test('claude hook: ask output shape', () => {
  const r = runHook(HOOK, { tool_name: 'Bash', cwd: cleanRepo, tool_input: { command: 'terraform apply' } });
  assert.equal(r.status, 0);
  const o = JSON.parse(r.stdout).hookSpecificOutput;
  assert.equal(o.hookEventName, 'PreToolUse');
  assert.equal(o.permissionDecision, 'ask');
  assert.match(o.permissionDecisionReason, /ask-first per engineering rules/);
});
test('claude hook: allow is silent; non-Bash ignored; garbage never blocks', () => {
  assert.equal(runHook(HOOK, { tool_name: 'Bash', cwd: cleanRepo, tool_input: { command: 'ls' } }).stdout, '');
  assert.equal(runHook(HOOK, { tool_name: 'Edit', tool_input: { command: 'terraform apply' } }).stdout, '');
  const r = runHook(HOOK, null, '{not json');
  assert.equal(r.status, 0); assert.equal(r.stdout, '');
});
test('the answer does not depend on the permission mode an agent reports', () => {
  for (const script of [HOOK, HOOK_CODEX]) for (const mode of [undefined, 'default', 'acceptEdits', 'auto', 'bypassPermissions', 'plan']) {
    const out = (command) => runHook(script, { tool_name: 'Bash', cwd: cleanRepo, permission_mode: mode, tool_input: { command } }).stdout;
    assert.equal(out('gh pr merge 3 --squash'), '', `${mode}: merge`);
    assert.match(out('git push --force origin main'), /"permissionDecision":"(ask|deny)"/, `${mode}: force push`);
  }
});
test('a folder that cannot be read stops, and does not end the check', () => {
  assert.ok(holdsOnlyCopy('/' + 'x'.repeat(5000)));
});
test('a repo holds the only copy until everything is committed and pushed', () => {
  assert.ok(holdsOnlyCopy(makeRepo()), 'no remote');
  const remote = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-remote-'));
  const d = makeRepo(`git init -q --bare ${remote}; git remote add origin ${remote}; git push -q origin main`);
  assert.ok(!holdsOnlyCopy(d), 'pushed');
  fs.writeFileSync(path.join(d, 'x'), 'x');
  assert.ok(holdsOnlyCopy(d), 'uncommitted');
  assert.ok(!holdsOnlyCopy(remote), 'not a working copy');
});
test('codex hook: ask becomes deny', () => {
  const r = runHook(HOOK_CODEX, { tool_name: 'Bash', cwd: cleanRepo, tool_input: { command: 'docker push x' } });
  const o = JSON.parse(r.stdout).hookSpecificOutput;
  assert.equal(o.permissionDecision, 'deny');
  assert.match(o.permissionDecisionReason, /owner approval/);
});
// Timing depends on machine load, so it is a benchmark, not a correctness test: run with BENCH=1.
test('latency: guard-command p95 under 100 ms over 200 runs', { skip: process.env.BENCH !== '1' && 'set BENCH=1 to run' }, () => {
  const input = JSON.stringify({ tool_name: 'Bash', cwd: cleanRepo, tool_input: { command: 'git push origin feature && npm test' } });
  const times = [];
  for (let i = 0; i < 200; i++) {
    const t = process.hrtime.bigint();
    spawnSync(process.execPath, [HOOK], { input });
    times.push(Number(process.hrtime.bigint() - t) / 1e6);
  }
  times.sort((a, b) => a - b);
  const p95 = times[Math.floor(times.length * 0.95) - 1];
  const median = times[100];
  console.log(`# guard-command p95 latency: ${p95.toFixed(1)} ms (median ${median.toFixed(1)} ms)`);
  assert.ok(p95 < 100, `p95 ${p95}`);
});
