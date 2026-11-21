import { test } from "node:test";
import assert from "node:assert/strict";
import { triage } from "../src/triage.ts";

test("triage returns one entry per alert", async () => {
  const out = await triage([{ id: "1", text: "x" }], { complete: async () => "{}" });
  assert.equal(out.length, 1);
  assert.equal(out[0].id, "1");
});
