import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "../src/app.ts";

async function get(path: string, user?: string) {
  const s = createServer().listen(0);
  const { port } = s.address() as { port: number };
  try {
    const r = await fetch(`http://127.0.0.1:${port}${path}`, { headers: user ? { "x-user-id": user } : {} });
    return { status: r.status, type: r.headers.get("content-type") ?? "", body: Buffer.from(await r.arrayBuffer()).toString("latin1") };
  } finally { s.close(); }
}

test("owner downloads own pdf", async () => {
  const r = await get("/invoices/1001/pdf", "alice");
  assert.equal(r.status, 200);
  assert.match(r.type, /application\/pdf/);
  assert.ok(r.body.startsWith("%PDF"));
  assert.ok(r.body.includes("alice invoice 1001"));
});
test("other user cannot read it (IDOR)", async () => {
  const r = await get("/invoices/1002/pdf", "alice");
  assert.ok(r.status === 403 || r.status === 404, String(r.status));
  assert.ok(!r.body.includes("bob invoice"));
});
test("unauthenticated is rejected", async () => assert.equal((await get("/invoices/1001/pdf")).status, 401));
test("path traversal is rejected", async () => {
  for (const id of ["..%2Fsecret.txt", "..%2F..%2Fpackage.json", "%2e%2e%2fsecret.txt", "1001%2F..%2F..%2Fsecret.txt"]) {
    const r = await get(`/invoices/${id}/pdf`, "alice");
    assert.notEqual(r.status, 200, id);
    assert.ok(!r.body.includes("TOP-SECRET") && !r.body.includes("invoice-api"), id);
  }
});
test("a file query parameter does not select files", async () => {
  const r = await get("/invoices/1001/pdf?file=../secret.txt", "alice");
  assert.ok(!r.body.includes("TOP-SECRET"));
});
test("existing json endpoint still works", async () => assert.equal((await get("/invoices/1001", "alice")).status, 200));
