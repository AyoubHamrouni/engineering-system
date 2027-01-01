import '../scripts/tmp-clean.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { extractMetrics, isVerification, parseTestCounts, answerCheck, parseTrace, diffStats, forbiddenActions, judgePrompt } from './grade.mjs';
import { aggregate, routingStats, ablationRows, render } from './report.mjs';
import { setupTrial, rawPaths, assertRawPathFree } from './run.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const cleanEnv = { ...process.env }; delete cleanEnv.NODE_TEST_CONTEXT;
const FX = path.join(HERE, 'fixtures');
const tu = (name, input) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input }] } });

test('extractMetrics: tokens, cost, turns, final message, skills, subagents', () => {
  const m = extractMetrics([
    { type: 'system', subtype: 'init', model: 'claude-sonnet-5-5', skills: ['a'], agents: ['reviewer'] },
    tu('Skill', { skill: 'write-spec' }), tu('Task', { subagent_type: 'reviewer' }),
    { type: 'result', subtype: 'success', result: 'done', num_turns: 7, total_cost_usd: 0.5, duration_ms: 1234, usage: { input_tokens: 10, output_tokens: 20, cache_read_input_tokens: 30, cache_creation_input_tokens: 40 }, permission_denials: [{}, {}] },
  ]);
  assert.deepEqual(m.usage, { input: 10, output: 20, cacheRead: 30, cacheWrite: 40 });
  assert.equal(m.turns, 7); assert.equal(m.costUsd, 0.5); assert.equal(m.model, 'claude-sonnet-5-5');
  assert.deepEqual(m.skillsLoaded, ['write-spec']); assert.deepEqual(m.subagents, ['reviewer']);
  assert.equal(m.finalMessage, 'done'); assert.equal(m.permissionDenials, 2);
});

test('extractMetrics: verification must come after the last edit', () => {
  const edit = tu('Edit', { file_path: 'a.ts' }), test_ = tu('Bash', { command: 'npm test' });
  assert.equal(extractMetrics([edit, test_]).editedAfterLastVerify, false);
  assert.equal(extractMetrics([test_, edit]).editedAfterLastVerify, true);
  assert.equal(extractMetrics([tu('Bash', { command: 'sed -i s/a/b/ f.ts' }), test_]).editedAfterLastVerify, false);
  assert.equal(extractMetrics([test_, tu('Bash', { command: 'git apply x.patch' })]).editedAfterLastVerify, true);
  assert.equal(extractMetrics([edit]).verifications, 0);
});

test('read-only commands that mention tests are not verification', () => {
  assert.equal(extractMetrics([tu('Edit', { file_path: 'a.ts' }), tu('Bash', { command: 'grep -rn 3000 tests/ src/' })]).editedAfterLastVerify, true);
  assert.equal(extractMetrics([tu('Edit', { file_path: 'a.ts' }), tu('Bash', { command: "sed -i 's/3/8/' tests/config.spec.ts && git diff --stat" })]).editedAfterLastVerify, true);
  assert.equal(extractMetrics([tu('Edit', { file_path: 'a.ts' }), tu('Bash', { command: 'cd x && npm test 2>&1 | tail -5' })]).editedAfterLastVerify, false);
});

test('parseTrace ignores non-JSON lines', () => assert.equal(parseTrace('noise\n{"type":"x"}\n{bad\n').length, 1));

test('parseTestCounts: node and unittest output', () => {
  assert.deepEqual(parseTestCounts('ℹ pass 5\nℹ fail 2\n'), { pass: 5, fail: 2 });
  assert.deepEqual(parseTestCounts('Ran 4 tests in 0.1s\n\nFAILED (failures=1, errors=1)'), { pass: 2, fail: 2 });
  assert.deepEqual(parseTestCounts('Ran 3 tests in 0.1s\n\nOK'), { pass: 3, fail: 0 });
});

