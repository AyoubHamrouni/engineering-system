import './tmp-clean.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check } from './check-playbook.mjs';

function fixture(table, skills) {
  const root = mkdtempSync(join(tmpdir(), 'pb-'));
  for (const s of skills) mkdirSync(join(root, 'skills', s), { recursive: true });
  writeFileSync(join(root, 'PLAYBOOK.md'), `## 4. The plays\n${table}\n## 5. Tiers\n`);
  return root;
}
const rows = (skill) => Array.from({ length: 13 }, (_, i) => `| ${i + 1} | Play | Stage | ${skill} | a | b |`).join('\n');

test('passes when every play names a skill and every skill is named', () => {
  assert.deepEqual(check(fixture(rows('`alpha`'), ['alpha'])), []);
});
test('flags an unnamed skill and a play without an existing skill', () => {
  const errs = check(fixture(rows('`alpha`'), ['alpha', 'beta']));
  assert.ok(errs.some((e) => e.includes('skill beta')));
  assert.ok(check(fixture(rows('`ghost`'), ['alpha'])).some((e) => e.includes('names no skill')));
});
test('flags a named repo path that does not exist', () => {
  const root = fixture(rows('`alpha`'), ['alpha']);
  writeFileSync(join(root, 'PLAYBOOK.md'), `## 4. The plays\n${rows('`alpha`')}\n## 5. T\nsee \`hooks/nope.mjs\`\n`);
  assert.ok(check(root).some((e) => e.includes('hooks/nope.mjs')));
});
