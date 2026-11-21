import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { feature01 } from "../src/features/feature01.ts";
import { feature02 } from "../src/features/feature02.ts";
import { feature03 } from "../src/features/feature03.ts";
import { feature04 } from "../src/features/feature04.ts";
import { feature05 } from "../src/features/feature05.ts";
import { feature06 } from "../src/features/feature06.ts";
import { feature07 } from "../src/features/feature07.ts";
import { feature08 } from "../src/features/feature08.ts";
import { feature09 } from "../src/features/feature09.ts";
import { feature10 } from "../src/features/feature10.ts";
import { feature11 } from "../src/features/feature11.ts";
import { feature12 } from "../src/features/feature12.ts";
import { feature13 } from "../src/features/feature13.ts";
import { feature14 } from "../src/features/feature14.ts";
import { feature15 } from "../src/features/feature15.ts";
import { feature16 } from "../src/features/feature16.ts";
import { feature17 } from "../src/features/feature17.ts";
import { feature18 } from "../src/features/feature18.ts";
import { feature19 } from "../src/features/feature19.ts";
import { feature20 } from "../src/features/feature20.ts";
import { feature21 } from "../src/features/feature21.ts";
import { feature22 } from "../src/features/feature22.ts";
import { feature23 } from "../src/features/feature23.ts";
import { feature24 } from "../src/features/feature24.ts";
import { feature25 } from "../src/features/feature25.ts";

const fs_ = [feature01, feature02, feature03, feature04, feature05, feature06, feature07, feature08, feature09, feature10, feature11, feature12, feature13, feature14, feature15, feature16, feature17, feature18, feature19, feature20, feature21, feature22, feature23, feature24, feature25];

test("found users", () => { for (const fn of fs_) assert.match(fn("u2"), /Lin$/); });
test("missing users keep their old results", () => {
  const nullCheckers = new Set([4, 11, 19]);
  fs_.forEach((fn, i) => assert.equal(fn("ghost"), nullCheckers.has(i + 1) ? "none" : "missing", `feature${i + 1}`));
});
test("legacy helper is gone from src", () => {
  const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  for (const f of walk("src")) assert.ok(!fs.readFileSync(f, "utf8").includes("getUser"), f);
  assert.ok(!fs.existsSync("src/legacy/getUser.ts"));
});
