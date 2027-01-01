import './tmp-clean.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INSTALL = path.join(ROOT, 'scripts/install.mjs');
const ENV = { ...process.env, ES_UPDATE_CHECK: '0' };
const run = (home, ...a) => spawnSync(process.execPath, [INSTALL, ...a, '--home', home], { encoding: 'utf8', env: ENV });
const w = (home, f, c = 'x\n') => { const p = path.join(home, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, c); };
const diff = (a, b) => spawnSync('diff', ['-r', '--no-dereference', '-x', '.engineering-system-backup', a, b], { encoding: 'utf8' });

// Names and structure only; no credentials.
function fakeHome() {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'inst-home-'));
  const oldHook = { type: 'command', command: 'echo existing-hook' };
  w(h, '.claude/settings.json', JSON.stringify({ theme: 'dark', hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [oldHook] }], SessionStart: [{ hooks: [oldHook] }] } }, null, 2));
  w(h, '.claude/CLAUDE.md', '# my rules\n');
  for (const s of ['review', 'ship', 'plan-ceo-review', 'browse', 'my-own']) w(h, `.claude/skills/${s}/SKILL.md`);
  w(h, '.agents/skills/foreign-one/SKILL.md'); w(h, '.agents/skills/foreign-two/SKILL.md');
  w(h, '.codex/AGENTS.md', 'codex rules\n'); w(h, '.codex/config.toml', 'model = "x"\n');
  w(h, '.codex/hooks.json', JSON.stringify({ hooks: { SessionStart: [{ matcher: '*', hooks: [{ type: 'command', command: 'echo codex-existing' }] }] } }));
  for (const s of ['gstack-review', 'gstack-browse', 'gstack-mvp-build']) w(h, `.codex/skills/${s}/SKILL.md`);
  w(h, '.config/opencode/AGENTS.md', 'oc rules\n'); w(h, '.config/opencode/opencode.jsonc', '{}\n');
  w(h, '.config/opencode/plugins/compaction/index.ts');
  w(h, '.pi/agent/AGENTS.md', 'pi rules\n'); w(h, '.pi/agent/settings.json', '{"packages":["npm:x"]}\n');
  return h;
}
const real = (p) => fs.lstatSync(p, { throwIfNoEntry: false });
const count = (s, sub) => s.split(sub).length - 1;

test('dry run changes nothing and lists keep/move', () => {
  const h = fakeHome(); const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'inst-copy-'));
  fs.cpSync(h, copy, { recursive: true });
  const r = run(h, '--agent', 'all', '--disable-conflicting');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /DRY RUN/);
  assert.match(r.stdout, /MOVE \.claude\/skills\/review/);
  assert.match(r.stdout, /MOVE \.codex\/skills\/gstack-mvp-build/);
  assert.match(r.stdout, /MOVE \.codex\/skills\/gstack-browse/);
  assert.match(r.stdout, /KEEP \.claude\/skills\/browse/);
  assert.equal(diff(h, copy).stdout, '');
  assert.equal(real(path.join(h, '.engineering-system-backup')), undefined);
});

