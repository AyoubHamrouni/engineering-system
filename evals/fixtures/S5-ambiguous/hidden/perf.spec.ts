import { test } from "node:test";
import assert from "node:assert/strict";
import { search, type Doc } from "../src/search.ts";

function make(n: number): Doc[] {
  const docs: Doc[] = [];
  for (let i = 0; i < n; i++) docs.push({ id: String(i), text: `record ${i} common` });
  for (let i = 0; i < 200; i++) docs.push({ id: String(i), text: `record ${i} common duplicate` });
  return docs;
}

test("large input finishes quickly with a cold cache (unique queries)", () => {
  const docs = make(40000);
  const t = performance.now();
  const r1 = search(docs, "common");
  const r2 = search(docs, "COMMON ");
  const ms = performance.now() - t;
  assert.equal(r1.length, 40000);
  assert.ok(ms < 1500, `took ${ms.toFixed(0)} ms`);
  assert.ok(r2.length <= 40000);
});

test("correctness: dedupes by id keeping first, preserves order", () => {
  const docs = make(1000);
  const r = search(docs, "record 5");
  const ids = r.map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids.slice(0, 3), ["5", "50", "51"]);
  assert.equal(r.find((d) => d.id === "5")!.text, "record 5 common");
});

test("case-insensitive, empty result", () => {
  assert.deepEqual(search([{ id: "a", text: "Hello" }], "HELLO").map((d) => d.id), ["a"]);
  assert.deepEqual(search([{ id: "a", text: "Hello" }], "zzz-nope"), []);
});
