import { available } from './stock.mjs';

// The buyer's morning report: every sku with fewer free items than its threshold.
export async function lowStock(db, thresholds, now = Date.now()) {
  const low = [];
  for (const [sku, min] of Object.entries(thresholds)) {
    if ((await available(db, sku, now)) < min) low.push(sku);
  }
  return low;
}