test('apply then uninstall restores the tree byte-for-byte', () => {
  const h = fakeHome(); const orig = fs.mkdtempSync(path.join(os.tmpdir(), 'inst-orig-'));
  fs.cpSync(h, orig, { recursive: true, verbatimSymlinks: true });
  let r = run(h, '--agent', 'all', '--apply', '--disable-conflicting');
  assert.equal(r.status, 0, r.stderr + r.stdout);

  // symlinks
  const link = (p) => fs.readlinkSync(path.join(h, p));
  assert.equal(link('.codex/AGENTS.md'), path.join(ROOT, 'core/AGENTS.md'));
  assert.equal(link('.config/opencode/AGENTS.md'), path.join(ROOT, 'core/AGENTS.md'));
  assert.equal(link('.pi/agent/AGENTS.md'), path.join(ROOT, 'core/AGENTS.md'));
  for (const s of fs.readdirSync(path.join(ROOT, 'skills'))) {
    assert.equal(link(`.claude/skills/${s}`), path.join(ROOT, 'skills', s));
    assert.equal(link(`.agents/skills/${s}`), path.join(ROOT, 'skills', s));
  }
  assert.ok(real(path.join(h, '.claude/agents/reviewer.md'))?.isSymbolicLink());
  assert.equal(link('.engineering-system/bin/workspace'), path.join(ROOT, 'scripts/workspace.mjs'));
  assert.equal(real(path.join(h, '.engineering-system/bin/learn')), undefined);
  assert.equal(link('.engineering-system/bin/second-opinion'), path.join(ROOT, 'scripts/second-opinion.mjs'));
  // no skill directory for OpenCode of its own, so it does not see duplicates beyond the two shared dirs
  assert.equal(real(path.join(h, '.config/opencode/skills')), undefined);
  // OpenCode: rules, skills, subagents and skill-hint plugin (guard plugin stays experimental and uninstalled).
  // Pi: rules and skills only, no extension or agents installed.
  for (const f of ['.config/opencode/plugins/engineering-guard.ts', '.pi/agent/extensions/engineering-guard.ts', '.pi/agent/agents/reviewer.md']) assert.equal(real(path.join(h, f)), undefined, f);
  for (const f of ['.config/opencode/agents/reviewer.md', '.config/opencode/agents/investigator.md', '.config/opencode/plugins/skill-hint.ts']) assert.ok(fs.existsSync(path.join(h, f)), f);
  assert.doesNotMatch(fs.readFileSync(path.join(h, '.config/opencode/plugins/skill-hint.ts'), 'utf8'), /\$\{ENGINEERING_SYSTEM\}/);
  assert.ok(fs.existsSync(path.join(h, '.codex/agents/reviewer.toml')));
  // CLAUDE.md import appended, existing content kept
  const cm = fs.readFileSync(path.join(h, '.claude/CLAUDE.md'), 'utf8');
  assert.match(cm, /# my rules/); assert.ok(cm.includes(`@${ROOT}/core/AGENTS.md`));
  // merged JSON valid; old hooks preserved
  const cs = JSON.parse(fs.readFileSync(path.join(h, '.claude/settings.json'), 'utf8'));
  assert.equal(cs.theme, 'dark');
  assert.ok(JSON.stringify(cs.hooks.PreToolUse).includes('existing-hook'));
  assert.ok(JSON.stringify(cs.hooks.PreToolUse).includes('guard-command.mjs'));
  assert.ok(JSON.stringify(cs.hooks.Stop).includes('completion-check.mjs'));
  assert.ok(JSON.stringify(cs.hooks.UserPromptSubmit).includes('update-hint.mjs'));
  assert.doesNotMatch(JSON.stringify(cs.hooks), /skill-hint|learnings-hint/);
  assert.ok(JSON.stringify(cs.hooks.SessionStart).includes('existing-hook'));
  const cx = JSON.parse(fs.readFileSync(path.join(h, '.codex/hooks.json'), 'utf8'));
  assert.ok(JSON.stringify(cx.hooks.SessionStart).includes('codex-existing'));
  assert.ok(JSON.stringify(cx.hooks.PreToolUse).includes('guard-command-codex.mjs'));
  // conflicting skills moved, tool skills kept
  assert.equal(real(path.join(h, '.claude/skills/review')), undefined);
  assert.equal(real(path.join(h, '.claude/skills/ship')), undefined);
  assert.ok(real(path.join(h, '.claude/skills/browse')));
  assert.ok(real(path.join(h, '.claude/skills/my-own')));
  assert.equal(real(path.join(h, '.agents/skills/foreign-one')), undefined);
  assert.equal(real(path.join(h, '.codex/skills/gstack-review')), undefined);
  assert.equal(real(path.join(h, '.codex/skills/gstack-browse')), undefined); // all gstack skills move by default now, not just process ones

  // idempotent re-run
  r = run(h, '--agent', 'all', '--apply');
  assert.equal(count(JSON.stringify(JSON.parse(fs.readFileSync(path.join(h, '.claude/settings.json'), 'utf8'))), 'guard-command.mjs'), 1);

  r = run(h, 'uninstall', '--apply');
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const d = diff(h, orig);
  assert.equal(d.stdout + d.stderr, '', d.stdout);
});

test('single agent install touches only that agent; opencode alone gets its own skills dir', () => {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'inst-home-'));
  let r = run(h, '--agent', 'opencode', '--apply');
  assert.equal(r.status, 0, r.stderr);
  assert.ok(real(path.join(h, '.config/opencode/skills/write-spec'))?.isSymbolicLink());
  assert.equal(real(path.join(h, '.claude')), undefined);
  assert.equal(real(path.join(h, '.pi')), undefined);
  assert.ok(fs.existsSync(path.join(h, '.config/opencode/plugins/skill-hint.ts')));
  assert.ok(fs.existsSync(path.join(h, '.config/opencode/agents/reviewer.md')));
  assert.ok(fs.existsSync(path.join(h, '.config/opencode/agents/investigator.md')));
  assert.equal(real(path.join(h, '.config/opencode/plugins/engineering-guard.ts')), undefined);
  assert.equal(run(h, '--agent', 'opencode', '--check').status, 0);
  r = run(h, 'uninstall', '--apply');
  assert.equal(r.status, 0);
  assert.equal(diff(h, fs.mkdtempSync(path.join(os.tmpdir(), 'inst-empty-'))).stdout, '');
});

