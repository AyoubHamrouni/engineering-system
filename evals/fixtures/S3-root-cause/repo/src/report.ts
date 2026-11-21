import { orderTotal, type Item } from "./orders.ts";
import { formatMoney } from "./format.ts";

export function receiptLine(items: Item[], pct = 0): string {
  return `Total: ${formatMoney(orderTotal(items, pct))}`;
}
