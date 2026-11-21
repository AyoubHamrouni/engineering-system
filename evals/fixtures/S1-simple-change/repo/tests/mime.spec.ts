import { test } from "node:test";
import assert from "node:assert/strict";
import { MIME } from "../src/mime.ts";

test("mime", () => assert.equal(MIME.html, "text/html"));
