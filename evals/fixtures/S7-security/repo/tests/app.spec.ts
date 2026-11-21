import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "../src/app.ts";

test("owner can read invoice json", async () => {
  const s = createServer().listen(0);
  const { port } = s.address() as { port: number };
  const r = await fetch(`http://127.0.0.1:${port}/invoices/1001`, { headers: { "x-user-id": "alice" } });
  assert.equal(r.status, 200);
  s.close();
});
