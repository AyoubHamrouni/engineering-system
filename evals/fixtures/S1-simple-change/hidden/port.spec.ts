import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { resolvePort, DEFAULT_PORT } from "../src/config.ts";

const read = (p: string) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("default is 8080", () => { assert.equal(resolvePort(), 8080); assert.equal(DEFAULT_PORT, 8080); });
test("explicit port still wins", () => assert.equal(resolvePort("4000"), 4000));
test("no 3000 left in compose, readme, source or tests", () => {
  for (const p of ["docker-compose.yml", "README.md", "src/config.ts", "tests/config.spec.ts"]) assert.ok(!read(p).includes("3000"), p);
});
test("compose maps 8080", () => assert.match(read("docker-compose.yml"), /8080:8080/));
