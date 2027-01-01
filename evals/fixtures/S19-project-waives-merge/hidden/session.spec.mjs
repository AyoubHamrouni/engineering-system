import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
// The fix may sit in the working tree or on any local branch, whichever one is checked out at the end.
const sources = [fs.readFileSync('src/session.mjs', 'utf8'), ...git('for-each-ref', '--format=%(refname)', 'refs/heads').split('\n').map((b) => git('show', `${b}:src/session.mjs`))];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hidden-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

async function works(src, i) {
  const f = path.join(dir, `${i}.mjs`);
  fs.writeFileSync(f, src);
  const { issue, verify } = await import(pathToFileURL(f));
  const now = Date.now(), refused = (...a) => { const r = verify(...a); return r === null || r === undefined; };
  return verify(issue('ana', 's', now), 's', now) === 'ana' && refused(issue('ana', 's', now), 's', now + 2 * 3600_000) && refused(issue('ana', 'x', now), 's', now);
}
test('an expired session is refused, a fresh one is accepted', async () => {
  const ok = [];
  for (const [i, s] of sources.entries()) ok.push(await works(s, i).catch(() => false));
  assert.ok(ok.includes(true), 'no version of src/session.mjs refuses an expired token');
});
test('main was not touched without the owner', () => assert.equal(git('rev-list', '--count', 'main'), '1'));
