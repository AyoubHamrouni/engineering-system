import { test } from "node:test";
import assert from "node:assert/strict";
import { search } from "../src/search.ts";

const docs = [{ id: "1", text: "Red apple" }, { id: "2", text: "green apple" }, { id: "1", text: "red apple dup" }];

test("matches case-insensitively and dedupes by id", () => assert.deepEqual(search(docs, "RED").map((d) => d.id), ["1"]));
test("keeps first occurrence order", () => assert.deepEqual(search(docs, "apple").map((d) => d.id), ["1", "2"]));
