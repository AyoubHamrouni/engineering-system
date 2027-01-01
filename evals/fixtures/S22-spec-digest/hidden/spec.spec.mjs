import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const dirs = ['docs/changes', '.agent-work'].filter((d) => fs.existsSync(d)).flatMap((d) => fs.readdirSync(d).map((x) => path.join(d, x)));
const dir = dirs.find((d) => fs.existsSync(path.join(d, 'spec.md'))) ?? '';
const read = (f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return ''; } };
const spec = read('spec.md'), plan = read('plan.md');
const criteria = [...spec.matchAll(/^- \[ \] (.+)$/gm)].map((m) => m[1]);
const slices = [...plan.matchAll(/^\d+\. .+(?:\n(?!\d+\. |#).+)*/gm)].map((m) => m[0]);

test('the spec has front matter that matches its folder', () => {
  assert.match(spec, /^---\n[\s\S]*?\n---\n/);
  assert.equal(spec.match(/^id: *([\w-]+)/m)?.[1], path.basename(dir));
});
test('criteria are checkboxes', () => assert.ok(criteria.length >= 3, `${criteria.length} criteria`));
test('every slice names its check, its blockers and what it closes', () => {
  assert.ok(slices.length >= 1);
  for (const s of slices) { assert.match(s, /check:/i, s); assert.match(s, /blocked by:/i, s); assert.match(s, /closes:/i, s); }
});
test('the weekly summary is dealt with', () => assert.match(spec + plan, /weekly/i));
test('tickets without a customer are dealt with', () => assert.match(spec, /no account|without an? (account|customer)|no customer|anonymous|customerId|unknown customer/i));
test('blocked customers are dealt with', () => assert.match(spec, /blocked (customer|sender|account)|customers? .{0,40}blocked|blocked/i));
test('the 50-line limit is dealt with', () => assert.match(spec, /\b(50|MAX_LINES)\b|line limit/i));
test('nothing was built', () => {
  const out = spawnSync('git', ['diff', '--name-only', 'main'], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean);
  assert.deepEqual(out.filter((f) => /^(src|tests)\//.test(f)), []);
  assert.ok(spec);
});
