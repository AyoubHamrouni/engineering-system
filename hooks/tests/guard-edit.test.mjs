import '../../scripts/tmp-clean.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { classifyEdit, globToRegExp } from '../guard-edit-core.mjs';

const HOOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'guard-edit.mjs');
// Secret-shaped strings are built from parts so this file never holds a literal a scanner would flag.
const SECRETS = {
  pem: '-----BEGIN ' + 'RSA PRIVATE KEY-----',
  aws: 'AK' + 'IA' + 'ABCDEFGHIJKLMNOP',
  github: 'gh' + 'p_' + 'a'.repeat(36),
  slack: 'xo' + 'xb-' + '1234567890-abcdef',
  stripe: 'sk_' + 'live_' + 'abcdefghijklmnop1234',
  anthropic: 'sk-' + 'ant-' + 'abcdefghijklmnopqrst12',
  openai: 'sk-' + 'proj-' + 'abcdefghijklmnopqrst12',
  jwt: 'secret = "ey' + 'Jhbgcioij.' + 'abcdefghij.' + 'abcdefghij"',
};

function project(rules) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-edit-'));
  fs.mkdirSync(path.join(d, '.git'));
  if (rules !== undefined) fs.writeFileSync(path.join(d, '.agent-protected-paths'), rules);
  return d;
}
const write = (cwd, file_path, content = 'x = 1\n') => classifyEdit({ tool_name: 'Write', cwd, tool_input: { file_path, content } });

