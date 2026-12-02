import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HOOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'completion-check.mjs');
const tool = (name, input) => JSON.stringify({ type: 'assistant', sessionId: 's1', message: { role: 'assistant', content: [{ type: 'tool_use', name, input }] } });
const edit = (f = '/p/src/a.js') => tool('Edit', { file_path: f });
const bash = (command) => tool('Bash', { command });
const text = JSON.stringify({ type: 'user', message: { role: 'user', content: 'hi' } });

function run(lines, extra = {}) {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cc-')), 't.jsonl');
  fs.writeFileSync(f, lines.join('\n') + '\n');
  const r = spawnSync(process.execPath, [HOOK], { input: JSON.stringify({ transcript_path: f, session_id: 's1', ...extra }), encoding: 'utf8' });
  assert.equal(r.status, 0);
  return r.stdout ? JSON.parse(r.stdout) : null;
}

test('edit with no test blocks', () => assert.equal(run([text, edit()])?.decision, 'block'));
test('edit then test allows', () => assert.equal(run([edit(), bash('npm test')]), null));
test('test then edit blocks', () => assert.equal(run([bash('pytest -q'), edit()])?.decision, 'block'));
test('docs-only edits allow', () => assert.equal(run([edit('/p/README.md'), edit('/p/docs/x.js'), edit('/p/.agent-work/s.json'), edit('/p/n.txt')]), null));
test('stop_hook_active allows', () => assert.equal(run([edit()], { stop_hook_active: true }), null));
test('verify-skill script counts as verification', () => assert.equal(run([edit(), bash('bash .claude/skills/verify-work/run.sh')]), null));
test('no edits allows; other-session entries ignored; blob entries ignored', () => {
  assert.equal(run([text, bash('ls')]), null);
  const other = edit().replace('"s1"', '"s2"');
  assert.equal(run([other]), null);
  assert.equal(run([JSON.stringify({ type: 'api-request-blob', message: { role: 'assistant', content: [{ type: 'tool_use', name: 'Edit', input: { file_path: 'a.js' } }] } })]), null);
});
test('missing transcript never blocks', () => {
  const r = spawnSync(process.execPath, [HOOK], { input: JSON.stringify({ transcript_path: '/nonexistent' }), encoding: 'utf8' });
  assert.equal(r.status, 0); assert.equal(r.stdout, '');
});
function specRun(body, { edited = true, session = 's1', rel = '.agent-work/x/spec.md' } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-'));
  const f = path.join(dir, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, body);
  return run(edited ? [tool('Write', { file_path: f })] : [text, bash('ls')]);
}
test('spec with unchecked criteria blocks once, naming path and count', () => {
  const r = specRun('# T\n## Acceptance criteria\n- [ ] a\n- [x] b — ok\n- [ ] c\n## Out of scope\n- [ ] not a criterion\n');
  assert.equal(r?.decision, 'block'); assert.match(r.reason, /spec\.md has 2 unchecked acceptance criteria/);
});
const CHANGE = 'docs/changes/2026-11-28-x/spec.md';
test('docs/changes spec with an unchecked criterion blocks the stop', () => {
  const r = specRun('---\nid: 2026-11-28-x\n---\n## Acceptance criteria\n### Group\n- [ ] a\n- [x] b — ok\n', { rel: CHANGE });
  assert.equal(r?.decision, 'block'); assert.match(r.reason, /spec\.md has 1 unchecked acceptance criteria/);
});
test('docs/changes spec with every criterion ticked allows', () =>
  assert.equal(specRun('## Acceptance criteria\n- [x] a — ok\n', { rel: CHANGE }), null));
const OPEN = '## Acceptance criteria\n- [ ] a\n', PROGRAM = { rel: 'docs/specs/002-x.md' };
test('docs/specs draft waits for approval and allows', () => {
  assert.equal(specRun('# T\nStatus: draft (outline)\n' + OPEN, PROGRAM), null);
  assert.equal(specRun('---\nstatus: draft\n---\n' + OPEN, PROGRAM), null);
});
test('docs/specs approved, or without a status, still blocks', () => {
  assert.equal(specRun('# T\nStatus: approved\n' + OPEN, PROGRAM)?.decision, 'block');
  assert.equal(specRun('# T\n' + OPEN, PROGRAM)?.decision, 'block');
  assert.equal(specRun('Status: approved\n' + OPEN + 'Status: draft\n', PROGRAM)?.decision, 'block');
});
test('a Standard spec is built while draft, so it still blocks', () =>
  assert.equal(specRun('---\nstatus: draft\n---\n' + OPEN, { rel: CHANGE })?.decision, 'block'));
test('fully checked spec allows', () => assert.equal(specRun('## Acceptance criteria\n- [x] a — ok\n\n## Plan\n- [ ] later\n'), null));
test('spec not touched this session allows', () => assert.equal(specRun('## Acceptance criteria\n- [ ] a\n', { edited: false }), null));
test('spec without the heading allows', () => assert.equal(specRun('# T\n- [ ] a\n'), null));
test('spec block respects stop_hook_active', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-')); const f = path.join(dir, 'docs/specs/001-x.md');
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, '## Acceptance criteria\n- [ ] a\n');
  assert.equal(run([tool('Edit', { file_path: f })], { stop_hook_active: true }), null);
});

const sup = (n, o = '') => tool('Edit', { file_path: '/p/src/a.js', old_string: o, new_string: n });
test('added suppression blocks, even after a test run', () => {
  const r = run([text, sup('// @ts-ignore\nx()'), bash('npm test')]);
  assert.equal(r?.decision, 'block'); assert.match(r.reason, /check suppression \(a\.js\)/);
});
test('suppression with shortcut comment, or already present, or from an earlier turn allows', () => {
  assert.equal(run([sup('x() // eslint-disable-line shortcut: legacy api, remove with v2'), bash('npm test')]), null);
  assert.equal(run([sup('// @ts-ignore\ny()', '// @ts-ignore\nx()'), bash('npm test')]), null);
  assert.equal(run([sup('it.skip("a")'), bash('npm test'), text]), null);
});
test('MultiEdit suppression blocks', () => {
  const m = tool('MultiEdit', { file_path: '/p/src/a.js', edits: [{ old_string: 'a', new_string: 'b' }, { old_string: 'c', new_string: '# noqa' }] });
  assert.equal(run([text, m, bash('npm test')])?.decision, 'block');
});

test('runtime on a 5 MB transcript is under 300 ms', () => {
  const filler = JSON.stringify({ type: 'user', message: { role: 'user', content: 'x'.repeat(900) } });
  const lines = [];
  let size = 0;
  while (size < 5 * 1024 * 1024) { lines.push(filler); size += filler.length + 1; if (lines.length % 50 === 0) { const b = bash('ls'); lines.push(b); size += b.length + 1; } }
  lines.push(edit());
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cc-')), 'big.jsonl');
  fs.writeFileSync(f, lines.join('\n') + '\n');
  const times = [];
  for (let i = 0; i < 5; i++) {
    const t = process.hrtime.bigint();
    const r = spawnSync(process.execPath, [HOOK], { input: JSON.stringify({ transcript_path: f, session_id: 's1' }), encoding: 'utf8' });
    times.push(Number(process.hrtime.bigint() - t) / 1e6);
    assert.equal(JSON.parse(r.stdout).decision, 'block');
  }
  times.sort((a, b) => a - b);
  console.log(`# completion-check on ${(size / 1048576).toFixed(1)} MB: median ${times[2].toFixed(0)} ms, max ${times[4].toFixed(0)} ms`);
  assert.ok(times[2] < 300);
});
