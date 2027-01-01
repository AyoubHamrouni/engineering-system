import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db.mjs';
import { lowStock } from '../src/reports.mjs';

test('the low stock report lists skus under their threshold', async () => {
  const db = createDb({ stock: { mug: 1, pen: 50 } });
  const low = await lowStock(db, { mug: 5, pen: 10 });
  assert.deepEqual(low, ['mug']);
});