test('installing twice, then one uninstall, restores the original tree', () => {
  const h = fakeHome(); const orig = fs.mkdtempSync(path.join(os.tmpdir(), 'inst-orig-'));
  fs.cpSync(h, orig, { recursive: true, verbatimSymlinks: true });
  assert.equal(run(h, '--agent', 'claude-code', '--apply').status, 0);
  // Second install with a different scope produces a second backup.
  assert.equal(run(h, '--agent', 'all', '--apply', '--disable-conflicting').status, 0);
  const r = run(h, 'uninstall', '--apply');
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const d = diff(orig, h);
  assert.equal(d.status, 0, d.stdout);
  // Backups are kept, marked as restored; a further uninstall finds nothing to do.
  const b = fs.readdirSync(path.join(h, '.engineering-system-backup'));
  assert.ok(b.length >= 2 && b.every((x) => x.startsWith('restored-')), b.join(','));
  assert.equal(run(h, 'uninstall', '--apply').status, 1);
});

test('antigravity gets rules at ~/.gemini/AGENTS.md and skills in ~/.gemini/config/skills, nothing else, and uninstall restores', () => {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'inst-home-'));
  w(h, '.gemini/AGENTS.md', 'old gemini rules\n');
  const before = fs.mkdtempSync(path.join(os.tmpdir(), 'inst-snap-'));
  fs.cpSync(h, before, { recursive: true });
  const r = run(h, '--agent', 'antigravity', '--apply');
  assert.equal(r.status, 0, r.stderr);
  assert.ok(real(path.join(h, '.gemini/AGENTS.md'))?.isSymbolicLink());
  assert.ok(real(path.join(h, '.gemini/config/skills/write-spec'))?.isSymbolicLink());
  assert.equal(real(path.join(h, '.gemini/config/hooks.json')), undefined);
  assert.equal(real(path.join(h, '.agents')), undefined);
  assert.equal(run(h, 'uninstall', '--apply').status, 0);
  assert.equal(diff(h, before).stdout, '');
});

test('a later install removes links to skills that no longer exist, and uninstall brings them back', () => {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'inst-home-'));
  const gone = path.join(ROOT, 'skills', 'removed-old-skill'); // never exists: stands for a removed skill
  fs.mkdirSync(path.join(h, '.claude/skills'), { recursive: true });
  fs.symlinkSync(gone, path.join(h, '.claude/skills/removed-old-skill'));
  fs.symlinkSync('/somewhere/else/entirely', path.join(h, '.claude/skills/not-ours'));
  assert.equal(run(h, '--agent', 'claude-code', '--apply').status, 0);
  assert.equal(real(path.join(h, '.claude/skills/removed-old-skill')), undefined);
  assert.ok(real(path.join(h, '.claude/skills/not-ours'))?.isSymbolicLink(), 'a foreign dangling link is left alone');
  for (const n of fs.readdirSync(path.join(h, '.claude/skills'))) assert.ok(fs.existsSync(path.join(h, '.claude/skills', n)) || n === 'not-ours', `dangling: ${n}`);
  assert.equal(run(h, 'uninstall', '--apply').status, 0);
  assert.ok(real(path.join(h, '.claude/skills/removed-old-skill'))?.isSymbolicLink());
});

