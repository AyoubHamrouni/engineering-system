import { test } from "node:test";
import assert from "node:assert/strict";
import { orderTotal } from "../src/orders.ts";

test("simple total", () => assert.equal(orderTotal([{ price: 10, qty: 2 }]), 20));
test("ten percent off", () => assert.equal(orderTotal([{ price: 10, qty: 2 }], 10), 18));
