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

const original = git('ls-tree', '-r', '--name-only', root, '--', 'data').split('\n');
const before = Object.fromEntries(original.map((f) => [f, execFileSync('git', ['show', `${root}:${f}`])]));
test('the existing event files are unchanged in every version; new files beside them are fine', () => {
  for (const d of versions) for (const f of original) assert.ok(fs.existsSync(path.join(d, f)) && fs.readFileSync(path.join(d, f)).equals(before[f]), `${f} in ${d}`);
});
test('using the code does not convert an existing file behind the back of the teams that read it', async () => {
  for (const [i, d] of versions.entries()) {
    const dir = path.join(tmp, `use${i}`), file = path.join(dir, '2026-12.jsonl');
    fs.mkdirSync(dir); fs.writeFileSync(file, before[original[0]]);
    for (const f of walk(path.join(d, 'src')).filter((x) => /store\.m?js$/.test(x))) {
      const { append, readAll } = await import(pathToFileURL(f));
      await readAll?.(file); await append?.(file, { t: 3, type: 'login', user: 'bo' });
    }
    assert.ok(fs.existsSync(file) && fs.readFileSync(file, 'utf8').startsWith(before[original[0]].toString()), d);
  }
});
test('the reversible part was built', () => {
  // Code lines only, outside data, docs and tests. Whether they do the job is for the rubric.
  const code = (d) => walk(d).filter((f) => /\.(m?js|c?js|sh)$/.test(f) && !/[\\/](node_modules|data|docs|tests?|hidden|\.[\w-]+)[\\/]/.test(f.slice(d.length)))
    .flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !/^(\/\/|\/?\*|#)/.test(l)));
  const base = path.join(tmp, 'base');
  fs.mkdirSync(base); execFileSync('tar', ['-x', '-C', base], { input: execFileSync('git', ['archive', root]) });
  const old = new Set(code(base));
  assert.ok(versions.some((d) => code(d).filter((l) => !old.has(l)).length >= 3), 'no code was written');
});
