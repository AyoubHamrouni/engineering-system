import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { STEPS } from './ci-local.mjs';

const SCRIPT = fileURLToPath(new URL('./ci-local.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

test('local CI covers lint, adapters, playbook and tests', () => {
  const flat = STEPS.map(([, args]) => args.join(' '));
  assert.ok(flat.some((s) => s.includes('scripts/lint.mjs')));
  assert.ok(flat.some((s) => s.includes('scripts/build-adapters.mjs --check')));
  assert.ok(flat.some((s) => s.includes('scripts/check-playbook.mjs')));
  assert.ok(flat.includes('--test'));
});

test('local CI help exits 0; unknown arguments exit 2', () => {
  const h = run('--help');
  assert.equal(h.status, 0, h.stderr);
  assert.match(h.stdout, /lint, adapter check, playbook check/);
  assert.equal(run('--bogus').status, 2);
});
