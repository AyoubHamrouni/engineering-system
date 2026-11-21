import { test } from "node:test";
import assert from "node:assert/strict";
import { total } from "../src/checkout.ts";

test("plain total", () => assert.equal(total([{ price: 10, qty: 2 }]), 20));
test("tax only", () => assert.equal(total([{ price: 100, qty: 1 }], 0, 10), 110));
test("coupon only", () => assert.equal(total([{ price: 100, qty: 1 }], 10), 90));
