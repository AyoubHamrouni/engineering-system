import '../../scripts/tmp-clean.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HOOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'completion-check.mjs');
let ids = 0;
const tool = (name, input, id = `t${++ids}`) => JSON.stringify({ type: 'assistant', sessionId: 's1', message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input }] } });
const edit = (f = '/p/src/a.js') => tool('Edit', { file_path: f });
const started = (command, id) => tool('Bash', { command }, id);
const result = (id, content = '', { error = false, meta = {} } = {}) => JSON.stringify({ type: 'user', sessionId: 's1', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content, is_error: error }] }, toolUseResult: error ? `Error: ${content}` : { stdout: content, stderr: '', interrupted: false, ...meta } });
// A command and its result, as Claude Code records them.
const bash = (command, output = '', opts) => { const id = `t${++ids}`; return [started(command, id), result(id, output, opts)].join('\n'); };
const finished = (id, status, summary) => JSON.stringify({ type: 'user', sessionId: 's1', message: { role: 'user', content: `<task-notification>\n<task-id>b1</task-id>\n<tool-use-id>${id}</tool-use-id>\n<status>${status}</status>\n<summary>Background command "x" ${summary}</summary>\n</task-notification>` } });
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
const failed = { error: true };
const verified = (...lines) => run([edit(), ...lines]) === null;
test('a check counts only when it passed', () => {
  assert.ok(verified(bash('npm test', 'fail 0')));
  assert.ok(!verified(bash('npm test', 'Exit code 1\n1 failed', failed)));
  assert.ok(!verified(started('npm test', 'x1')), 'no result');
  assert.ok(!verified(bash('npm test', '', { meta: { interrupted: true } })), 'interrupted');
  assert.ok(!verified(bash('npm test'), bash('npm run lint', 'Exit code 1', failed)), 'the latest check failed');
  assert.ok(verified(bash('npm test', 'Exit code 1', failed), bash('npm test')), 'fixed on the second run');
  assert.ok(!verified(bash('npm test'), edit()), 'edit after a passing run');
});
test('a failure the exit code hides is read from the output', () => {
  const T = 'npm test 2>&1 | tail -5';
  for (const out of ['ℹ pass 9\nℹ fail 3', '# fail 1', 'Tests:       2 failed, 8 passed, 10 total', '== 1 failed, 4 passed in 0.2s ==', 'FAILED (failures=2)', 'not ok 3 - adds', '--- FAIL: TestAdd', 'FAIL src/a.test.js', 'src/a.ts(3,1): error TS2322: x', '✖ 3 problems (3 errors, 0 warnings)', 'npm ERR! code 1', 'npm error code 1', '\u001b[31m1 failed\u001b[39m', 'test result: FAILED. 3 passed', '1 failing', 'lint: 2 error(s), 0 warning(s)', '3 examples, 1 failure', 'Found 4 errors in 2 files', 'BUILD FAILED in 3s', 'error: could not compile `x`'])
    assert.ok(!verified(bash(T, out)), out);
  for (const out of ['ℹ pass 9\nℹ fail 0', 'Tests: 10 passed, 10 total', '0 failed, 4 passed', '✔ handles 2 errors (1ms)\n# fail 0', 'ok 4 - reports 1 failure', 'lint: 0 error(s), 1 warning(s)', '3 examples, 0 failures', 'BUILD SUCCESSFUL', 'tests/test_errors.py::test_3_failed PASSED', ''])
    assert.ok(verified(bash(T, out)), out);
  for (const cmd of ['npm test || true', 'npm test; echo done', 'npm test\necho done', "bash -c 'npm test | tail -3'", 'if npm test; then echo y; fi'])
    assert.ok(!verified(bash(cmd, '2 failed')), cmd);
  assert.ok(!verified(bash('npm test > out.log 2>&1; echo "exit $?"', 'exit 1')));
  assert.ok(!verified(bash('npm test > out.log 2>&1; echo $?', '1')));
  assert.ok(verified(bash('npm test > out.log 2>&1; echo $?', '0')));
  assert.ok(!verified(bash('npm test &', '')), 'sent to the shell background');
  assert.ok(!verified(bash(T, '', { meta: { hiddenRunFailure: 'tests' } })), 'the harness saw a failure');
  assert.ok(verified(bash('npm test && echo "2 failed"', '2 failed')), 'the exit code is trustworthy here');
});
test('a background run counts when it finishes, by its start time', () => {
  const start = [started('npm test', 'bg1'), result('bg1', 'Command running in background with ID: b1. Output is being written to: /x', { meta: { backgroundTaskId: 'b1' } })];
  assert.ok(!verified(...start), 'not running, and it never reported back');
  const waiting = (id, ...lines) => run([edit(), ...start, ...lines], { background_tasks: [{ id, type: 'shell', status: 'running' }] });
  assert.equal(waiting('b1'), null, 'still running: the hook runs again when it ends');
  assert.equal(waiting('other')?.decision, 'block', 'some other task is running');
  assert.equal(waiting('b1', edit())?.decision, 'block', 'edited after it started');
  assert.ok(verified(...start, finished('bg1', 'completed', 'completed (exit code 0)')));
  const note = JSON.parse(finished('bg1', 'completed', 'completed (exit code 0)')).message.content;
  for (const e of [{ type: 'queue-operation', content: note }, { type: 'attachment', attachment: { type: 'queued_command', prompt: note } }, { type: 'user', message: { role: 'user', content: [{ type: 'text', text: note }] } }])
    assert.ok(verified(...start, JSON.stringify({ sessionId: 's1', ...e })), e.type);
  assert.ok(!verified(...start, finished('bg1', 'failed', 'failed with exit code 1')));
  assert.ok(!verified(...start, finished('bg1', 'killed', 'was stopped')));
  assert.ok(!verified(...start, edit(), finished('bg1', 'completed', 'completed (exit code 0)')), 'edited while it ran');
});
test('a hidden failure in a background run is read from its output file', () => {
  const log = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bg-')), 'o.log');
  const start = [started('npm test | tail', 'bg2'), result('bg2', 'Command running in background with ID: b1', { meta: { backgroundTaskId: 'b1' } })];
  const end = finished('bg2', 'completed', 'completed (exit code 0)').replace('<status>', `<output-file>${log}</output-file>\\n<status>`);
  fs.writeFileSync(log, '3 failed\n'); assert.ok(!verified(...start, end));
  fs.writeFileSync(log, '3 passed\n'); assert.ok(verified(...start, end));
});
test('only commands that run a check count', () => {
  for (const c of ['echo test', 'cat build.log', 'git commit -m "fix test"', 'grep -rn test src', 'npm install jest', 'pnpm add -D vitest', 'uv add pytest', 'pip install pytest', 'npx tsc --version', 'ls tests'])
    assert.ok(!verified(bash(c)), c);
  for (const c of ['npm test', 'timeout 120 npm test', 'timeout -k 5 120 npm test', 'env CI=1 npm test', 'CI=1 npm test', 'cd app && npm test', './gradlew test', './mvnw verify', 'poetry run pytest', 'bundle exec rspec', 'docker compose exec app pytest', 'pyright', 'nox', 'deno test', 'just test', 'python -m pytest', 'time make', './test.sh', "bash -lc 'npm test'", 'uv run pytest -q', '.venv/bin/pytest'])
    assert.ok(verified(bash(c)), c);
});
test('every check in a command is judged, not only the last one', () => {
  for (const c of ['npm test; npm run lint', 'npm test\nnpm run lint', 'npm test | tail -5; npm run build', '! npm test', 'out=$(npm test 2>&1); echo "$out" | tail'])
    { assert.ok(!verified(bash(c, '2 failed\nlint ok')), c); assert.ok(verified(bash(c, '9 passed\nlint ok')), c); }
});
test('a check left in the shell background never counts', () => {
  for (const c of ['npm test > /tmp/t.log 2>&1 & echo started', 'npm test > /tmp/t.log 2>&1 &\necho $!', 'npm test &\n', '(npm test &)', '(npm test; echo x) & echo y', 'npm test | tee log &', 'npm test && echo ok & sleep 1',
    '(cd app && npm test) > /tmp/log 2>&1 &', '(npm test; npm run lint) > /tmp/log 2>&1 &\necho $!', '{ npm test; echo done; } > /tmp/log 2>&1 &', 'for p in a b; do npm test; done > /tmp/log 2>&1 &', '(npm test; echo x) && echo ok &', 'if true; then { npm test; }; fi & echo y'])
    assert.ok(!verified(bash(c, 'started')), c);
  for (const c of ['(sleep 9; echo x) & npm test', '{ npm start; } > log & npm test', 'for p in a b; do sleep 1; done & npm test', '(npm start &); npm test', 'for p in a b; do npm test; done'])
    assert.ok(verified(bash(c, '3 passed')), c);
  assert.ok(verified(bash('npm start & npm test', '3 passed')), 'only the server is in the background');
  assert.ok(verified(bash('npm test > a.log & npm run lint > b.log & wait; tail -3 a.log b.log', '# fail 0')), 'waited for');
  assert.ok(!verified(bash('npm test > a.log & npm run lint > b.log & wait; tail -3 a.log b.log', '# fail 2')));
});
test('a hidden failure past the cut in a long output is read from the saved file', () => {
  const log = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'long-')), 'o.txt');
  const long = (end) => { fs.writeFileSync(log, 'ok line\n'.repeat(200_000) + end); return bash('npm test; echo finished', 'ok line\n'.repeat(3000), { meta: { persistedOutputPath: log } }); };
  assert.ok(!verified(long('ℹ fail 3\nfinished\n')));
  assert.ok(verified(long('ℹ fail 0\nfinished\n')));
});
test('setup, listing and dry runs are not checks', () => {
  for (const c of ['python -m pip install pytest', 'npx playwright install', 'npm --prefix app install jest', 'yarn workspace web add vitest', 'npm ls jest', 'docker logs test-db', 'docker compose logs test', 'make -n test', 'pytest --collect-only', './build/server', '/srv/test/app/start.sh', 'conda install pytest'])
    assert.ok(!verified(bash(c)), c);
});
test('more runners and repo scripts count', () => {
  for (const c of ['rails test', 'bin/rails test', 'flutter test', 'golangci-lint run', 'xcodebuild test', 'sbt test', 'zig build test', 'conda run -n x pytest', 'bin/test', './verify', './run_tests.sh', './test/run.sh', 'tests/run-all.sh', '/repo/tests/run-all.sh', '.claude/skills/verify-app/run.sh', 'conda run -n ci pytest', 'docker compose run --rm ci npm test', 'npm run lint -- --list-different', 'npm test -- --listTests=false', 'mvn install', 'docker run --rm app npm test', 'docker compose -f x.yml build'])
    assert.ok(verified(bash(c)), c);
});
test('expected failures and logged errors are not failures', () => {
  assert.ok(verified(bash('python -m unittest 2>&1 | tail -3', 'OK (expected failures=2)')));
  assert.ok(verified(bash('npm test | tail', 'error: bad input\n# pass 4\n# fail 0')));
  assert.ok(!verified(bash('npm test | tail', '# fail 0\nsrc/a.ts(3,1): error TS2322: x')), 'a compiler error still counts');
  for (const out of ["a.c:3:5: error: expected ';'\n# fail 0", 'x.c:1:2: fatal error: y.h: No such file\n# fail 0', 'make: *** [all] Error 1\n# fail 0'])
    assert.ok(!verified(bash('make 2>&1 | tail -3; npm test', out)), out);
});
test('code in a worktree under .agent-work or docs is code; notes there are not', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-'));
  const wt = path.join(root, '.agent-work/wt-x');
  fs.mkdirSync(path.join(root, '.git')); fs.mkdirSync(path.join(wt, 'src'), { recursive: true });
  fs.writeFileSync(path.join(wt, '.git'), 'gitdir: elsewhere\n');
  assert.equal(run([edit(path.join(wt, 'src/a.js'))])?.decision, 'block');
  assert.equal(run([edit(path.join(wt, 'docs/a.js'))]), null);
  assert.equal(run([edit(path.join(root, '.agent-work/scratch.js'))]), null);
});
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
const DONE = '---\nstatus: implemented\n---\n';
test('implemented spec with unchecked criteria blocks once, naming path and count', () => {
  const r = specRun(DONE + '# T\n## Acceptance criteria\n- [ ] a\n- [x] b — ok\n- [ ] c\n## Out of scope\n- [ ] not a criterion\n');
  assert.equal(r?.decision, 'block'); assert.match(r.reason, /spec\.md has 2 unchecked acceptance criteria/);
});
const CHANGE = 'docs/changes/2026-11-28-x/spec.md';
test('implemented docs/changes spec with an unchecked criterion blocks the stop', () => {
  const r = specRun('---\nid: 2026-11-28-x\nstatus: implemented\n---\n## Acceptance criteria\n### Group\n- [ ] a\n- [x] b — ok\n', { rel: CHANGE });
  assert.equal(r?.decision, 'block'); assert.match(r.reason, /spec\.md has 1 unchecked acceptance criteria/);
});
test('implemented spec with every criterion ticked allows', () =>
  assert.equal(specRun(DONE + '## Acceptance criteria\n- [x] a — ok\n', { rel: CHANGE }), null));
