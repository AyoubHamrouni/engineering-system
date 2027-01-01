import './tmp-clean.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PACKS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'packs.mjs');
const run = (args, cwd) => spawnSync(process.execPath, [PACKS, ...args], { encoding: 'utf8', cwd });

function env() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'packs-home-'));
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'packs-proj-'));
  fs.mkdirSync(path.join(project, '.git/info'), { recursive: true });
  const mk = (rel, body = 'x') => { const p = path.join(home, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, body); };
  for (const s of ['browse', 'qa', 'qa-only', 'scrape', 'canary']) mk(`.claude/skills/${s}/SKILL.md`, `---\nname: ${s}\ndescription: d\n---\n`);
  mk('.claude/skills/browse/auth.json', 'SECRET');
  mk('.claude/skills/benchmark/SKILL.md', '---\nname: benchmark\ndescription: d\n---\n');
  mk('.claude/skills/benchmark/tool.bin', '\0');
  return { home, project, base: ['--home', home] };
}

test('build snapshots skills, never credential files, and notes missing and non-markdown skills', () => {
  const e = env();
  const from = ['--from', path.join(e.home, '.claude/skills')];
  const dry = run(['build', 'browser-qa', ...from, ...e.base]);
  assert.match(dry.stdout, /dry run/);
  assert.ok(!fs.existsSync(path.join(e.home, '.agent-packs')), 'dry run writes nothing');
  const r = run(['build', 'browser-qa', '--apply', ...from, ...e.base]);
  assert.match(r.stdout, /5 copied, 0 missing|5 copied/);
  assert.match(r.stdout, /excluded for non-markdown content \(benchmark\)/);
  const dir = path.join(e.home, '.agent-packs/browser-qa/skills');
  assert.ok(fs.existsSync(path.join(dir, 'browse/SKILL.md')));
  assert.ok(!fs.existsSync(path.join(dir, 'browse/auth.json')), 'credential-named file is not copied');
});

test('manifest source builds pack skills from the repo, not ~/.claude/skills', () => {
  const e = env();
  // No --from: browser-qa's manifest "source" points at packs/browser-qa/src.
  const r = run(['build', 'browser-qa', '--apply', ...e.base]);
  assert.match(r.stdout, /6 copied, 0 missing/);
  const dir = path.join(e.home, '.agent-packs/browser-qa/skills');
  for (const s of ['browse', 'qa', 'qa-only', 'scrape', 'canary', 'benchmark']) {
    assert.ok(fs.existsSync(path.join(dir, s, 'SKILL.md')), `${s} built from repo source`);
  }
});

test('enable links into the project, keeps links out of commits, and is idempotent', () => {
  const e = env();
  run(['build', 'browser-qa', '--apply', '--from', path.join(e.home, '.claude/skills'), ...e.base]);
  const dry = run(['enable', 'browser-qa', '--project', e.project, ...e.base]);
  assert.match(dry.stdout, /dry run/);
  assert.ok(!fs.existsSync(path.join(e.project, '.claude')));
  const r = run(['enable', 'browser-qa', '--project', e.project, '--apply', ...e.base]);
  assert.match(r.stdout, /10 links/);
  for (const t of ['.claude/skills', '.agents/skills']) assert.ok(fs.lstatSync(path.join(e.project, t, 'browse')).isSymbolicLink());
  assert.ok(fs.existsSync(path.join(e.project, '.claude/skills/browse/SKILL.md')), 'link resolves');
  assert.match(fs.readFileSync(path.join(e.project, '.git/info/exclude'), 'utf8'), /\/\.claude\/skills\/browse/);
  const again = run(['enable', 'browser-qa', '--project', e.project, '--apply', ...e.base]);
  assert.match(again.stdout, /0 links/);
  assert.equal(fs.readFileSync(path.join(e.project, '.git/info/exclude'), 'utf8').split('/.claude/skills/browse\n').length, 2, 'exclude not duplicated');
});

test('enable leaves real folders alone; disable removes only pack links', () => {
  const e = env();
  run(['build', 'browser-qa', '--apply', '--from', path.join(e.home, '.claude/skills'), ...e.base]);
  const mine = path.join(e.project, '.claude/skills/qa');
  fs.mkdirSync(mine, { recursive: true }); fs.writeFileSync(path.join(mine, 'SKILL.md'), 'mine');
  const r = run(['enable', 'browser-qa', '--project', e.project, '--apply', ...e.base]);
  assert.match(r.stdout, /1 skipped/);
  assert.equal(fs.readFileSync(path.join(mine, 'SKILL.md'), 'utf8'), 'mine');
  fs.symlinkSync('/tmp', path.join(e.project, '.claude/skills/canary-other')); // unrelated link
  const d = run(['disable', 'browser-qa', '--project', e.project, '--apply', ...e.base]);
  assert.match(d.stdout, /9 links removed, 1 left alone/);
  assert.ok(fs.existsSync(path.join(mine, 'SKILL.md')), 'real folder kept');
  assert.ok(fs.lstatSync(path.join(e.project, '.claude/skills/canary-other')).isSymbolicLink(), 'unrelated link kept');
  assert.ok(!fs.existsSync(path.join(e.project, '.agents/skills/browse')));
  assert.equal(JSON.stringify(run(['status', '--project', e.project, ...e.base]).status), '0');
});

test('enable before build explains what to do; bad names are rejected', () => {
  const e = env();
  assert.match(run(['enable', 'browser-qa', '--project', e.project, '--apply', ...e.base]).stdout, /run "build browser-qa" first/);
  const bad = run(['enable', '../etc', '--project', e.project, ...e.base]);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /unknown pack/);
});

test('every manifest has valid skill names and no duplicates across packs', () => {
  const dir = path.join(path.dirname(PACKS), '..', 'packs');
  const seen = new Map();
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const m = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    assert.equal(m.name + '.json', f);
    for (const s of m.skills) { assert.match(s, /^[a-z0-9][a-z0-9-]*$/); assert.ok(!seen.has(s), `${s} in ${seen.get(s)} and ${m.name}`); seen.set(s, m.name); }
  }
});
