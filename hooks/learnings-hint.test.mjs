import test from 'node:test';
import assert from 'node:assert/strict';
import { terms, matchLearnings, hintLine } from './learnings-hint.mjs';

const entries = [
  { id: 'a1', status: 'open', kind: 'correction', area: 'deploy', summary: 'staging deploys need the migration first', evidence: '' },
  { id: 'b2', status: 'open', kind: 'missing-check', area: 'api', summary: 'token refresh endpoint lacks expiry test', evidence: '' },
  { id: 'c3', status: 'promoted', kind: 'no-op', area: '', summary: 'deploy migration ordering matters', evidence: '' },
];

test('terms extracts content words, drops stopwords and short tokens', () => {
  const t = terms('Please fix the deploy migration error in api');
  assert.ok(t.includes('deploy') && t.includes('migration') && t.includes('error'));
  assert.ok(!t.includes('please') && !t.includes('the') && !t.includes('fix'));
});

test('matchLearnings requires 2+ term overlap and open status only', () => {
  assert.deepEqual(matchLearnings('deploy the migration to staging', entries).map((e) => e.id), ['a1']);
  // promoted entry c3 must not surface even though it matches
  assert.ok(!matchLearnings('deploy migration ordering', entries).some((e) => e.id === 'c3'));
  // single shared term is not enough
  assert.deepEqual(matchLearnings('check the api docs please write something', entries), []);
});

test('matchLearnings caps at max and prefers higher score', () => {
  const many = [
    { id: 'x', status: 'open', summary: 'deploy migration staging ordering rollback', evidence: '' },
    { id: 'y', status: 'open', summary: 'deploy only', evidence: '' },
  ];
  const rows = matchLearnings('deploy migration staging ordering rollback plan', many, 1);
  assert.equal(rows[0].id, 'x');
});

test('hintLine formats ids and is empty on no match', () => {
  const line = hintLine(matchLearnings('deploy migration staging', entries));
  assert.match(line, /Related learnings/);
  assert.match(line, /a1/);
  assert.match(line, /learn\.mjs/);
  assert.equal(hintLine([]), '');
});
