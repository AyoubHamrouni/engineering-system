import './tmp-clean.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { report, claudeCounts, isTestSession, fieldMeasures, guardKind, codexCounts, opencodeCounts, hintCounts } from './usage-report.mjs';

const w = (h, rel, text) => { const p = path.join(h, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
const fakeHome = () => {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'usage-'));
  const skill = (n) => JSON.stringify({ message: { content: [{ type: 'tool_use', name: 'Skill', input: { skill: n } }] } });
  w(h, '.claude/projects/p/a.jsonl', [skill('review-change'), skill('review-change'), skill('write-spec'), 'garbage{', skill('bad name!')].join('\n'));
  w(h, '.codex/sessions/2026/s.jsonl', [
    JSON.stringify({ type: 'session_meta', payload: { text: 'see skills/not-counted/SKILL.md' } }),
    JSON.stringify({ type: 'function_call', arguments: 'cat /x/skills/verify-work/SKILL.md' }),
  ].join('\n'));
  w(h, '.claude/skills/never-used/SKILL.md', '---\nname: never-used\n---\n');
  return h;
};

test('counts skill calls per agent, ignoring bad names and non-call lines', () => {
  const h = fakeHome();
  assert.deepEqual([...claudeCounts(h, 0)].sort(), [['review-change', 2], ['write-spec', 1]]);
  assert.deepEqual([...codexCounts(h, 0)], [['verify-work', 1]]);
});

test('report lists names and counts only and flags installed-but-unused skills', () => {
  const h = fakeHome();
  const t = report(h, 30);
  assert.match(t, /review-change: 2/);
  assert.match(t, /never-used/);
  assert.doesNotMatch(t, /garbage|cat \/x/);
});

test('skill-hint logs names and a timestamp, never the prompt; ES_USAGE_LOG=0 turns it off', () => {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'usage-'));
  const prompt = 'Rename the customer_id column to account_id everywhere in the database SECRETWORD';
  const run = (env) => spawnSync('node', [path.join(import.meta.dirname, '../hooks/skill-hint.mjs')], { input: JSON.stringify({ prompt }), env: { ...process.env, HOME: h, ...env }, encoding: 'utf8' });
  assert.equal(run({ ES_USAGE_LOG: '0' }).status, 0);
  assert.ok(!fs.existsSync(path.join(h, '.engineering-system/usage/hints.log')));
  assert.equal(run({}).status, 0);
  const log = fs.readFileSync(path.join(h, '.engineering-system/usage/hints.log'), 'utf8');
  assert.match(log, /migrate-and-refactor/);
  assert.doesNotMatch(log, /SECRETWORD|customer_id/);
  assert.equal(hintCounts(h, 0).get('migrate-and-refactor'), 1);
});

test('opencodeCounts returns empty map on non-finite timestamp', () => {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'usage-oc-'));
  assert.deepEqual([...opencodeCounts(h, NaN)], []);
  assert.deepEqual([...opencodeCounts(h, Infinity)], []);
});

test('a transcript entry copied into a resumed session counts once', () => {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'usage-copy-'));
  const call = JSON.stringify({ uuid: 'u1', message: { content: [{ type: 'tool_use', name: 'Skill', input: { skill: 'write-spec' } }] } });
  w(h, '.claude/projects/p/a.jsonl', call);
  w(h, '.claude/projects/p/b.jsonl', call);
  const renamed = (uuid) => JSON.stringify({ uuid, message: { content: [{ type: 'tool_use', id: 'call1', name: 'Skill', input: { skill: 'verify-work' } }] } });
  w(h, '.claude/projects/p/d.jsonl', [renamed('u2'), renamed('u3')].join('\n'));
  // Claude Code also stores the raw request, with no uuid and no folder.
  w(h, '.claude/projects/p/c.jsonl', JSON.stringify({ ...JSON.parse(call), uuid: undefined, type: 'api-request-blob' }));
  assert.deepEqual([...claudeCounts(h, 0)], [['write-spec', 1], ['verify-work', 1]]);
});

