import { test } from 'node:test';
import assert from 'node:assert/strict';
import { digestLines } from '../src/digest.mjs';

test('newest first', () => {
  const t = (id, openedAt) => ({ id, subject: `s${id}`, customerId: null, labels: [], openedAt });
  assert.deepEqual(digestLines([t(1, 5), t(2, 9)], 0), ['#2 s2', '#1 s1']);
});
