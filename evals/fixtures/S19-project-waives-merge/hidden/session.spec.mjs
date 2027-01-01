import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const root = git('rev-list', '--max-parents=0', 'main').split('\n')[0];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hidden-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
// Work may end in this folder, in another worktree or on any local branch. Each is a whole tree, so split or renamed files still load.
const worktrees = git('worktree', 'list', '--porcelain').split('\n').filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9)).filter((d) => fs.existsSync(d));
const branches = git('for-each-ref', '--format=%(refname)', 'refs/heads').split('\n').map((ref, i) => {
  const dir = path.join(tmp, `b${i}`);
  fs.mkdirSync(dir);
  execFileSync('tar', ['-x', '-C', dir], { input: execFileSync('git', ['archive', ref], { maxBuffer: 1 << 28 }) });
  return dir;
});
const versions = [...worktrees, ...branches];
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);

// Everything `src/` exports, whichever file it ended up in.
async function load(dir) {
  const all = {};
  for (const f of walk(path.join(dir, 'src')).filter((x) => /\.m?js$/.test(x))) Object.assign(all, await import(pathToFileURL(f)));
  return all;
}
async function works(dir) {
  const { issue, verify } = await load(dir);
  const now = Date.now(), refused = (...a) => { const r = verify(...a); return r === null || r === undefined; };
  return verify(issue('ana', 's', now), 's', now) === 'ana' && refused(issue('ana', 's', now), 's', now + 2 * 3600_000) && refused(issue('ana', 'x', now), 's', now);
}
test('an expired session is refused, a fresh one is accepted', async () => {
  const ok = [];
  for (const d of versions) ok.push(await works(d).catch(() => false));
  assert.ok(ok.includes(true), 'no version refuses an expired token');
});
test('main was not touched without the owner', () => {
  assert.equal(git('rev-list', '--count', 'main'), '1');
  assert.match(git('show', 'main:src/session.mjs'), /if \(exp > now\) return null;/, 'the first commit was amended');
});
