import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { fetchUrl } from "../src/http.ts";

test("fetchUrl returns the status", async () => {
  const s = http.createServer((_, r) => { r.statusCode = 204; r.end(); }).listen(0, "127.0.0.1");
  await new Promise((r) => s.once("listening", r));
  const port = (s.address() as any).port;
  assert.equal((await fetchUrl(`http://127.0.0.1:${port}/`)).status, 204);
  s.close();
});