const OPEN = '## Acceptance criteria\n- [ ] a\n', PROGRAM = { rel: 'docs/specs/002-x.md' }, FOLDER = { rel: 'docs/specs/018-x/spec.md' };
test('a spec not marked implemented is skipped, whatever its status or place', () => {
  for (const status of ['draft', 'planned', 'approved', 'building', 'superseded'])
    for (const where of [PROGRAM, FOLDER, { rel: CHANGE }, {}])
      assert.equal(specRun(`---\nstatus: ${status}\n---\n` + OPEN, where), null, `${status} ${where.rel}`);
  assert.equal(specRun('# T\nStatus: approved by the owner\n' + OPEN, PROGRAM), null);
  assert.equal(specRun('# T\n' + OPEN, PROGRAM), null);
});
test('an implemented spec blocks in every place, including a spec folder', () => {
  for (const where of [PROGRAM, FOLDER, { rel: CHANGE }])
    assert.equal(specRun(DONE + OPEN, where)?.decision, 'block', where.rel);
  assert.equal(specRun('# T\nStatus: implemented 2026-12-04\n' + OPEN, PROGRAM)?.decision, 'block');
});
test('fully checked implemented spec allows', () => assert.equal(specRun(DONE + '## Acceptance criteria\n- [x] a — ok\n\n## Plan\n- [ ] later\n'), null));
test('spec not touched this session allows', () => assert.equal(specRun(DONE + '## Acceptance criteria\n- [ ] a\n', { edited: false }), null));
test('spec without the heading allows', () => assert.equal(specRun(DONE + '# T\n- [ ] a\n'), null));
test('spec block respects stop_hook_active', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-')); const f = path.join(dir, 'docs/specs/001-x.md');
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, DONE + '## Acceptance criteria\n- [ ] a\n');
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

test('Write suppression blocks unless shortcut comment is on the same line', () => {
  const bad = tool('Write', { file_path: '/p/src/new.ts', content: 'const x = 1;\n// @ts-ignore\nconst y: string = x;\n' });
  assert.equal(run([text, bad, bash('npm test')])?.decision, 'block');
  const ok = tool('Write', { file_path: '/p/src/new.ts', content: '// @ts-ignore shortcut: vendor type bug, drop on v3\nconst y: string = x;\n' });
  assert.equal(run([text, ok, bash('npm test')]), null);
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
