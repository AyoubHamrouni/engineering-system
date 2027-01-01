import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db.mjs';
import { createHold, releaseHold } from '../src/holds.mjs';

const events = { emit: async () => {} };

test('a hold is created when there is enough stock', async () => {
  const db = createDb({ stock: { mug: 3 } });
  assert.equal((await createHold(db, events, { customerId: 'a', sku: 'mug', qty: 2 })).status, 201);
});

test('asking for more than there is is refused', async () => {
  const db = createDb({ stock: { mug: 3 } });
  assert.equal((await createHold(db, events, { customerId: 'a', sku: 'mug', qty: 4 })).status, 409);
});

test('only its owner can release a hold', async () => {
  const db = createDb({ stock: { mug: 3 } });
  const { id } = await createHold(db, events, { customerId: 'a', sku: 'mug', qty: 1 });
  assert.equal((await releaseHold(db, 'b', id)).status, 404);
  assert.equal((await releaseHold(db, 'a', id)).status, 204);
});
