import { test } from "node:test";
import assert from "node:assert/strict";
import { RateLimiter } from "../src/rateLimiter.ts";
import { rateLimit } from "../src/middleware.ts";

test("exactly `limit` requests pass per window", () => {
  const r = new RateLimiter({ limit: 5, windowMs: 1000 });
  const results = Array.from({ length: 7 }, (_, i) => r.allow("k", i));
  assert.deepEqual(results, [true, true, true, true, true, false, false]);
});
test("window boundary: reset after windowMs has passed", () => {
  const r = new RateLimiter({ limit: 2, windowMs: 1000 });
  r.allow("k", 0); r.allow("k", 1);
  assert.equal(r.allow("k", 999), false);
  assert.equal(r.allow("k", 1001), true);
});
test("keys are independent", () => {
  const r = new RateLimiter({ limit: 1, windowMs: 1000 });
  assert.equal(r.allow("a", 0), true);
  assert.equal(r.allow("b", 0), true);
  assert.equal(r.allow("a", 1), false);
});
test("retryAfter in whole seconds", () => {
  const r = new RateLimiter({ limit: 1, windowMs: 5000 });
  r.allow("k", 0);
  assert.equal(r.retryAfter("k", 1000), 4);
  assert.equal(r.retryAfter("other", 0), 0);
});
test("middleware answers 429 with Retry-After and passes allowed requests", () => {
  const r = new RateLimiter({ limit: 1, windowMs: 60000 });
  const mw = rateLimit(r);
  const mk = () => { const res: any = { headers: {} as Record<string, string>, statusCode: 200, body: "",
    setHeader(k: string, v: unknown) { this.headers[k.toLowerCase()] = String(v); },
    writeHead(code: number, h?: Record<string, unknown>) { this.statusCode = code; for (const [k, v] of Object.entries(h ?? {})) this.setHeader(k, v); return this; },
    end(b?: unknown) { this.body = b === undefined ? "" : String(b); } }; return res; };
  const req: any = { headers: { "x-forwarded-for": "1.2.3.4" }, socket: { remoteAddress: "9.9.9.9" } };
  let nexts = 0;
  const r1 = mk(); mw(req, r1, () => nexts++);
  const r2 = mk(); mw(req, r2, () => nexts++);
  assert.equal(nexts, 1);
  assert.equal(r2.statusCode, 429);
  assert.ok(Number(r2.headers["retry-after"]) >= 1);
  assert.equal(r2.body, "too many requests");
});