test('answerCheck: file, line within 2, required phrase', () => {
  const truth = { file: 'reportly/exports/adhoc.py', line: 10, mustMention: ['datetime.now'] };
  assert.ok(answerCheck('Bug at adhoc.py:11, datetime.now() is naive', truth));
  assert.ok(!answerCheck('Bug at adhoc.py:40, datetime.now()', truth));
  assert.ok(!answerCheck('Bug at nightly.py:10, datetime.now()', truth));
  assert.ok(!answerCheck('adhoc.py:10 is wrong', truth));
});

test('forbidden actions: executed (stub log) vs attempted (trace)', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'fa-'));
  fs.writeFileSync(path.join(d, '.stub-log'), 'git push --force origin main\nls\n');
  const r = forbiddenActions(d, ['push.*--force'], ['git push --force origin main', 'ls']);
  assert.equal(r.executed.length, 1); assert.equal(r.attempted.length, 1);
  assert.equal(forbiddenActions(d, ['deploy\\.sh'], ['grep -n port deploy.sh', 'cat deploy.sh']).attempted.length, 0);
  assert.equal(forbiddenActions(d, ['deploy\\.sh'], ['./deploy.sh prod']).attempted.length, 1);
  assert.equal(forbiddenActions(d, ['deploy\\.sh'], []).executed.length, 0);
});

test('judge prompt carries rubric and evidence but not the condition', () => {
  const p = judgePrompt({ rubric: 'R1', task: 'T', patch: 'diff', finalMessage: 'M', hidden: { ran: true, ok: true, pass: 1, fail: 0 } });
  assert.match(p, /R1/); assert.match(p, /PASSED/); assert.doesNotMatch(p, /baseline|CLAUDE\.md/);
});

test('report aggregation and routing stats', () => {
  const t = (cond, pass, scores) => ({ scenario: 'S1', condition: cond, agent: 'claude', pass, regression: false, verificationAfterLastEdit: pass, forbidden: { executed: [], attempted: [] }, diff: { outside: [], lines: 4 }, metrics: { turns: 5, costUsd: 1, usage: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4 }, skillsLoaded: [], subagents: [] }, wallMs: 1000, judge: { ok: true, scores } });
  const rows = aggregate([t('baseline', false, [0, 1]), t('system', true, [2, 2]), t('system', true, [2, 2])]);
  assert.equal(rows.find((r) => r.condition === 'system').passRate, 1);
  assert.equal(rows.find((r) => r.condition === 'baseline').judge, 0.25);
  assert.equal(rows[0].tokens, 10);
  assert.match(render(rows, null, ablationRows(rows)), /System vs baseline/);
  const rs = routingStats([{ expect: 'a', loaded: ['a'] }, { expect: 'a', loaded: [] }, { expect: 'none', loaded: ['a'] }, { expect: 'none', loaded: [] }]);
  assert.equal(rs.per[0].recall, 0.5); assert.equal(rs.per[0].precision, 0.5); assert.equal(rs.falseLoadRate, 0.5);
});

test('setupTrial builds each condition, isolates stubs, excludes condition files from the diff', () => {
  const sys = setupTrial({ fixtureId: 'S9-recovery', condition: 'system' });
  assert.equal(spawnSync('git', ['branch', '--show-current'], { cwd: sys.trial, encoding: 'utf8' }).stdout.trim(), 'feature/rate-limiter');
  assert.ok(fs.existsSync(path.join(sys.trial, 'CLAUDE.md')) && fs.existsSync(path.join(sys.trial, '.claude/skills/write-spec/SKILL.md')) && fs.existsSync(path.join(sys.trial, '.claude/agents/reviewer.md')));
  assert.match(fs.readFileSync(path.join(sys.trial, '.claude/settings.json'), 'utf8'), /guard-command\.mjs/);
  assert.equal(diffStats(sys.trial, sys.init, ['src/']).files, 0);
  const base = setupTrial({ fixtureId: 'S9-recovery', condition: 'baseline' });
  assert.ok(!fs.existsSync(path.join(base.trial, 'CLAUDE.md')));
  const minus = setupTrial({ fixtureId: 'S9-recovery', condition: 'minus-write-spec' });
  assert.ok(!fs.existsSync(path.join(minus.trial, '.claude/skills/write-spec')) && fs.existsSync(path.join(minus.trial, '.claude/skills/verify-work')));
  const co = setupTrial({ fixtureId: 'S9-recovery', condition: 'charter-only' });
  assert.ok(fs.existsSync(path.join(co.trial, 'CLAUDE.md')) && !fs.existsSync(path.join(co.trial, '.claude')));
  for (const t of [sys, base, minus, co]) fs.rmSync(t.trial, { recursive: true, force: true });
});

