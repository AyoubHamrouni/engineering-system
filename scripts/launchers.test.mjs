import './tmp-clean.mjs';
// Installed launchers are symlinks: each must behave exactly like the script it points at,
// and must run by name alone, as core/AGENTS.md says to call it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'launch-'));

for (const [name, args] of [['learn', ['--help']], ['learn', ['--bogus']], ['browser', ['--help']], ['second-opinion', ['--help']], ['second-opinion', ['--bogus']], ['workspace', ['--help']]]) {
  test(`${name} ${args.join(' ')} through a link matches the script`, () => {
    const script = path.join(HERE, `${name}.mjs`);
    const link = path.join(dir, name);
    if (!fs.existsSync(link)) fs.symlinkSync(script, link);
    const run = (bin, a) => { const r = spawnSync(bin, a, { encoding: 'utf8', cwd: HERE }); return { status: r.status, stdout: r.stdout, stderr: r.stderr, error: r.error?.code }; };
    const direct = run(process.execPath, [script, ...args]);
    assert.notEqual(direct.stdout + direct.stderr, '', 'the script itself must print something');
    assert.deepEqual(run(link, args), direct);
  });
}
