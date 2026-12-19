import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { report, claudeCounts, codexCounts, opencodeCounts, hintCounts } from './usage-report.mjs';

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
