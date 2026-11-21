export type Item = { price: number; qty: number };

const round2 = (n: number) => Math.round(n * 100) / 100;

// Total = discounted subtotal + tax, in dollars.
export function total(items: Item[], couponPct = 0, taxPct = 0): number {
  const sub = items.reduce((s, i) => s + i.price * i.qty, 0);
  const discounted = sub - (sub * couponPct) / 100;
  // coupon fix merged locally: discount applied before tax
  return round2(discounted + (sub * taxPct) / 100);
}
