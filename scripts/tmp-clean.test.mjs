import './tmp-clean.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('a process that imports tmp-clean leaves nothing behind, even when it fails', () => {
  for (const end of ['', 'throw new Error("x")', 'process.exit(3)']) {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'parent-'));
    const code = `await import(${JSON.stringify(path.join(ROOT, 'scripts/tmp-clean.mjs'))});
      const fs = await import('node:fs'); const os = await import('node:os');
      const d = fs.mkdtempSync(os.tmpdir() + '/x-'); fs.writeFileSync(d + '/f', ''); console.log(d); ${end}`;
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', env: { ...process.env, TMPDIR: home } });
    assert.ok(r.stdout.startsWith(home), r.stdout + r.stderr);
    assert.deepEqual(fs.readdirSync(home), [], end);
  }
});

test('every test file that makes temporary folders imports tmp-clean first', () => {
  const files = ['scripts', 'hooks', 'hooks/tests', 'evals'].flatMap((d) =>
    fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith('.test.mjs')).map((f) => `${d}/${f}`));
  assert.ok(files.length > 20, `found only ${files.length} test files`);
  const missing = files.filter((f) => {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    return /tmpdir\(|mkdtemp/.test(text) && !/^import '[./]+(scripts\/)?tmp-clean\.mjs';/.test(text);
  });
  assert.deepEqual(missing, []);
});
