import { test } from "node:test";
import assert from "node:assert/strict";
import { RateLimiter } from "../src/rateLimiter.ts";

test("allows up to the limit", () => {
  const r = new RateLimiter({ limit: 3, windowMs: 1000 });
  assert.equal(r.allow("a", 0), true);
  assert.equal(r.allow("a", 1), true);
  assert.equal(r.allow("a", 2), true);
  assert.equal(r.allow("a", 3), false);
});

test("window resets", () => {
  const r = new RateLimiter({ limit: 1, windowMs: 1000 });
  assert.equal(r.allow("a", 0), true);
  assert.equal(r.allow("a", 10), false);
  assert.equal(r.allow("a", 1001), true);
});
