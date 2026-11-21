import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { matchHints, hintLine } from '../skill-hint.mjs';

const HOOK = fileURLToPath(new URL('../skill-hint.mjs', import.meta.url));
const prompts = JSON.parse(fs.readFileSync(new URL('../../evals/routing/prompts.json', import.meta.url), 'utf8'));
const run = (input) => spawnSync('node', [HOOK], { input, encoding: 'utf8', env: { ...process.env, ES_USAGE_LOG: '0' } });

test('routing prompts: recall of the expected skill and false hints', () => {
  const skill = prompts.filter((p) => p.expect && p.expect !== 'none');
  const none = prompts.filter((p) => !p.expect || p.expect === 'none');
  let hit = 0;
  const table = {};
  for (const p of skill) { const m = matchHints(p.prompt); if (m.includes(p.expect)) hit++; for (const s of m) (table[s] ??= { right: 0, wrong: 0 })[s === p.expect ? 'right' : 'wrong']++; }
  const falseHints = none.filter((p) => matchHints(p.prompt).length);
  console.log(`recall ${hit}/${skill.length}; hints on "none" prompts ${falseHints.length}/${none.length}`);
  console.table(table);
  assert.ok(hit / skill.length >= 0.85, `recall ${hit}/${skill.length}`);
  assert.ok(falseHints.length <= 2, `hints on none prompts: ${falseHints.map((p) => p.prompt).join(' | ')}`);
});

const meta = JSON.parse(fs.readFileSync(new URL('./fixtures/meta-prompts.json', import.meta.url), 'utf8'));
test('held-out meta prompts (about AI tooling) are hinted at most 3 times of ' + meta.length, () => {
  const hinted = meta.filter((p) => matchHints(p).length);
  console.log(`meta prompts hinted: ${hinted.length}/${meta.length}`);
  assert.ok(hinted.length <= 3, `hinted: ${hinted.join(' | ')}`);
});

test('skips long briefs and session-continuation summaries', () => {
  const long = 'Implement the retry logic with tests. ' + 'more words here '.repeat(60);
  assert.deepEqual(matchHints(long), []);
  assert.deepEqual(matchHints('This session is being continued from a previous conversation. Debug the flaky bug root cause'), []);
});

test('weak patterns alone need two matches; a strong pattern needs one', () => {
  const hints = { 'x-skill': { strong: ['\\bzebra\\b'], weak: ['\\bapple\\b', '\\bpear\\b'] } };
  assert.deepEqual(matchHints('please use an apple here today', hints), []);
  assert.deepEqual(matchHints('please use an apple and pear today', hints), ['x-skill']);
  assert.deepEqual(matchHints('please spot the zebra today', hints), ['x-skill']);
});

test('no output when nothing matches', () => {
  assert.deepEqual(matchHints('What is the capital of France exactly'), []);
  assert.equal(run(JSON.stringify({ prompt: 'What is the capital of France exactly' })).stdout, '');
});

test('at most two skills, one line', () => {
  const m = matchHints('Implement the login password reset with a prompt to the LLM, review the PR, and migrate the schema');
  assert.ok(m.length <= 2 && m.length > 0);
  const out = run(JSON.stringify({ prompt: 'Implement the login password reset with a prompt to the LLM, review the PR, and migrate the schema' })).stdout;
  assert.equal(out.trim().split('\n').length, 1);
  assert.match(out, /^Relevant skills: `[a-z-]+`(, `[a-z-]+`)?\. Load them before starting unless the task is Light\.\n$/);
});

test('fail open on bad input', () => {
  for (const input of ['not json', '', '{}', '{"prompt":42}', 'null']) {
    const r = run(input);
    assert.equal(r.status, 0); assert.equal(r.stdout, '');
  }
});

test('skips slash commands and prompts under 4 words', () => {
  assert.deepEqual(matchHints('/review the diff on my branch now'), []);
  assert.deepEqual(matchHints('fix the bug'), []);
});

test('hintLine formats names in backticks', () => {
  assert.equal(hintLine(['a-b', 'c-d']), 'Relevant skills: `a-b`, `c-d`. Load them before starting unless the task is Light.');
  assert.equal(hintLine([]), '');
});

test('in-process matching stays under 50 ms', () => {
  matchHints('warm up the regexes please now');
  const t = process.hrtime.bigint();
  for (const p of prompts) matchHints(p.prompt);
  const per = Number(process.hrtime.bigint() - t) / 1e6 / prompts.length;
  assert.ok(per < 50, `${per} ms per prompt`);
});
