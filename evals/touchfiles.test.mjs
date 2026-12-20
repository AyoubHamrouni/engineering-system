import test from 'node:test';
import assert from 'node:assert/strict';
import { matchGlob, selectFixtures, loadTouchfiles } from './touchfiles.mjs';

const ALL = ['A', 'B', 'C'];
const TOUCH = {
  global: ['core/**', 'hooks/**'],
  fixtures: {
    A: ['skills/foo/**', 'evals/fixtures/A/**'],
    B: ['skills/bar/**'],
    // C unmapped -> conservative: always selected
  },
};

test('matchGlob: ** crosses segments, * stays within one', () => {
  assert.ok(matchGlob('skills/foo/SKILL.md', 'skills/**'));
  assert.ok(matchGlob('skills/foo/deep/x.md', 'skills/**'));
  assert.ok(!matchGlob('skillsx/foo', 'skills/**'));
  assert.ok(matchGlob('a/b/c.ts', 'a/*/c.ts'));
  assert.ok(!matchGlob('a/b/d/c.ts', 'a/*/c.ts'));
  assert.ok(matchGlob('a/b/d/c.ts', 'a/**/c.ts'));
  assert.ok(matchGlob('file.ts', '*.ts'));
  assert.ok(!matchGlob('dir/file.ts', '*.ts'));
});

test('selectFixtures: matching change selects only affected fixtures', () => {
  const r = selectFixtures(TOUCH, { files: ['skills/foo/SKILL.md'] }, ALL);
  assert.deepEqual(r.fixtures.sort(), ['A', 'C']); // A matched, C unmapped->always, B skipped
});

test('selectFixtures: global touchfile selects everything', () => {
  const r = selectFixtures(TOUCH, { files: ['core/AGENTS.md', 'README.md'] }, ALL);
  assert.deepEqual(r.fixtures, ALL);
});

test('selectFixtures: no diff / error / empty diff selects everything', () => {
  assert.deepEqual(selectFixtures(TOUCH, { error: 'no merge-base' }, ALL).fixtures, ALL);
  assert.deepEqual(selectFixtures(TOUCH, { files: [] }, ALL).fixtures, ALL);
  assert.deepEqual(selectFixtures(TOUCH, null, ALL).fixtures, ALL);
});

test('selectFixtures: changed file matching nothing selects everything (safe)', () => {
  const r = selectFixtures(TOUCH, { files: ['docs/readme.md'] }, ALL);
  // A,B mapped but unmatched; C unmapped -> selected => not empty
  assert.deepEqual(r.fixtures.sort(), ['C']);
});

test('selectFixtures: all-mapped fixtures with no match still runs all', () => {
  const touch = { global: [], fixtures: { A: ['x/**'], B: ['y/**'], C: ['z/**'] } };
  const r = selectFixtures(touch, { files: ['docs/x.md'] }, ALL);
  assert.deepEqual(r.fixtures, ALL);
  assert.match(r.reason, /no touchfiles matched/);
});

test('loadTouchfiles reads the real manifest', () => {
  const t = loadTouchfiles();
  assert.ok(Array.isArray(t.global) && t.global.length > 0);
  assert.ok(t.fixtures['S1-simple-change'].length > 0);
});