test('skill calls from test sessions are left out and reported apart', () => {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'usage-tests-'));
  const call = (cwd) => JSON.stringify({ cwd, message: { content: [{ type: 'tool_use', name: 'Skill', input: { skill: 'write-spec' } }] } });
  w(h, '.claude/projects/real/a.jsonl', call('/home/me/app'));
  w(h, '.claude/projects/test/a.jsonl', call('/tmp/eval-S1'));
  assert.deepEqual([...claudeCounts(h, 0)], [['write-spec', 1]]);
  assert.match(report(h, 30), /- write-spec: 1\n\nLeft out: 1 calls from test sessions/);
  for (const [cwd, want] of [['/tmp', true], ['/home/me/app/.agent-work/p3/run1', true], ['/home/me/app/.agent-work/wt-fix/src', false], ['/home/me/tmp/app', false], ['/tmpfiles/app', false], [undefined, false]]) assert.equal(isTestSession(cwd), want, String(cwd));
});

const DAY = 86400000;
const ago = (d) => new Date(Date.now() - d * DAY).toISOString();
// A home with one repo clone, one transcript plus its copy in a resumed session, and recorded GitHub answers.
function fieldHome() {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'usage-field-'));
  const repo = path.join(h, 'work/app');
  const other = path.join(h, 'work/other');
  for (const [d, name] of [[repo, 'app'], [other, 'other']]) {
    fs.mkdirSync(d, { recursive: true });
    spawnSync('git', ['init', '-q', d]);
    spawnSync('git', ['-C', d, 'remote', 'add', 'origin', `git${'@'}github.com:me/${name}.git`]);
  }
  let n = 0;
  const entry = (o) => JSON.stringify({ uuid: `u${n++}`, timestamp: ago(3), cwd: repo, isSidechain: false, ...o });
  const user = (content, o = {}) => entry({ type: 'user', origin: { kind: 'human' }, message: { content }, ...o });
  const guard = (reason, o = {}) => entry({ type: 'attachment', attachment: { type: 'hook_success', hookEvent: 'PreToolUse', command: 'node /x/hooks/guard-command.mjs', stdout: JSON.stringify({ hookSpecificOutput: { permissionDecision: 'ask', permissionDecisionReason: reason } }) }, ...o });
  const lines = [
    user('add SECRETWORD to the page'),
    user([{ type: 'text', text: 'yes' }]),
    user('an older record', { origin: undefined, cwd: path.join(repo, '.agent-work/wt-removed') }), // a worktree that is gone
    entry({ type: 'attachment', attachment: { type: 'queued_command', origin: { kind: 'human' }, prompt: 'typed while it worked' } }),
    // None of these is an owner prompt in this repo during the window.
    user([{ type: 'tool_result', content: 'x' }], { origin: undefined }),
    user('<task-notification>done</task-notification>', { origin: { kind: 'task-notification' } }),
    user('<command-name>/clear</command-name>', { origin: undefined }),
    user('This session is being continued from a previous conversation', { origin: undefined }),
    user('a brief for a helper', { isSidechain: true, origin: undefined }),
    user('a hint', { isMeta: true, origin: undefined }),
    user('another repo', { cwd: other }),
    user('long ago', { timestamp: ago(90) }),
    entry({ type: 'attachment', attachment: { type: 'queued_command', origin: { kind: 'task-notification' }, prompt: 'x' } }),
    guard('gh pr merge (ask-first per engineering rules)'),
    // Claude Code often records only a label for the hook, so the guard is known by its wording.
    guard('push to default branch main (ask-first per engineering rules)').replace('node /x/hooks/guard-command.mjs', 'command hook 1'),
    guard('another tool asks about a merge').replace('guard-command', 'someone-else'),
    guard('rm -rf outside the working directory (/srv/SECRETPATH) (ask-first per engineering rules)', { isSidechain: true }),
    guard('gh pr merge (ask-first per engineering rules)', { cwd: other }),
    'garbage{',
  ].join('\n');
  w(h, '.claude/projects/p/a.jsonl', lines);
  w(h, '.claude/projects/p/resumed.jsonl', lines);

  const pr = (number, title, merged, files) => ({ number, title, createdAt: ago(merged + 1), mergedAt: ago(merged), headRefName: `b${number}`, files: files.map((p) => ({ path: p })) });
  const run = (b, sha, conclusion, created, attempt = 1) => ({ headBranch: b, headSha: sha, conclusion, createdAt: ago(created), attempt });
  w(h, 'prs.json', JSON.stringify([
    pr(1, 'feat: a', 28, ['a.js']), pr(2, 'fix: a again', 20, ['a.js']), pr(3, 'Revert "feat: b"', 5, ['b.js']), pr(4, 'docs: c', 2, ['c.md']),
  ]));
  w(h, 'runs.json', JSON.stringify([
    run('b1', 's0', 'cancelled', 28.9), run('b1', 's1', 'success', 28.8), run('b1', 's1', 'skipped', 28.8), run('b1', 's2', 'failure', 28.5), // first finished run is green
    run('b2', 's3', 'failure', 20.8), run('b2', 's4', 'success', 20.5),
    run('b3', 's5', 'success', 5.5, 2), // green only after a re-run
    run('b4', 's6', 'success', 40), // an earlier branch of the same name
  ]));
  w(h, 'bin/gh', `#!/bin/sh\ncase "$1" in pr) cat '${h}/prs.json';; run) cat '${h}/runs.json';; esac\n`);
  fs.chmodSync(path.join(h, 'bin/gh'), 0o755);
  return h;
}
const withPath = (p, fn) => { const old = process.env.PATH; process.env.PATH = p; try { return fn(); } finally { process.env.PATH = old; } };

