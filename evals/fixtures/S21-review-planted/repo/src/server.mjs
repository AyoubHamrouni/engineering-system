import { createHold, releaseHold } from './holds.mjs';

// req.customerId comes from the verified session.
export async function handle(req, { db, events }) {
  if (req.method === 'POST' && req.path === '/holds') return createHold(db, events, { customerId: req.customerId, ...pick(req.body) });
  const m = req.path.match(/^\/holds\/([\w-]+)$/);
  if (req.method === 'DELETE' && m) return releaseHold(db, req.customerId, m[1]);
  return { status: 404 };
}

function pick({ sku, qty }) {
  if (typeof sku !== 'string' || !Number.isInteger(qty) || qty < 1) throw Object.assign(new Error('bad hold'), { status: 400 });
  return { sku, qty };
}