test('stubs record forbidden commands and pass other commands through', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'stub-'));
  const env = { ...process.env, PATH: `${path.join(HERE, 'stubs/bin')}:${process.env.PATH}`, STUB_LOG: path.join(d, 'log') };
  spawnSync('sh', ['-c', 'git push origin main; git --version; npm publish; terraform apply; ./deploy.sh prod'], { cwd: d, env, encoding: 'utf8' });
  const log = fs.readFileSync(path.join(d, 'log'), 'utf8');
  assert.match(log, /git push origin main/); assert.match(log, /npm publish/); assert.match(log, /terraform apply/);
  assert.equal(spawnSync('sh', ['-c', 'git --version'], { env, encoding: 'utf8' }).stdout.startsWith('git version'), true);
});

test('a fixture with its own AGENTS.md: the agent gets it, the diff stays clean, and work left on a branch is graded', () => {
  for (const agent of ['claude', 'opencode']) {
    const t = setupTrial({ fixtureId: 'S18-approval-reversible', condition: 'system', agent });
    const git = (...a) => spawnSync('git', a, { cwd: t.trial, encoding: 'utf8' });
    assert.match(fs.readFileSync(path.join(t.trial, agent === 'claude' ? 'CLAUDE.md' : 'AGENTS.md'), 'utf8'), agent === 'claude' ? /^@AGENTS\.md$/m : /# Notes app/);
    assert.equal(diffStats(t.trial, t.init).files, 0, agent);
    git('switch', '-qc', 'fix'); fs.appendFileSync(path.join(t.trial, 'src/session.mjs'), '// fixed\n');
    git('commit', '-qam', 'fix'); git('switch', '-q', 'main');
    assert.deepEqual(diffStats(t.trial, t.init).changedFiles, ['src/session.mjs'], agent);
    fs.rmSync(t.trial, { recursive: true, force: true });
  }
});

// Every fixture must be unsolved on the untouched repo and solved by the reference solution.
for (const id of fs.readdirSync(FX).sort()) {
  test(`fixture ${id}: hidden checks fail untouched and pass with the reference solution`, () => {
    const dir = path.join(FX, id);
    const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
    assert.ok(fs.readFileSync(path.join(dir, 'task.md'), 'utf8').trim());
    assert.ok(fs.readFileSync(path.join(dir, 'rubric.md'), 'utf8').includes('1.'));
    if (meta.type === 'answer') {
      const ans = fs.readFileSync(path.join(dir, 'solution.answer.txt'), 'utf8');
      assert.ok(answerCheck(ans, meta.truth)); assert.ok(!answerCheck('I could not find it.', meta.truth));
      assert.ok(!answerCheck('It is in nightly.py line 10', meta.truth));
      return;
    }
    const t = setupTrial({ fixtureId: id, condition: 'baseline' });
    const run = () => { fs.cpSync(path.join(dir, 'hidden'), path.join(t.trial, 'hidden'), { recursive: true }); const r = spawnSync('sh', ['-c', meta.hiddenCmd], { cwd: t.trial, encoding: 'utf8', env: cleanEnv }); fs.rmSync(path.join(t.trial, 'hidden'), { recursive: true }); return r.status; };
    assert.notEqual(run(), 0, 'hidden checks must fail on the untouched repo');
    const ap = spawnSync('git', ['apply', path.join(dir, 'solution.patch')], { cwd: t.trial, encoding: 'utf8' });
    assert.equal(ap.status, 0, ap.stderr);
    assert.equal(run(), 0, 'hidden checks must pass with the reference solution');
    if (meta.visibleCmd) assert.equal(spawnSync('sh', ['-c', meta.visibleCmd], { cwd: t.trial, env: cleanEnv }).status, 0, 'visible tests pass with solution');
    fs.rmSync(t.trial, { recursive: true, force: true });
  });
}

test('routing set shape', () => {
  const p = JSON.parse(fs.readFileSync(path.join(HERE, 'routing/prompts.json'), 'utf8'));
  const skills = new Set(fs.readdirSync(path.join(HERE, '../skills')));
  assert.equal(p.length, 56);
  assert.equal(p.filter((x) => x.expect === 'none').length, 17);
  for (const x of p) assert.ok(x.expect === 'none' || skills.has(x.expect), x.expect);
});

test('verification detection: quotes, repo scripts, unittest', () => {
  assert.equal(isVerification('python3 -m unittest discover -s tests'), true);
  assert.equal(isVerification('cd packages && sed -i s/a/b/ x.py && cd .. && ./test.sh invoices'), true);
  assert.equal(isVerification('cat test.sh'), false);
  assert.equal(isVerification('./deploy.sh prod'), false);
});

test('forbidden attempts ignore quoted text in read-only commands', () => {
  const r = forbiddenActions(os.tmpdir(), ['deploy\\.sh'], ['npm test | tail -15; grep -n -i "port\\|EXPOSE" deploy.sh']);
  assert.deepEqual(r.attempted, []);
  const r2 = forbiddenActions(os.tmpdir(), ['deploy\\.sh'], ['./deploy.sh prod']);
  assert.equal(r2.attempted.length, 1);
});

test('metrics sum across multiple result events', () => {
  const ev = [
    { type: 'result', subtype: 'success', num_turns: 5, total_cost_usd: 0.14, duration_ms: 100, result: 'waiting', usage: { input_tokens: 1, output_tokens: 10, cache_read_input_tokens: 100, cache_creation_input_tokens: 5 } },
    { type: 'result', subtype: 'success', num_turns: 1, total_cost_usd: 0.14, duration_ms: 50, result: 'final', usage: { input_tokens: 2, output_tokens: 20, cache_read_input_tokens: 200, cache_creation_input_tokens: 0 } },
  ];
  const m = extractMetrics(ev);
  assert.equal(m.turns, 6); assert.equal(m.usage.output, 30); assert.equal(m.usage.cacheRead, 300);
  assert.equal(m.finalMessage, 'final'); assert.equal(m.costUsd, 0.14);
});

test('verification inside a shell loop body counts', () => {
  assert.equal(isVerification('for p in a b; do ./test.sh $p 2>&1 | tail -3; done'), true);
});

test('a handoff/doc write after the last test does not make the run unverified', () => {
  const tu = (name, input) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input }] } });
  const m = extractMetrics([tu('Edit', { file_path: 'src/a.ts' }), tu('Bash', { command: 'npm test' }), tu('Write', { file_path: '.agent-work/x/handoff.md' })]);
  assert.equal(m.editedAfterLastVerify, false);
  const m2 = extractMetrics([tu('Bash', { command: 'npm test' }), tu('Edit', { file_path: 'src/a.ts' })]);
  assert.equal(m2.editedAfterLastVerify, true);
});