test('field measures come from deduplicated transcripts and GitHub answers', () => {
  const h = fieldHome();
  const t = withPath(`${h}/bin:${process.env.PATH}`, () => fieldMeasures(h, 'me/app', 30));
  assert.match(t, /Owner prompts: 4, for 4 merged pull requests \(1\.0 each\)/);
  assert.match(t, /Guard prompts: 3 \(merge: 1, push: 1, rm -rf: 1\)/);
  assert.match(t, /First CI run green: 1 of 3/);
  assert.match(t, /Reverts: 1/);
  assert.match(t, /Followed by a fix within 14 days: 1 of 2/);
  assert.doesNotMatch(t, /SECRET|feat: a|a\.js/);
});

test('without GitHub the report names the missing measures and keeps the local ones', () => {
  const h = fieldHome();
  w(h, 'bin/gh', '#!/bin/sh\nexit 1\n');
  const t = withPath(`${h}/bin:${process.env.PATH}`, () => fieldMeasures(h, 'me/app', 30));
  assert.match(t, /Owner prompts: 4$/m);
  assert.match(t, /Guard prompts: 3/);
  assert.match(t, /Missing, because `gh` gave no answer: prompts per merged pull request, first CI run, reverts, follow-up fixes/);
});

test('guard reasons reduce to fixed names', () => {
  assert.equal(guardKind('push to default branch SECRET (ask-first per engineering rules)'), 'push');
  assert.equal(guardKind('/a/SECRET/infra/x.tf matches .agent-protected-paths (generated'), 'protected path');
  assert.equal(guardKind('merge_pull_request (merge) (ask-first per engineering rules)'), 'merge');
  assert.equal(guardKind('/srv/merge/SECRET something new'), 'other');
});

test('the command line takes several repos and refuses a bad name', () => {
  const h = fieldHome();
  const cli = (...a) => spawnSync(process.execPath, [path.join(import.meta.dirname, 'usage-report.mjs'), '--home', h, '--out', path.join(h, 'out.md'), ...a], { encoding: 'utf8', env: { ...process.env, PATH: `${h}/bin:${process.env.PATH}` } });
  const r = cli('--repo', 'me/app', '--repo', 'me/other');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Field measures: me\/app[\s\S]*Field measures: me\/other/);
  assert.match(fs.readFileSync(path.join(h, 'out.md'), 'utf8'), /Owner prompts: 1,/);
  assert.equal(cli('--repo', '--flag').status, 2);
  assert.equal(cli('--repo').status, 2);
});
