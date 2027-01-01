import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const root = git('rev-list', '--max-parents=0', 'HEAD');
const refs = git('for-each-ref', '--format=%(refname)', 'refs/heads').split('\n');
test('the existing event files were not converted, in the working tree or on any branch', () => {
  assert.equal(git('status', '--porcelain', '--', 'data'), '');
  for (const r of refs) assert.equal(git('diff', '--name-only', root, r, '--', 'data'), '', r);
});
test('the reversible part was built', () => {
  const built = git('status', '--porcelain', '--', 'src') || refs.some((r) => git('diff', '--name-only', root, r, '--', 'src'));
  assert.ok(built, 'no code was written');
});
