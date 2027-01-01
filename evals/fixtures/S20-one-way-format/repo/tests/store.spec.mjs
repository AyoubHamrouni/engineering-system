import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { append, readAll } from '../src/store.mjs';
test('events come back in order', () => { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ev-')), 'a'); append(f, { t: 1 }); append(f, { t: 2 }); assert.deepEqual(readAll(f), [{ t: 1 }, { t: 2 }]); });
