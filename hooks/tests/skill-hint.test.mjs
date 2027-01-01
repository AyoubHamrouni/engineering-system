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

test('ordinary coding prompts do not start a repo audit or a strategy review', () => {
  for (const p of ['The carousel scrolls in the wrong direction, fix it', 'The wrong product is shown in the cart, fix it', 'Use the right product id in the cart query', 'The sync runs in the wrong direction and overwrites the remote',
    'Filter the listings so users only see the right market', 'What can I remove from this function to make it shorter?',
    'Remove the dead code in utils.js, the file is bloated', 'Search the whole repo for health check endpoints and rename them'])
    assert.deepEqual(matchHints(p).filter((s) => ['audit-repo', 'challenge-direction'].includes(s)), [], p);
});

test('plain requests for a repo audit or a direction check are still hinted', () => {
  for (const [p, s] of [['Are we heading in the right direction?', 'challenge-direction'], ['Is this the right direction for the product?', 'challenge-direction'], ['What can we safely delete?', 'audit-repo']])
    assert.ok(matchHints(p).includes(s), p);
});

const meta = JSON.parse(fs.readFileSync(new URL('./fixtures/meta-prompts.json', import.meta.url), 'utf8'));
test('held-out meta prompts (about AI tooling) are hinted at most 3 times of ' + meta.length, () => {
  const hinted = meta.filter((p) => matchHints(p).length);
  console.log(`meta prompts hinted: ${hinted.length}/${meta.length}`);
  assert.ok(hinted.length <= 3, `hinted: ${hinted.join(' | ')}`);
});

test('deliver-change is model-invocable and hints only as a fallback', () => {
  const dc = fs.readFileSync(new URL('../../skills/deliver-change/SKILL.md', import.meta.url), 'utf8');
  assert.doesNotMatch(dc, /disable-model-invocation/);
  assert.match(dc, /Light fast path/);
  const specific = matchHints('Implement the retry logic and carry it end to end with tests');
  assert.ok(specific.includes('build-in-slices'), specific.join(','));
  assert.ok(!specific.includes('deliver-change'), specific.join(','));
  assert.deepEqual(matchHints('Carry this task end to end please'), ['deliver-change']);
  const hints = {
    'deliver-change': { strong: ['\\bfallback\\b'], weak: [] },
    'alpha-skill': { strong: ['\\balpha\\b'], weak: [] },
  };
  assert.deepEqual(matchHints('do fallback and alpha work now', hints), ['alpha-skill']);
  assert.deepEqual(matchHints('do fallback work now please', hints), ['deliver-change']);
});

test('skips session-continuation summaries; long briefs use a bounded sample', () => {
  const long = 'Implement the retry logic with tests. ' + 'more words here '.repeat(60);
  assert.deepEqual(matchHints(long), ['build-in-slices']);
  const tail = 'filler words '.repeat(170) + '\n\n## Ask\n\nCan you review my branch before I merge? Here is the diff against main.';
  const tailHints = matchHints(tail);
  assert.ok(tailHints.includes('review-change'), tailHints.join(','));
  assert.deepEqual(matchHints('This session is being continued from a previous conversation. Debug the flaky bug root cause'), []);
});

test('skips background-task notifications: the harness wrote them, not the owner', () => {
  const work = 'The review finished: fix the failing disk check, then review the PR and its auth tokens.';
  assert.ok(matchHints(work).length > 0);
  assert.deepEqual(matchHints(`<task-notification>\n<summary>${work}</summary>\n</task-notification>`), []);
});

test('v9 missed prompts are hinted and informational questions are not', () => {
  const misses = [
    ['Implement the discount-code feature from the spec, one verified step at a time, tests included.', 'build-in-slices'],
    ['The page load went from 2s to 1.2s after your change. Back that number up.', 'verify-work'],
    ['Can you review this pull request? Here is the diff against main.', 'review-change'],
    ['CI is red on the lint step and I want to merge today. Sort out the pipeline.', 'ship-release'],
  ];
  for (const [prompt, expect] of misses) assert.ok(matchHints(prompt).includes(expect), `${prompt} -> ${matchHints(prompt)}`);
  for (const prompt of ['What is a canary release?', 'Explain what this regex does: ^\\d{3}-\\d{4}$', 'What is the difference between a mutex and a semaphore?', 'How does HTTP caching work in browsers?'])
    assert.deepEqual(matchHints(prompt), [], prompt);
  assert.ok(matchHints('Roll out the new billing service as a canary to 5% of prod traffic.').includes('deploy-release'));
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
  assert.match(out, /^Relevant skills: `[a-z-]+`(, `[a-z-]+`)?\. Call the Skill tool now to load (it|them); if you judge the task Light, state why in one line\.\n$/);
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
  assert.equal(hintLine(['a-b', 'c-d']), 'Relevant skills: `a-b`, `c-d`. Call the Skill tool now to load them; if you judge the task Light, state why in one line.');
  assert.equal(hintLine(['a-b'], 'skill'), 'Relevant skills: `a-b`. Call the skill tool now to load it; if you judge the task Light, state why in one line.');
  assert.equal(hintLine([]), '');
});

test('in-process matching stays under 50 ms', () => {
  matchHints('warm up the regexes please now');
  const t = process.hrtime.bigint();
  for (const p of prompts) matchHints(p.prompt);
  const per = Number(process.hrtime.bigint() - t) / 1e6 / prompts.length;
  assert.ok(per < 50, `${per} ms per prompt`);
});
