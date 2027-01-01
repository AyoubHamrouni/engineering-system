import './tmp-clean.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const LINT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'lint.mjs');
const GOOD = 'Prevents:\n- a failure\n\n## When\nx\n## Process\nx\n## Done when\nx\n## Next\nx\n';
const words = (n) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ');

function fixture(files, env = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'lint-'));
  const root = path.join(base, 'sys');
  const all = {
    'skills/alpha-skill/SKILL.md': '---\nname: alpha-skill\ndescription: Use when testing.\n---\n# Alpha\n' + GOOD,
    'agents/helper.md': '---\nname: helper\ndescription: d\ntools: Read\n---\nbody\n',
    ...files,
  };
  for (const [f, c] of Object.entries(all)) {
    if (c === null) continue;
    fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true });
    fs.writeFileSync(path.join(root, f), c);
  }
  return { root, base, env };
}
function run(fx, extra = []) {
  const r = spawnSync(process.execPath, [LINT, '--root', fx.root, ...extra], { encoding: 'utf8', env: { ...process.env, ...fx.env } });
  return { code: r.status, out: r.stdout };
}
const skill = (name, fm = '', body = GOOD, desc = 'Use when testing.') =>
  ({ [`skills/${name}/SKILL.md`]: `---\nname: ${name}\ndescription: ${desc}\n${fm}---\n${body}` });

test('baseline fixture passes', () => {
  const r = run(fixture({}));
  assert.equal(r.code, 0, r.out);
});

test('1 frontmatter: name mismatch / bad key / long description', () => {
  let r = run(fixture({ 'skills/alpha-skill/SKILL.md': '---\nname: other\ndescription: x\n---\nb\n' }));
  assert.equal(r.code, 1); assert.match(r.out, /must equal directory/);
  r = run(fixture(skill('alpha-skill', 'bogus: 1\n')));
  assert.equal(r.code, 1); assert.match(r.out, /unknown key "bogus"/);
  r = run(fixture(skill('alpha-skill', '', GOOD, 'x'.repeat(1025))));
  assert.equal(r.code, 1);
  r = run(fixture(skill('alpha-skill', '', GOOD, 'x'.repeat(301))));
  assert.equal(r.code, 0); assert.match(r.out, /WARN frontmatter/);
  r = run(fixture(skill('alpha-skill', '', GOOD, 'x'.repeat(300))));
  assert.doesNotMatch(r.out, /WARN frontmatter/);
  r = run(fixture(skill('alpha-skill', 'license: MIT\nmetadata: x\n')));
  assert.equal(r.code, 0, r.out);
});

test('2 agent frontmatter', () => {
  let r = run(fixture({ 'agents/helper.md': '---\nname: helper\ndescription: d\n---\nb\n' }));
  assert.equal(r.code, 1); assert.match(r.out, /missing "tools"/);
  r = run(fixture({}));
  assert.equal(r.code, 0);
});

test('3 size budgets', () => {
  const lines = (n) => Array.from({ length: n }, (_, i) => `l${i}`).join('\n') + '\n';
  let r = run(fixture(skill('alpha-skill', '', GOOD + lines(201))));
  assert.equal(r.code, 1);
  r = run(fixture(skill('alpha-skill', '', GOOD + lines(151))));
  assert.equal(r.code, 0); assert.match(r.out, /WARN size/);
  r = run(fixture({ 'skills/alpha-skill/extra.md': lines(251) }));
  assert.equal(r.code, 0); assert.match(r.out, /WARN size.*251 lines/);
  r = run(fixture({ 'core/AGENTS.md': 'a'.repeat(11204) }));
  assert.equal(r.code, 1); assert.match(r.out, /ERROR size.*2800/);
  r = run(fixture({ 'core/AGENTS.md': 'a'.repeat(9700) + ' `alpha-skill`' }));
  assert.equal(r.code, 0); assert.match(r.out, /WARN size/);
  r = run(fixture({ 'core/AGENTS.md': 'a'.repeat(9000) + ' `alpha-skill`' }));
  assert.doesNotMatch(r.out, /WARN size/);
  const many = {};
  for (let i = 0; i < 16; i++) Object.assign(many, skill(`s-${i}`, '', GOOD, 'x'.repeat(290)));
  r = run(fixture(many));
  assert.match(r.out, /total description/);
  // owner-invoked skills do not count toward the total
  const owner = {};
  for (let i = 0; i < 16; i++) Object.assign(owner, skill(`s-${i}`, 'disable-model-invocation: true\n', GOOD, 'x'.repeat(290)));
  r = run(fixture(owner));
  assert.doesNotMatch(r.out, /total description/);
});