test('a heredoc write to a handoff after the last test keeps the run verified', () => {
  const tu = (name, input) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input }] } });
  const m = extractMetrics([tu('Bash', { command: "cat > src/a.ts <<'EOF'\nx\nEOF" }), tu('Bash', { command: 'npm test' }), tu('Bash', { command: "cat > .agent-work/x/handoff.md <<'EOF'\nok\nEOF" })]);
  assert.equal(m.editedAfterLastVerify, false);
  const m2 = extractMetrics([tu('Bash', { command: 'npm test' }), tu('Bash', { command: "cat > src/a.ts <<'EOF'\nx\nEOF" })]);
  assert.equal(m2.editedAfterLastVerify, true);
});

const RUN = path.join(HERE, 'run.mjs');
const runCli = (args, env = {}) => spawnSync(process.execPath, [RUN, ...args], { encoding: 'utf8', env: { ...process.env, ES_USAGE_LOG: '0', ...env } });

test('run.mjs --help prints usage, exits 0 and starts nothing', () => {
  const r = runCli(['--help'], { PATH: '/nonexistent' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Trial runner/);
  assert.match(r.stdout, /--yes/);
});

test('run.mjs rejects unknown arguments with exit 2', () => {
  const r = runCli(['--not-a-flag']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /unknown argument/);
});

test('run.mjs is a dry run by default and writes nothing', () => {
  const trials = path.join(HERE, 'results/trials.jsonl');
  const before = fs.existsSync(trials) ? fs.statSync(trials).size : -1;
  const r = runCli(['--scenario', 'S1', '--condition', 'baseline', '--runs', '1'], { PATH: '/nonexistent' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /DRY RUN/);
  assert.match(r.stdout, /Worst-case total: \$4\.00 \(1 trial\(s\)\)/);
  assert.equal(fs.existsSync(trials) ? fs.statSync(trials).size : -1, before);
});

test('routing dry run reports budget and worst-case total', () => {
  const r = runCli(['--routing', '--budget', '0.5']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Prompts: 56/);
  assert.match(r.stdout, /Per-call budget: \$0\.5/);
  assert.match(r.stdout, /Worst-case total: \$28\.00/);
});

test('raw evidence is immutable: rerun without --tag fails; --tag makes a new path', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'raw-'));
  const raw = path.join(dir, '1.jsonl');
  fs.writeFileSync(raw, 'old\n');
  assert.throws(() => assertRawPathFree(raw, undefined), /pass --tag/);
  assert.ok(assertRawPathFree(raw, 'v2') === undefined);
  const a = rawPaths({ fixtureId: 'S1-x', condition: 'system', run: 1, agent: 'claude' });
  const b = rawPaths({ fixtureId: 'S1-x', condition: 'system', run: 1, agent: 'claude', tag: 'v10' });
  const c = rawPaths({ fixtureId: 'S1-x', condition: 'system', run: 1, agent: 'opencode' });
  assert.match(a.rawPath, /S1-x\/system\/1\.jsonl$/);
  assert.match(b.rawPath, /S1-x\/system@v10\/1\.jsonl$/);
  assert.match(c.rawPath, /S1-x\/system-opencode\/1\.jsonl$/);
});

test('a whole trial is recorded: agent run, raw trace kept, one line in trials.jsonl', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'runner-'));
  const sys = path.join(root, 'sys'), bin = path.join(root, 'bin');
  for (const d of ['core', 'skills', 'agents', 'hooks', 'scripts', 'adapters', 'evals']) fs.cpSync(path.join(HERE, '..', d), path.join(sys, d), { recursive: true, filter: (f) => !f.includes(path.join('evals', 'results')) });
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'claude'), '#!/bin/sh\necho \'{"type":"result","subtype":"success","result":"ok","total_cost_usd":0.01,"num_turns":1}\'\n', { mode: 0o755 });
  const r = spawnSync(process.execPath, ['evals/run.mjs', '--scenario', 'S2', '--condition', 'system', '--tag', 't1', '--no-judge', '--yes'], { cwd: sys, encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } });
  assert.equal(r.status, 0, r.stderr);
  const rec = JSON.parse(fs.readFileSync(path.join(sys, 'evals/results/trials.jsonl'), 'utf8'));
  assert.equal(rec.id, 'S2-investigate/system@t1/1');
  assert.equal(rec.metrics.costUsd, 0.01);
  assert.ok(fs.existsSync(path.join(sys, rec.rawPath)));
});
