import { randomUUID } from 'node:crypto';
import { available } from './stock.mjs';

export async function createHold(db, events, { customerId, sku, qty }, now = Date.now()) {
  return db.transact(async () => {
    if ((await available(db, sku, now)) < qty) return { status: 409 };
    const id = randomUUID();
    const hold = { customerId, sku, qty, createdAt: now };
    await db.put('holds', id, hold);
    await events.emit('hold.created', { id, ...hold });
    return { status: 201, id };
  });
}

export async function releaseHold(db, customerId, id) {
  const hold = await db.get('holds', id);
  if (!hold || hold.customerId !== customerId) return { status: 404 };
  await db.del('holds', id);
  return { status: 204 };
}