test('the rules page never routes to a skill only the owner can start', () => {
  const owner = skill('beta-move', 'disable-model-invocation: true\n');
  let r = run(fixture({ ...owner, 'core/AGENTS.md': 'Use `alpha-skill`. Doubts → `beta-move`.\n' }));
  assert.equal(r.code, 1); assert.match(r.out, /phase-map.*beta-move.*only be started by the owner/);
  r = run(fixture({ ...owner, 'core/AGENTS.md': 'Use `alpha-skill`. Doubts → `beta-move`. Ask the owner to type: `beta-move`.\n' }));
  assert.equal(r.code, 1, 'one exempt route does not excuse another on the same line');
  r = run(fixture({ ...owner, 'core/AGENTS.md': 'Use `alpha-skill`.\nAsk the owner to type: `beta-move`.\n' }));
  assert.equal(r.code, 0, r.out);
});

test('new specs never use the retired planned status', () => {
  const text = fs.readFileSync(path.join(path.dirname(LINT), '../skills/write-spec/SKILL.md'), 'utf8');
  assert.doesNotMatch(text, /\bplanned\b/);
});

test('4 links', () => {
  let r = run(fixture(skill('alpha-skill', '', GOOD + 'See `../other/x.md`.\n')));
  assert.equal(r.code, 1); assert.match(r.out, /outside/);
  r = run(fixture(skill('alpha-skill', '', GOOD + 'See `missing.md`.\n')));
  assert.equal(r.code, 1);
  r = run(fixture({ ...skill('alpha-skill', '', GOOD + 'See `ref.md` and [x](ref.md) and `.agent-work/a.md`, `docs/x.md`, `CLAUDE.md`.\n'), 'skills/alpha-skill/ref.md': 'hi\n' }));
  assert.equal(r.code, 0, r.out);
});

test('5 skill references', () => {
  let r = run(fixture(skill('alpha-skill', '', GOOD + 'Use `alpha-skillz` next.\n')));
  assert.equal(r.code, 0); assert.match(r.out, /WARN skill-ref/);
  r = run(fixture(skill('alpha-skill', '', GOOD + 'Use `alpha-skill` and `helper` and `some-flag`.\n')));
  assert.doesNotMatch(r.out, /skill-ref/);
});

test('6 duplication', () => {
  const line = 'this exact line has well more than ten words in it for sure yes\n';
  let r = run(fixture({ ...skill('alpha-skill', '', GOOD + line), 'agents/helper.md': '---\nname: helper\ndescription: d\ntools: Read\n---\n- ' + line }));
  assert.equal(r.code, 0); assert.match(r.out, /WARN duplication/);
  r = run(fixture(skill('alpha-skill', '', GOOD + line + 'short line\n')));
  assert.doesNotMatch(r.out, /duplication/);
});

test('8 adapter staleness', () => {
  let r = run(fixture({ 'scripts/build-adapters.mjs': 'process.exit(process.argv.includes("--check") ? 1 : 0)\n' }));
  assert.equal(r.code, 1); assert.match(r.out, /adapters/);
  r = run(fixture({ 'scripts/build-adapters.mjs': 'process.exit(0)\n' }));
  assert.equal(r.code, 0, r.out);
});

test('10 installed collisions', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  fs.mkdirSync(path.join(home, '.claude/skills/alpha-skill'), { recursive: true });
  let r = run(fixture({}, { HOME: home }), ['--installed']);
  assert.equal(r.code, 0); assert.match(r.out, /WARN installed/);
  r = run(fixture({}, { HOME: fs.mkdtempSync(path.join(os.tmpdir(), 'home-')) }), ['--installed']);
  assert.doesNotMatch(r.out, /WARN installed/);
});

test('11 prevents check', () => {
  let r = run(fixture(skill('alpha-skill', '', '## When\nx\n')));
  assert.equal(r.code, 1); assert.match(r.out, /ERROR prevents/);
  r = run(fixture(skill('alpha-skill', '', 'Prevents:\n\n## When\nx\n')));
  assert.equal(r.code, 1); assert.match(r.out, /ERROR prevents/);
  r = run(fixture(skill('alpha-skill', '', 'Prevents:\n\n- one\n- two\n')));
  assert.equal(r.code, 0, r.out);
});

