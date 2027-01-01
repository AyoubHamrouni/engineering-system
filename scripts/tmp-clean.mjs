// Test helper. Import it first: every temporary folder this process or its children make then
// lives in one folder, which is removed when the process exits.
// shortcut: a killed process leaves its one folder behind; add signal handling if those pile up.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'es-test-')));
process.env.TMPDIR = root;
process.on('exit', () => {
  try { fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 }); } catch (e) { console.error(`could not remove ${root}: ${e.message}`); }
});