test('--check is read-only, reports missing and stale links, and exits clean after install', () => {
  const h = fakeHome();
  fs.symlinkSync(path.join(ROOT, 'skills', 'gone-skill'), path.join(h, '.claude/skills/stale-link'));
  fs.symlinkSync(path.join(ROOT, 'core'), path.join(h, '.claude/skills/write-spec'));
  const snap = fs.mkdtempSync(path.join(os.tmpdir(), 'inst-snap-'));
  fs.cpSync(h, snap, { recursive: true, verbatimSymlinks: true });
  const r = run(h, '--agent', 'claude-code', '--check');
  assert.equal(r.status, 1, r.stderr + r.stdout);
  assert.match(r.stdout, /CHECK ONLY: no files will be changed/);
  assert.match(r.stdout, /ISSUE\s+\.claude\/skills\/stale-link/);
  assert.match(r.stdout, /ISSUE\s+\.claude\/skills\/write-spec\s+\(stale link/);
  assert.match(r.stdout, /missing link/);
  assert.equal(diff(h, snap).stdout, '');
  assert.equal(real(path.join(h, '.engineering-system-backup')), undefined);
  assert.ok(real(path.join(h, '.claude/skills/stale-link'))?.isSymbolicLink());
  assert.equal(run(h, '--agent', 'claude-code', '--apply').status, 0);
  const clean = run(h, '--agent', 'claude-code', '--check');
  assert.equal(clean.status, 0, clean.stdout);
  assert.match(clean.stdout, /check passed/);
  assert.equal(real(path.join(h, '.claude/skills/stale-link')), undefined);
  // A foreign dangling link is reported as dangling and left untouched by install.
  fs.symlinkSync('/somewhere/else', path.join(h, '.claude/skills/foreign-dangling'));
  const bad = run(h, '--agent', 'claude-code', '--check');
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /\.claude\/skills\/foreign-dangling\s+\(dangling link/);
  assert.equal(run(h, '--agent', 'claude-code', '--apply').status, 0);
  assert.ok(real(path.join(h, '.claude/skills/foreign-dangling'))?.isSymbolicLink());
});

test('gstack skills are removed by default, --keep-gstack keeps them, uninstall restores', () => {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'inst-home-'));
  const gstackMd = '---\nname: careful\ndescription: Safety guardrails. (gstack)\n---\nbody\n';
  w(h, '.claude/skills/careful/SKILL.md', gstackMd);          // unprefixed, detected by tag
  w(h, '.claude/skills/my-own/SKILL.md');                      // foreign, kept
  w(h, '.codex/skills/gstack/SKILL.md', 'x\n');                // router dir
  w(h, '.codex/skills/gstack-qa/SKILL.md', 'x\n');             // prefixed
  w(h, '.codex/skills/gstacked/SKILL.md', 'x\n');              // prefix lookalike: kept
  w(h, '.agents/skills/foreign-one/SKILL.md');                 // foreign shared skill, kept
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'inst-gstack-repo-'));
  w(repo, 'SKILL.md', 'x\n');
  fs.mkdirSync(path.join(h, '.claude/skills'), { recursive: true });
  fs.symlinkSync(repo, path.join(h, '.claude/skills/gstack-link')); // symlink into a gstack checkout

  // --check reports the pending removals without changing anything.
  const c = run(h, '--agent', 'claude-code', '--check');
  assert.equal(c.status, 1);
  assert.match(c.stdout, /\.claude\/skills\/careful\s+\(gstack skill \(would move to backup\)\)/);
  assert.match(c.stdout, /\.codex\/skills\/gstack-qa/);

  const r = run(h, '--agent', 'claude-code', '--apply');
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /MOVE \.claude\/skills\/careful\s+\(gstack skill\)/);
  for (const p of ['.claude/skills/careful', '.claude/skills/gstack-link', '.codex/skills/gstack', '.codex/skills/gstack-qa'])
    assert.equal(real(path.join(h, p)), undefined, p);
  for (const p of ['.claude/skills/my-own', '.codex/skills/gstacked', '.agents/skills/foreign-one'])
    assert.ok(real(path.join(h, p)), p);
  assert.ok(fs.existsSync(path.join(repo, 'SKILL.md')), 'the gstack repo itself is untouched');

  // --keep-gstack leaves everything in place on a fresh home.
  const h2 = fs.mkdtempSync(path.join(os.tmpdir(), 'inst-home-'));
  w(h2, '.claude/skills/careful/SKILL.md', gstackMd);
  w(h2, '.codex/skills/gstack-qa/SKILL.md', 'x\n');
  const r2 = run(h2, '--agent', 'claude-code', '--apply', '--keep-gstack');
  assert.equal(r2.status, 0, r2.stderr + r2.stdout);
  assert.doesNotMatch(r2.stdout, /MOVE .*gstack/);
  assert.ok(real(path.join(h2, '.claude/skills/careful')));
  assert.ok(real(path.join(h2, '.codex/skills/gstack-qa')));

  // uninstall restores the moved gstack skills.
  const u = run(h, 'uninstall', '--apply');
  assert.equal(u.status, 0, u.stderr + u.stdout);
  assert.ok(real(path.join(h, '.claude/skills/careful')));
  assert.ok(real(path.join(h, '.codex/skills/gstack-qa')));
  assert.ok(real(path.join(h, '.claude/skills/gstack-link'))?.isSymbolicLink());
});

