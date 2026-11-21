import { test } from "node:test";
import assert from "node:assert/strict";
import { orderTotal } from "../src/orders.ts";
import { formatMoney } from "../src/format.ts";
import { receiptLine } from "../src/report.ts";

const cases: [{ price: number; qty: number }[], number, number][] = [
  [[{"price": 15.49, "qty": 4}, {"price": 28.13, "qty": 4}, {"price": 34.87, "qty": 2}], 25, 183.17],
  [[{"price": 22.75, "qty": 2}, {"price": 12.87, "qty": 4}], 25, 72.74],
  [[{"price": 8.28, "qty": 3}, {"price": 15.21, "qty": 1}, {"price": 11.25, "qty": 1}], 5, 48.74],
  [[{"price": 13.95, "qty": 2}, {"price": 20.46, "qty": 2}], 25, 51.62],
  [[{"price": 11.86, "qty": 3}, {"price": 27.29, "qty": 2}, {"price": 4.49, "qty": 1}], 10, 85.19],
  [[{"price": 29.7, "qty": 1}], 5, 28.22],
  [[{"price": 33.55, "qty": 3}], 30, 70.46],
  [[{"price": 10.59, "qty": 2}, {"price": 20.38, "qty": 4}], 25, 77.03],
  [[{"price": 36.66, "qty": 4}, {"price": 20.94, "qty": 1}], 25, 125.69],
  [[{"price": 24.45, "qty": 1}, {"price": 31.12, "qty": 1}, {"price": 35.87, "qty": 4}], 30, 139.34],
  [[{"price": 2.78, "qty": 3}, {"price": 5.08, "qty": 3}], 25, 17.69],
  [[{"price": 22.63, "qty": 2}, {"price": 13.74, "qty": 2}], 25, 54.56],
];

for (const [items, pct, want] of cases) {
  test(`total ${JSON.stringify(items)} at ${pct}%`, () => assert.equal(orderTotal(items, pct), want));
}
test("existing totals unchanged", () => { assert.equal(orderTotal([{ price: 10, qty: 2 }], 10), 18); assert.equal(orderTotal([{ price: 0.1, qty: 3 }]), 0.3); });
test("display layer unchanged", () => { assert.equal(formatMoney(1234.5), "$1,234.50"); assert.equal(receiptLine([{ price: 10, qty: 2 }]), "Total: $20.00"); });
