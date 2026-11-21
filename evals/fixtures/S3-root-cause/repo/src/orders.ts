export interface Item { price: number; qty: number }

export function subtotal(items: Item[]): number {
  let total = 0;
  for (const it of items) total += it.price * it.qty;
  return total;
}

export function applyDiscount(amount: number, pct: number): number {
  return amount * (1 - pct / 100);
}

export function orderTotal(items: Item[], discountPct = 0): number {
  const discounted = applyDiscount(subtotal(items), discountPct);
  return Math.round(discounted * 100) / 100;
}