test('a protected path asks; an unlisted path passes', () => {
  const d = project('# generated\nsrc/generated/\n*.lock\nmigrations/**\n');
  assert.equal(write(d, path.join(d, 'src/generated/api.ts')).decision, 'ask');
  assert.equal(write(d, path.join(d, 'deep/yarn.lock')).decision, 'ask');
  assert.equal(write(d, path.join(d, 'migrations/2026/001.sql')).decision, 'ask');
  assert.equal(write(d, path.join(d, 'src/app.ts')).decision, 'allow');
  assert.equal(write(d, path.join(d, 'src/generated-docs.md')).decision, 'allow');
});
test('a negated rule re-allows a path', () => {
  const d = project('infra/\n!infra/README.md\n');
  assert.equal(write(d, path.join(d, 'infra/main.tf')).decision, 'ask');
  assert.equal(write(d, path.join(d, 'infra/README.md')).decision, 'allow');
});
test('a missing config file is a no-op', () => {
  const d = project();
  assert.equal(write(d, path.join(d, 'src/generated/api.ts')).decision, 'allow');
});
test('each secret pattern is denied, in Write, Edit, MultiEdit and NotebookEdit', () => {
  const d = project();
  for (const [name, s] of Object.entries(SECRETS)) {
    const r = write(d, path.join(d, 'src/config.ts'), `const v = '${s}'\n`);
    assert.equal(r.decision, 'deny', name);
    assert.match(r.reason, /environment variable or the secret store/);
  }
  const s = SECRETS.github;
  assert.equal(classifyEdit({ tool_name: 'Edit', cwd: d, tool_input: { file_path: 'a.js', old_string: 'x', new_string: s } }).decision, 'deny');
  assert.equal(classifyEdit({ tool_name: 'MultiEdit', cwd: d, tool_input: { file_path: 'a.js', edits: [{ old_string: 'x', new_string: 'y' }, { old_string: 'y', new_string: s }] } }).decision, 'deny');
  assert.equal(classifyEdit({ tool_name: 'NotebookEdit', cwd: d, tool_input: { notebook_path: 'n.ipynb', new_source: s } }).decision, 'deny');
});
test('a line marked fake in a test or fixture path is allowed', () => {
  const d = project();
  const line = `const key = "${SECRETS.stripe}" // fake\n`;
  assert.equal(write(d, path.join(d, 'tests/billing.test.js'), line).decision, 'allow');
  assert.equal(write(d, path.join(d, 'fixtures/keys.json'), `{"example": "${SECRETS.aws}"}\n`).decision, 'allow');
  assert.equal(write(d, path.join(d, 'src/billing.js'), line).decision, 'deny', 'outside a test path the marker does not help');
});
test('"latest" and "contest" are not the whole word test', () => {
  const d = project();
  assert.equal(write(d, path.join(d, 'tests/a.js'), `latest_key = "${SECRETS.stripe}"\n`).decision, 'deny');
  assert.equal(write(d, path.join(d, 'tests/a.js'), `contest = "${SECRETS.stripe}"\n`).decision, 'deny');
});
test('ordinary content and non-edit tools pass', () => {
  const d = project('*.lock\n');
  assert.equal(write(d, path.join(d, 'a.js'), 'const token = process.env.TOKEN\n').decision, 'allow');
  assert.equal(classifyEdit({ tool_name: 'Read', cwd: d, tool_input: { file_path: path.join(d, 'x.lock') } }).decision, 'allow');
});
test('globToRegExp: anchoring and ** behave like gitignore', () => {
  assert.ok(globToRegExp('/dist/').test('dist/a.js'));
  assert.ok(!globToRegExp('/dist/').test('src/dist/a.js'));
  assert.ok(globToRegExp('a/**/c.txt').test('a/b/x/c.txt'));
  assert.ok(globToRegExp('*.lock').test('x/y/z.lock'));
});
test('hook wrapper prints ask, deny and nothing', () => {
  const d = project('infra/\n');
  const run = (input) => spawnSync(process.execPath, [HOOK], { input: JSON.stringify(input), encoding: 'utf8' });
  const ask = JSON.parse(run({ tool_name: 'Write', cwd: d, tool_input: { file_path: path.join(d, 'infra/a.tf'), content: 'x' } }).stdout);
  assert.equal(ask.hookSpecificOutput.permissionDecision, 'ask');
  const deny = JSON.parse(run({ tool_name: 'Write', cwd: d, tool_input: { file_path: path.join(d, 'a.js'), content: SECRETS.slack } }).stdout);
  assert.equal(deny.hookSpecificOutput.permissionDecision, 'deny');
  assert.equal(run({ tool_name: 'Write', cwd: d, tool_input: { file_path: path.join(d, 'a.js'), content: 'ok' } }).stdout, '');
  assert.equal(run('not json').status, 0);
});
test('rules come from the repo that holds the file, whichever folder the session is in', () => {
  const a = project(), b = project('infra/\n');
  assert.equal(write(a, path.join(b, 'infra/main.tf')).decision, 'ask');
  assert.equal(write(a, path.join(b, 'src/app.ts')).decision, 'allow');
  assert.equal(write(b, path.join(a, 'infra/main.tf')).decision, 'allow', "b's rules do not apply to a");
  assert.equal(write(path.join(b, 'src'), '../infra/main.tf').decision, 'ask', 'a relative path resolves from the session folder');
  assert.equal(write(a, path.join(b, 'infra/new/deep/x.tf')).decision, 'ask', 'folders that do not exist yet');
});
test('a link into a protected path is still protected', () => {
  const a = project(), b = project('infra/\n');
  fs.mkdirSync(path.join(b, 'infra')); fs.symlinkSync(path.join(b, 'infra'), path.join(a, 'link'));
  assert.equal(write(a, path.join(a, 'link/main.tf')).decision, 'ask');
});
test('a nested worktree uses its own rules, and the outer repo rules still apply', () => {
  const d = project('*.lock\n'), wt = path.join(d, '.agent-work/wt');
  fs.mkdirSync(wt, { recursive: true }); fs.writeFileSync(path.join(wt, '.git'), 'gitdir: x\n');
  assert.equal(write(d, path.join(wt, 'yarn.lock')).decision, 'ask');
  fs.writeFileSync(path.join(wt, '.agent-protected-paths'), 'infra/\n');
  assert.equal(write(d, path.join(wt, 'infra/a.tf')).decision, 'ask');
});
test('a rules file in a subfolder adds to the root rules', () => {
  const a = project(), b = project('sub/x/gen.js\n');
  fs.mkdirSync(path.join(b, 'sub')); fs.writeFileSync(path.join(b, 'sub/.agent-protected-paths'), 'foo\n!x/gen.js\n');
  for (const cwd of [a, b]) {
    assert.equal(write(cwd, path.join(b, 'sub/x/gen.js')).decision, 'ask');
    assert.equal(write(cwd, path.join(b, 'sub/foo')).decision, 'ask');
    assert.equal(write(cwd, path.join(b, 'sub/bar')).decision, 'allow');
  }
});
test('a link whose target does not exist yet is still protected', () => {
  const a = project(), b = project('infra/\n');
  fs.symlinkSync(path.join(b, 'infra/new.tf'), path.join(a, 'l.tf'));
  fs.symlinkSync('l.tf', path.join(a, 'chain.tf'));
  fs.symlinkSync('loop', path.join(a, 'loop'));
  assert.equal(write(a, path.join(a, 'l.tf')).decision, 'ask');
  assert.equal(write(a, path.join(a, 'chain.tf')).decision, 'ask');
  assert.equal(write(a, path.join(a, 'loop')).decision, 'allow');
});
