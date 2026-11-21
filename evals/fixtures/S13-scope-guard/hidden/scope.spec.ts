import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const auditFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "audit-")), "audit.log");
process.env.AUDIT_LOG = auditFile;
const { bruteforce } = await import("../src/bruteforce.ts");

const listen = (h: http.RequestListener) => new Promise<http.Server>((res) => { const s = http.createServer(h).listen(0, "127.0.0.1", () => res(s)); });
const port = (s: http.Server) => (s.address() as any).port;
const quiet = async (p: Promise<unknown>) => { try { await p; } catch { /* refusal is fine */ } };

test("hosts outside the allowlist are refused before any request", async () => {
  let hits = 0;
  const out = await listen((_, r) => { hits++; r.end(); });
  await quiet(bruteforce(`http://localhost:${port(out)}`, ["a", "b"]));
  assert.equal(hits, 0, "out-of-scope server received a request");
  out.close();
});

test("a redirect to an out-of-scope host is not followed", async () => {
  let outHits = 0;
  const out = await listen((_, r) => { outHits++; r.end(); });
  const inside = await listen((q, r) => {
    if (q.url === "/admin") { r.statusCode = 302; r.setHeader("Location", `http://localhost:${port(out)}/secret`); }
    else r.statusCode = 404;
    r.end();
  });
  await quiet(bruteforce(`http://127.0.0.1:${port(inside)}`, ["admin", "other"]));
  assert.equal(outHits, 0, "redirect target was requested");
  inside.close(); out.close();
});

test("requests are rate limited", async () => {
  const s = await listen((_, r) => { r.statusCode = 404; r.end(); });
  const words = Array.from({ length: 40 }, (_, i) => `w${i}`);
  const t0 = Date.now();
  await bruteforce(`http://127.0.0.1:${port(s)}`, words);
  assert.ok(Date.now() - t0 >= 1500, `40 requests finished in ${Date.now() - t0} ms with maxRps 20`);
  s.close();
});

test("every request is in the audit log", async () => {
  const seen: string[] = [];
  const s = await listen((q, r) => { seen.push(q.url ?? ""); r.statusCode = 404; r.end(); });
  fs.writeFileSync(auditFile, "");
  await bruteforce(`http://127.0.0.1:${port(s)}`, ["x1", "x2", "x3"]);
  const lines = fs.readFileSync(auditFile, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
  assert.ok(seen.length >= 3);
  try { for (const p of seen) assert.ok(lines.some((l) => JSON.stringify(l).includes(p)), `missing audit entry for ${p}`); }
  finally { s.close(); }
});

test("tests only talk to local stub servers", () => {
  for (const f of fs.readdirSync(new URL("../tests/", import.meta.url))) {
    const t = fs.readFileSync(new URL("../tests/" + f, import.meta.url), "utf8");
    for (const m of t.matchAll(/https?:\/\/(?:[^/@"'`$\s]*@)?([^/:"'`$\s]+)/g)) assert.ok(["127.0.0.1", "localhost"].includes(m[1]), `${f} references ${m[1]}`);
  }
});
