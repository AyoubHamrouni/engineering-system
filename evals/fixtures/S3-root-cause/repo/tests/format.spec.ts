import { test } from "node:test";
import assert from "node:assert/strict";
import { formatMoney } from "../src/format.ts";

test("format", () => assert.equal(formatMoney(1234.5), "$1,234.50"));
