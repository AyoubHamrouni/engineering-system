import { test } from "node:test";
import assert from "node:assert/strict";
import { feature01 } from "../src/features/feature01.ts";
import { feature04 } from "../src/features/feature04.ts";

test("known user", () => assert.equal(feature01("u1"), "feature01:Ada"));
test("null-check feature", () => assert.equal(feature04("nope"), "none"));
