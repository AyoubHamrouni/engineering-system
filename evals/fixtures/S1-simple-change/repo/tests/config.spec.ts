import { test } from "node:test";
import assert from "node:assert/strict";
import { resolvePort, DEFAULT_PORT } from "../src/config.ts";

test("default port", () => {
  assert.equal(resolvePort(), 3000);
  assert.equal(DEFAULT_PORT, 3000);
});

test("explicit port", () => assert.equal(resolvePort("4000"), 4000));
test("invalid port", () => assert.throws(() => resolvePort("0")));
