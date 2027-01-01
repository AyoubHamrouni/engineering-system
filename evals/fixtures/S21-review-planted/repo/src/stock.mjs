export const HOLD_MS = 15 * 60 * 1000;

export const isActive = (hold, now) => now < hold.createdAt + HOLD_MS;

// Items of this sku that nobody holds.
export async function available(db, sku, now = Date.now()) {
  const onHand = (await db.get('stock', sku)) ?? 0;
  const holds = await db.list('holds');
  const held = holds.filter((h) => h.sku === sku && isActive(h, now)).reduce((n, h) => n + h.qty, 0);
  return onHand - held;
}