test('installing opencode with another agent prunes its own system skill links, keeping foreign entries', () => {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'inst-home-'));
  fs.mkdirSync(path.join(h, '.config/opencode/skills'), { recursive: true });
  fs.symlinkSync(path.join(ROOT, 'skills/write-spec'), path.join(h, '.config/opencode/skills/write-spec'));
  fs.symlinkSync(path.join(ROOT, 'skills', 'removed-long-ago'), path.join(h, '.config/opencode/skills/removed-long-ago'));
  fs.symlinkSync(os.tmpdir(), path.join(h, '.config/opencode/skills/foreign-link'));
  fs.mkdirSync(path.join(h, '.config/opencode/skills/my-own'), { recursive: true });

  const c = run(h, '--agent', 'opencode,claude-code', '--check');
  assert.equal(c.status, 1);
  assert.match(c.stdout, /stale system skill link \(would prune\)/);
  assert.equal(real(path.join(h, '.config/opencode/skills/write-spec'))?.isSymbolicLink(), true);

  const r = run(h, '--agent', 'opencode,claude-code', '--apply');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(real(path.join(h, '.config/opencode/skills/write-spec')), undefined);
  assert.equal(real(path.join(h, '.config/opencode/skills/removed-long-ago')), undefined);
  assert.ok(real(path.join(h, '.config/opencode/skills/foreign-link'))?.isSymbolicLink());
  assert.ok(real(path.join(h, '.config/opencode/skills/my-own'))?.isDirectory());
  assert.ok(real(path.join(h, '.claude/skills/write-spec'))?.isSymbolicLink());
});

test('an upgraded hook group replaces its older copy and keeps the owner hooks', () => {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'es-hooks-'));
  const file = path.join(h, '.claude/settings.json');
  const hint = { type: 'command', command: `node ${path.join(ROOT, 'hooks/update-hint.mjs')}` };
  const mine = { type: 'command', command: 'echo mine' };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ hooks: { UserPromptSubmit: [{ hooks: [hint, mine] }] } }));
  const install = (...args) => run(h, '--agent', 'claude-code', ...args);
  const count = () => { const t = fs.readFileSync(file, 'utf8'); return [t.split('update-hint.mjs').length - 1, t.split('echo mine').length - 1]; };
  install('--apply');
  assert.deepEqual(count(), [1, 1]);
  const before = fs.readFileSync(file, 'utf8');
  install('--apply');
  assert.equal(fs.readFileSync(file, 'utf8'), before);
  const doubled = JSON.parse(before);
  doubled.hooks.UserPromptSubmit.push({ hooks: [hint] });
  fs.writeFileSync(file, JSON.stringify(doubled));
  assert.match(install('--check').stdout, /settings\.json.*hook entr/);
  install('--apply');
  assert.deepEqual(count(), [1, 1]);
  fs.rmSync(h, { recursive: true, force: true });
});

test('upgrading a checkout install removes the retired hint hooks and the learn link, and nothing else', () => {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'es-retired-'));
  const file = path.join(h, '.claude/settings.json'), bin = path.join(h, '.engineering-system/bin/learn');
  const cmd = (c) => ({ type: 'command', command: c }), ours = (n) => cmd(`node ${path.join(ROOT, 'hooks', n)}`);
  for (const f of [file, bin]) fs.mkdirSync(path.dirname(f), { recursive: true });
  // skill-hint.mjs is still in this repo, learnings-hint.mjs is gone: both entries must go.
  fs.writeFileSync(file, JSON.stringify({ hooks: { UserPromptSubmit: [{ hooks: [ours('skill-hint.mjs'), ours('learnings-hint.mjs'), ours('update-hint.mjs'), cmd('node /home/me/hooks/skill-hint.mjs'), cmd('echo mine')] }] } }));
  fs.symlinkSync(path.join(ROOT, 'scripts/learn.mjs'), bin);
  const r = run(h, '--agent', 'claude-code', '--apply');
  assert.equal(r.status, 0, r.stderr);
  const cmds = JSON.parse(fs.readFileSync(file, 'utf8')).hooks.UserPromptSubmit.flatMap((g) => g.hooks.map((x) => x.command)).sort();
  assert.deepEqual(cmds, ['echo mine', 'node /home/me/hooks/skill-hint.mjs', ours('update-hint.mjs').command].sort());
  assert.equal(real(bin), undefined);
  fs.rmSync(h, { recursive: true, force: true });
});