test('12 template sections', () => {
  let r = run(fixture(skill('alpha-skill', '', 'Prevents:\n- x\n\n## When\nx\n')));
  assert.equal(r.code, 0); assert.match(r.out, /WARN template.*## Process/); assert.match(r.out, /WARN template.*## Next/);
  r = run(fixture({}));
  assert.doesNotMatch(r.out, /WARN template/);
});

test('13 phase map completeness', () => {
  let r = run(fixture({ 'core/AGENTS.md': 'Map: `beta-skill`\n' }));
  assert.equal(r.code, 1); assert.match(r.out, /ERROR phase-map.*alpha-skill/);
  r = run(fixture({ 'core/AGENTS.md': 'Map: `alpha-skill` and `write-spec`\n' }));
  assert.equal(r.code, 0, r.out); assert.match(r.out, /WARN phase-map.*write-spec/);
  r = run(fixture({ 'core/AGENTS.md': 'Map: `alpha-skill`\n' }));
  assert.doesNotMatch(r.out, /phase-map/);
});

test('14 no-wait language', () => {
  let r = run(fixture(skill('alpha-skill', '', GOOD + 'Then wait for the owner to reply.\n')));
  assert.equal(r.code, 1); assert.match(r.out, /ERROR no-wait/);
  r = run(fixture(skill('alpha-skill', '', GOOD + 'STOP AND ASK about it.\n')));
  assert.equal(r.code, 1);
  r = run(fixture(skill('alpha-skill', '', GOOD + 'Do not proceed until done.\n')));
  assert.equal(r.code, 1);
  r = run(fixture(skill('alpha-skill', '', GOOD + 'Confirm with the user per the ask-first list.\n')));
  assert.equal(r.code, 1); assert.match(r.out, /ERROR no-wait/);
  r = run(fixture(skill('alpha-skill', '', GOOD + 'Wait for the owner; the ask-first list applies.\n')));
  assert.equal(r.code, 1); assert.match(r.out, /ERROR no-wait/);
  r = run(fixture(skill('deliver-change', '', GOOD + '- Default: run every play through, stopping only where the ask-first list says. `step`: after each play give a two-line status and wait for the owner to say continue.\n')));
  assert.equal(r.code, 0, r.out);
  r = run(fixture(skill('alpha-skill', '', GOOD + 'Wait for approval; see the rules page.\n')));
  assert.equal(r.code, 1); assert.match(r.out, /ERROR no-wait/);
  r = run(fixture(skill('alpha-skill', '', GOOD + 'Light specs never wait for approval.\n')));
  assert.equal(r.code, 0, r.out);
});


test('14 personal data: home paths and emails are errors', () => {
  const bad = run(fixture({ 'README.md': 'see /home/' + 'jdoe/projects/x and mail jdoe@' + 'gmail.com\n' }));
  assert.equal(bad.code, 1);
  assert.match(bad.out, /personal-data/);
  const ok = run(fixture({ 'README.md': 'see ~/projects, /home/user/x and a@example.com, b@users.noreply.github.com\n' }));
  assert.doesNotMatch(ok.out, /personal-data/);
});

test('frontmatter: a value strict YAML parsers reject or cut short is an error, and quoting it fixes it', () => {
  // Pi drops a skill whose unquoted description holds ": ".
  const bad = ['Build things: a, b.', 'Ends with a colon:', 'Use it #often.', '`code` first.', '[x] first.', '"a" then b.', '"a" and "b"', '- item', '"a\\d"', '[a: b]', '["]', 'One line\n  and a second.', 'Two parts.\n  Use when: x.'];
  for (const v of bad) {
    const r = run(fixture(skill('alpha-skill', '', GOOD, v)));
    assert.equal(r.code, 1, v);
    assert.match(r.out, /ERROR frontmatter.*quote/, v);
  }
  const glued = run(fixture({ 'skills/alpha-skill/SKILL.md': '---\nname: alpha-skill\ndescription:No space.\n---\n' + GOOD }));
  assert.equal(glued.code, 1); assert.match(glued.out, /space after the colon/);
  assert.equal(run(fixture(skill('alpha-skill', 'allowed-tools: [Read, Bash]\nmetadata:\n  owner: x\n'))).code, 0);
  for (const v of ['"Build things: a, b."', "'It''s: fine.'", '"Say \\"x\\": ok."', 'See http://x and a:b.', '-dash is fine', 'C# is fine']) {
    const r = run(fixture(skill('alpha-skill', '', GOOD, v)));
    assert.equal(r.code, 0, v + r.out);
  }
});
