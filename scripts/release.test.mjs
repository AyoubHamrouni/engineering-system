import './tmp-clean.mjs';
// Switching a home between releases with `install.mjs --release`, against a throwaway upstream repo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = (n) => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), n)));
const git = (cwd, ...a) => { const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { cwd, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
const write = (f, c) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, c); };
const read = (f) => fs.readFileSync(f, 'utf8');

// An upstream with two releases that differ in a skill, a hook, a matcher and a copied agent file.
function upstream() {
  const up = path.join(tmp('rel-up-'), 'dev');
  for (const f of git(ROOT, 'ls-files', '--cached', '--others', '--exclude-standard').split('\n')) if (/^(adapters|agents|core|hooks|scripts|skills|VERSION)/.test(f) && fs.existsSync(path.join(ROOT, f))) {
    fs.mkdirSync(path.dirname(path.join(up, f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), path.join(up, f));
  }
  git(path.dirname(up), 'init', '-q', '-b', 'main', up);
  const settings = path.join(up, 'adapters/claude-code/settings.hooks.json');
  const release = (version, change) => { write(path.join(up, 'VERSION'), version + '\n'); change(); git(up, 'add', '-A'); git(up, 'commit', '-qm', version); git(up, 'tag', `v${version}`); };
  release('1.8.0', () => write(path.join(up, 'skills/old-skill/SKILL.md'), 'old\n'));
  release('1.10.0', () => {
    fs.rmSync(path.join(up, 'skills/old-skill'), { recursive: true });
    write(path.join(up, 'skills/new-skill/SKILL.md'), 'new\n');
    write(path.join(up, 'hooks/guard-new.mjs'), '');
    const s = JSON.parse(read(settings));
    s.hooks.PreToolUse.find((g) => g.matcher.startsWith('mcp__')).matcher = 'mcp__.*__only_this$';
    s.hooks.PreToolUse.push({ matcher: 'Bash', hooks: [{ type: 'command', command: 'node ${ENGINEERING_SYSTEM}/hooks/guard-new.mjs' }] });
    write(settings, JSON.stringify(s));
    fs.appendFileSync(path.join(up, 'adapters/codex/agents/reviewer.toml'), '# 1.10.0\n');
  });
  git(up, 'remote', 'add', 'origin', up); // the release folder clones from here
  return up;
}
function home() {
  const h = tmp('rel-home-');
  write(path.join(h, '.claude/CLAUDE.md'), '# mine\n@~/notes.md\n');
  write(path.join(h, 'mine/hooks/guard-edit.mjs'), ''); // named like one of ours
  write(path.join(h, '.claude/settings.json'), JSON.stringify({ theme: 'dark', hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: `node ${h}/mine/hooks/guard-edit.mjs` }] }] } }));
  return h;
}
const install = (from, h, ...a) => spawnSync(process.execPath, [path.join(from, 'scripts/install.mjs'), ...a, '--home', h], { encoding: 'utf8', env: { ...process.env, ES_UPDATE_CHECK: '0' } });
const ok = (r) => { assert.equal(r.status, 0, r.stderr + r.stdout); return r; };
const relDir = (h) => path.join(h, '.engineering-system/release');

// Everything a project loads, exactly once, from `root`, with nothing dangling.
function assertOnly(h, root, version) {
  assert.equal(read(path.join(root, 'VERSION')).trim(), version);
  const md = read(path.join(h, '.claude/CLAUDE.md')).split('\n');
  assert.deepEqual(md.filter((l) => /core\/AGENTS\.md/.test(l)), [`@${root}/core/AGENTS.md`]);
  assert.ok(md.includes('# mine') && md.includes('@~/notes.md'));
  const wanted = JSON.parse(read(path.join(root, 'adapters/claude-code/settings.hooks.json')).replaceAll('${ENGINEERING_SYSTEM}', root)).hooks;
  const flat = (hooks) => Object.entries(hooks).flatMap(([ev, gs]) => gs.flatMap((g) => g.hooks.map((x) => `${ev}|${g.matcher ?? ''}|${x.command}`))).sort();
  const now = JSON.parse(read(path.join(h, '.claude/settings.json')));
  assert.equal(now.theme, 'dark');
  assert.deepEqual(flat(now.hooks), [...flat(wanted), `PreToolUse|Bash|node ${h}/mine/hooks/guard-edit.mjs`].sort());
  const codex = JSON.parse(read(path.join(root, 'adapters/codex/hooks.json')).replaceAll('${ENGINEERING_SYSTEM}', root)).hooks;
  assert.deepEqual(flat(JSON.parse(read(path.join(h, '.codex/hooks.json'))).hooks), flat(codex));
  assert.equal(read(path.join(h, '.codex/agents/reviewer.toml')), read(path.join(root, 'adapters/codex/agents/reviewer.toml')));
  const skills = fs.readdirSync(path.join(root, 'skills')).sort();
  for (const d of ['.claude/skills', '.agents/skills']) {
    assert.deepEqual(fs.readdirSync(path.join(h, d)).sort(), skills, d);
    for (const s of skills) assert.equal(fs.readlinkSync(path.join(h, d, s)), path.join(root, 'skills', s));
  }
  for (const d of ['.claude/agents', '.engineering-system/bin']) for (const n of fs.readdirSync(path.join(h, d))) {
    assert.ok(fs.readlinkSync(path.join(h, d, n)).startsWith(root + path.sep), n); assert.ok(fs.existsSync(path.join(h, d, n)), `dangling ${n}`);
  }
  assert.equal(fs.readlinkSync(path.join(h, '.codex/AGENTS.md')), path.join(root, 'core/AGENTS.md'));
}

test('a home moves from the development checkout to a release, to an older one and back', () => {
  const up = upstream(), h = home(), rel = relDir(h);
  ok(install(up, h, '--apply')); assertOnly(h, up, '1.10.0');
  ok(install(up, h, '--release', 'latest', '--apply')); assertOnly(h, rel, '1.10.0');
  ok(install(rel, h, '--release', 'v1.8.0', '--apply')); assertOnly(h, rel, '1.8.0');
  // The folder now holds the older installer; the newer release's own installer finishes the job.
  ok(install(rel, h, '--release', 'latest', '--apply')); assertOnly(h, rel, '1.10.0');
  const before = read(path.join(h, '.claude/settings.json'));
  ok(install(rel, h, '--release', 'latest', '--apply'));
  assert.equal(read(path.join(h, '.claude/settings.json')), before, 'a second run changes nothing');
  assert.equal(ok(install(rel, h, '--check')).status, 0);
  ok(install(up, h, '--apply')); assertOnly(h, up, '1.10.0');
});
// Reads what is on disk, whatever the agent: links, imports, hooks and copied files.
function assertSound(h, root, gone) {
  let links = 0;
  const skip = ['.engineering-system/release', '.engineering-system-backup'].map((d) => path.join(h, d));
  const visit = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = path.join(d, e.name);
    if (skip.includes(p)) return;
    if (e.isDirectory()) return visit(p);
    if (!e.isSymbolicLink()) return assert.ok(!read(p).includes(gone), `${p} still names ${gone}`);
    links++;
    assert.ok(fs.existsSync(p), `dangling ${p}`);
    assert.ok(fs.readlinkSync(p).startsWith(root + path.sep), `${p} points outside ${root}`);
  });
  visit(h);
  assert.ok(links > 50, `only ${links} links`);
  for (const f of ['.claude/settings.json', '.codex/hooks.json', '.config/devin/config.json']) {
    const hooks = Object.entries(JSON.parse(read(path.join(h, f))).hooks).flatMap(([ev, gs]) => gs.flatMap((g) => g.hooks.map((x) => `${ev}|${g.matcher ?? ''}|${x.command}`)));
    assert.equal(new Set(hooks).size, hooks.length, `${f} repeats a hook`);
    const ours = hooks.filter((x) => x.includes(root));
    assert.ok(ours.length, `${f} has none of our hooks`);
    for (const x of ours) for (const m of x.match(/\/[^\s"']+\.mjs/g)) assert.ok(fs.existsSync(m), `${f} runs a missing ${m}`);
  }
  // What the other agents need, read from the release itself and not from the installer's plan.
  assert.deepEqual(list(h, '.gemini/config/skills'), list(root, 'skills'));
  for (const f of ['.config/opencode', '.pi/agent', '.gemini', '.config/devin']) assert.equal(fs.readlinkSync(path.join(h, f, 'AGENTS.md')), path.join(root, 'core/AGENTS.md'));
  const filled = (f) => read(path.join(root, 'adapters', f)).replaceAll('${ENGINEERING_SYSTEM}', root);
  for (const f of ['plugins/skill-hint.ts', 'plugins/update-hint.ts', ...list(root, 'adapters/opencode/agents').map((n) => `agents/${n}`)]) assert.equal(read(path.join(h, '.config/opencode', f)), filled(`opencode/${f}`), f);
  assert.deepEqual(JSON.parse(read(path.join(h, '.config/devin/config.json'))).hooks, JSON.parse(filled('devin/config.hooks.json')).hooks);
}
const list = (...d) => fs.readdirSync(path.join(...d)).sort();
test('every agent goes from an old release to a newer one and back, healthy each time', () => {
  const up = upstream(), h = home(), rel = relDir(h), old = path.join(tmp('rel-old-'), 'sys');
  git(path.dirname(old), 'clone', '-q', '-b', 'v1.8.0', up, old);
  const healthy = (root, version) => {
    assertOnly(h, root, version);
    assertSound(h, root, root === old ? rel : old);
    assert.match(ok(install(root, h, '--agent', 'all', '--check')).stdout, /check passed/);
  };
  ok(install(old, h, '--agent', 'all', '--apply')); healthy(old, '1.8.0');
  ok(install(up, h, '--release', 'v1.10.0', '--apply')); healthy(rel, '1.10.0');
  ok(install(rel, h, '--release', 'v1.8.0', '--apply')); healthy(rel, '1.8.0');
});
test('after a release install, edits in the development checkout change nothing that is loaded', () => {
  const up = upstream(), h = home(), rel = relDir(h);
  ok(install(up, h, '--release', 'latest', '--apply'));
  for (const f of ['skills/new-skill/SKILL.md', 'core/AGENTS.md', 'hooks/guard-command.mjs', 'agents/reviewer.md']) fs.appendFileSync(path.join(up, f), 'EDITED');
  const loaded = [...['skills/new-skill/SKILL.md', 'agents/reviewer.md'].map((f) => path.join(h, '.claude', f)), path.join(h, '.codex/AGENTS.md'), path.join(rel, 'hooks/guard-command.mjs')];
  for (const f of loaded) assert.doesNotMatch(read(f), /EDITED/, f);
  for (const f of ['.claude/settings.json', '.claude/CLAUDE.md', '.codex/hooks.json']) assert.ok(!read(path.join(h, f)).includes(up), f);
  assert.ok(!fs.existsSync(path.join(rel, '.git/objects/info/alternates')), 'the release does not borrow objects from the checkout');
});
test('an update covers every agent that was installed, without naming them', () => {
  const up = upstream(), h = home(), rel = relDir(h);
  ok(install(up, h, '--agent', 'claude-code,opencode,pi,devin', '--apply'));
  const r = ok(install(up, h, '--release', 'latest', '--apply'));
  assert.match(r.stdout, /Agents: claude-code, opencode, pi, devin /);
  for (const f of ['.config/opencode/AGENTS.md', '.pi/agent/AGENTS.md', '.config/devin/AGENTS.md']) assert.ok(fs.readlinkSync(path.join(h, f)).startsWith(rel), f);
  assert.ok(read(path.join(h, '.config/opencode/plugins/update-hint.ts')).includes(rel));
  assert.ok(!fs.existsSync(path.join(h, '.codex')), 'an agent that was not installed stays out');
});
test('--release refuses what it cannot do safely, and a dry run writes nothing', () => {
  const up = upstream(), h = home(), rel = relDir(h);
  assert.match(ok(install(up, h, '--release', 'latest')).stdout, /v1\.10\.0/);
  assert.ok(!fs.existsSync(rel));
  const none = install(up, h, '--release', 'v9.9.9', '--apply');
  assert.equal(none.status, 1); assert.match(none.stderr, /no release v9\.9\.9/); assert.ok(!fs.existsSync(rel));
  for (const bad of ['main', '--upload-pack=x', 'v1.8.0;x']) assert.notEqual(install(up, h, '--release', bad, '--apply').status, 0, bad);
  ok(install(up, h, '--release', 'latest', '--apply'));
  fs.appendFileSync(path.join(rel, 'core/AGENTS.md'), 'local edit');
  const dirty = install(up, h, '--release', 'v1.8.0', '--apply');
  assert.equal(dirty.status, 1); assert.match(dirty.stderr, /local changes/);
  assert.equal(read(path.join(rel, 'VERSION')).trim(), '1.10.0');
});
test('--check reports a mixed setup', () => {
  const up = upstream(), h = home(), rel = relDir(h);
  ok(install(up, h, '--agent', 'claude-code,opencode', '--release', 'latest', '--apply'));
  const check = () => install(rel, h, '--agent', 'claude-code,opencode', '--check');
  assert.equal(check().status, 0, check().stdout);
  write(path.join(h, '.config/opencode/opencode.jsonc'), `{ // mine\n "skills": ["${up}/skills"] }`);
  assert.match(check().stdout, /ISSUE.*opencode\.jsonc.*another copy/);
  fs.rmSync(path.join(h, '.config/opencode/opencode.jsonc'));
  fs.appendFileSync(path.join(h, '.claude/CLAUDE.md'), `@${up}/core/AGENTS.md\n`);
  assert.match(check().stdout, /ISSUE.*CLAUDE\.md/);
});
test('a renamed or moved checkout leaves no dangling entries behind', () => {
  const up = upstream(), h = home(), moved = up + '-moved';
  ok(install(up, h, '--apply'));
  fs.renameSync(up, moved);
  ok(install(moved, h, '--apply')); assertOnly(h, moved, '1.10.0');
});

const settingsOf = (h) => JSON.parse(read(path.join(h, '.claude/settings.json')));
test('the owner\'s own hook survives, even from the checkout\'s hooks folder', () => {
  const up = upstream(), h = home(), mine = `node ${up}/hooks/my-notify.mjs`;
  write(path.join(up, 'hooks/my-notify.mjs'), '');
  write(path.join(h, '.claude/settings.json'), JSON.stringify({ hooks: { Notification: [{ hooks: [{ type: 'command', command: mine }] }] } }));
  ok(install(up, h, '--apply'));
  const r = ok(install(up, h, '--release', 'latest', '--apply'));
  assert.equal(settingsOf(h).hooks.Notification[0].hooks[0].command, mine);
  assert.match(r.stdout, new RegExp(`remove hook .*${up}/hooks/guard-command\\.mjs`), 'replaced hooks are named');
});
test('naming one agent still moves every installed agent, and a typo moves nothing', () => {
  const up = upstream(), h = home(), rel = relDir(h);
  ok(install(up, h, '--release', 'latest', '--apply'));
  const typo = install(rel, h, '--release', 'v1.8.0', '--agent', 'claude', '--apply');
  assert.equal(typo.status, 2); assert.equal(read(path.join(rel, 'VERSION')).trim(), '1.10.0');
  ok(install(rel, h, '--release', 'v1.8.0', '--agent', 'claude-code', '--apply')); assertOnly(h, rel, '1.8.0');
});
test('odd hook values are left alone, and a crash can still be undone', () => {
  const up = upstream(), h = home(), f = path.join(h, '.claude/settings.json');
  write(f, JSON.stringify({ hooks: { Notification: null, SessionStart: [{ matcher: 'x', hooks: {} }, null] } }));
  ok(install(up, h, '--release', 'latest', '--apply'));
  assert.equal(settingsOf(h).hooks.Notification, null);
  assert.deepEqual(settingsOf(h).hooks.SessionStart, [{ matcher: 'x', hooks: {} }, null]);
  const h2 = home(); write(path.join(h2, '.codex/skills'), ''); write(path.join(h2, '.agents'), 'a file'); // the shared links fail after Claude Code was changed
  const before = read(path.join(h2, '.claude/CLAUDE.md'));
  assert.notEqual(install(up, h2, '--apply').status, 0);
  assert.notEqual(read(path.join(h2, '.claude/CLAUDE.md')), before);
  ok(install(up, h2, 'uninstall', '--apply'));
  assert.equal(read(path.join(h2, '.claude/CLAUDE.md')), before);
});
test('an import written with ~ is recognised', () => {
  const h = home(), up = path.join(h, 'skills'); fs.renameSync(upstream(), up); git(up, 'remote', 'set-url', 'origin', up);
  write(path.join(h, '.claude/CLAUDE.md'), '# mine\n@~/notes.md\n@~/skills/core/AGENTS.md\n');
  assert.match(ok(install(up, h, '--release', 'latest', '--apply')).stdout, /Agents: claude-code /);
  assert.deepEqual(read(path.join(h, '.claude/CLAUDE.md')).split('\n').filter((l) => /core/.test(l)), [`@${relDir(h)}/core/AGENTS.md`]);
});
test('settings that cannot be read make the switch fail loudly', () => {
  const up = upstream(), h = home(), f = path.join(h, '.claude/settings.json');
  write(f, '{ // note\n}');
  const r = install(up, h, '--release', 'latest', '--apply');
  assert.equal(r.status, 1); assert.match(r.stderr, /settings\.json/); assert.equal(read(f), '{ // note\n}');
});
test('an older installer does not switch a newer release', () => {
  const up = upstream(), h = home(), rel = relDir(h);
  ok(install(up, h, '--release', 'latest', '--apply'));
  git(up, 'checkout', '-q', 'v1.8.0');
  const r = install(up, h, '--release', 'v1.8.0', '--apply');
  assert.equal(r.status, 1); assert.ok(r.stderr.includes(`node '${rel}/scripts/install.mjs' '--release' 'v1.8.0' '--apply' '--home' '${h}'`), r.stderr);
  assertOnly(h, rel, '1.10.0');
});
test('a failed download leaves nothing behind, and a damaged release folder never touches a repo around it', () => {
  const up = upstream(), h = home(), rel = relDir(h);
  git(up, 'tag', '-d', 'v1.10.0'); const blob = git(up, 'rev-parse', 'HEAD:VERSION'); git(up, 'tag', 'v1.10.0', blob); // a tag that cannot be checked out
  assert.equal(install(up, h, '--release', 'latest', '--apply').status, 1);
  assert.deepEqual(fs.readdirSync(path.dirname(rel)), []);
  git(up, 'tag', '-d', 'v1.10.0'); git(up, 'tag', 'v1.10.0');
  git(h, 'init', '-q'); write(path.join(h, '.gitignore'), '*\n'); write(path.join(h, 'keep'), 'x'); git(h, 'remote', 'add', 'origin', up);
  fs.mkdirSync(path.join(rel, '.git'), { recursive: true });
  const r = install(up, h, '--release', 'latest', '--apply');
  assert.equal(r.status, 1); assert.match(r.stderr, /not a release clone/); assert.ok(!fs.existsSync(path.join(h, 'VERSION')));
});
test('a home reached through a link passes its own check', () => {
  const up = upstream(), h = home(), link = h + '-link'; fs.symlinkSync(h, link);
  ok(install(up, link, '--release', 'latest', '--apply'));
  ok(install(relDir(h), link, '--check'));
});

test('undo keeps a skill whose move to the backup failed', () => {
  const up = upstream(), h = home(), skill = path.join(h, '.claude/skills/gstack-mine/SKILL.md');
  write(skill, 'mine');
  fs.chmodSync(path.dirname(path.dirname(skill)), 0o555); // the move cannot take it away
  assert.notEqual(install(up, h, '--apply').status, 0);
  fs.chmodSync(path.dirname(path.dirname(skill)), 0o755);
  install(up, h, 'uninstall', '--apply');
  assert.equal(read(skill), 'mine');
  // A manifest from an older installer may list a move that never happened.
  const b = path.join(h, '.engineering-system-backup/2020-01-01T00-00-00-000Z');
  write(path.join(b, 'manifest.json'), JSON.stringify({ created: [], backedUp: [], createdDirs: [], moved: [{ from: '.claude/skills/gstack-mine', to: 'gone' }] }));
  ok(install(up, h, 'uninstall', '--apply'));
  assert.equal(read(skill), 'mine');
});
test('a hook still running from another copy is reported', () => {
  const up = upstream(), h = home(), f = path.join(h, '.claude/settings.json');
  write(path.join(up, 'hooks/retired.mjs'), '');
  write(f, JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: `node ${up}/hooks/retired.mjs` }] }] } }));
  assert.match(ok(install(up, h, '--release', 'latest', '--apply')).stdout, /CHANGE BY HAND.*settings\.json.*retired\.mjs/);
  const c = install(relDir(h), h, '--check');
  assert.equal(c.status, 1); assert.match(c.stdout, /ISSUE.*settings\.json.*retired\.mjs/);
});
test('an agent with its own rules file but our hooks stops the switch', () => {
  const up = upstream(), h = home(), rel = relDir(h);
  ok(install(up, h, '--release', 'latest', '--apply'));
  fs.rmSync(path.join(h, '.codex/AGENTS.md')); write(path.join(h, '.codex/AGENTS.md'), 'my own rules');
  const r = install(rel, h, '--release', 'v1.8.0', '--apply');
  assert.equal(r.status, 1); assert.match(r.stderr, /codex/); assert.equal(read(path.join(rel, 'VERSION')).trim(), '1.10.0');
  ok(install(rel, h, '--release', 'v1.8.0', '--agent', 'codex', '--apply')); assertOnly(h, rel, '1.8.0');
});
test('hooks of an unexpected shape are left alone and reported', () => {
  const up = upstream();
  for (const hooks of [[], { Stop: { mine: 1 } }]) {
    const h = home(), f = path.join(h, '.claude/settings.json'), text = JSON.stringify({ hooks });
    write(f, text);
    assert.equal(install(up, h, '--apply').status, 1); assert.equal(read(f), text);
    assert.equal(install(up, h, '--check').status, 1);
  }
});

// v1.0.0 added a second set of entries when it was installed from a second folder. Returns a home with such leftovers.
function leftovers(up, agents) {
  const h = home(), old = path.join(tmp('rel-gone-'), 'sys'), settings = path.join(h, '.claude/settings.json');
  git(path.dirname(old), 'clone', '-q', '-b', 'v1.8.0', up, old);
  ok(install(old, h, '--agent', agents, '--apply'));
  const first = JSON.parse(read(settings)).hooks;
  ok(install(up, h, '--agent', 'claude-code,codex', '--apply'));
  const now = JSON.parse(read(settings));
  for (const [ev, gs] of Object.entries(first)) now.hooks[ev] = [...(now.hooks[ev] ?? []), ...gs.filter((g) => JSON.stringify(g).includes(old))];
  write(settings, JSON.stringify(now));
  fs.appendFileSync(path.join(h, '.claude/CLAUDE.md'), `@${old}/core/AGENTS.md\n`);
  return { h, old };
}
test('leftovers of a copy that still exists are replaced', () => {
  const up = upstream(), { h } = leftovers(up, 'claude-code,codex');
  ok(install(up, h, '--release', 'latest', '--apply')); assertOnly(h, relDir(h), '1.10.0');
});
test('leftovers of a deleted copy are reported, never called healthy', () => {
  const up = upstream(), { h, old } = leftovers(up, 'claude-code,codex,devin');
  fs.rmSync(old, { recursive: true });
  const r = ok(install(up, h, '--release', 'latest', '--apply'));
  const c = install(relDir(h), h, '--check');
  assert.equal(c.status, 1, c.stdout);
  for (const f of ['.claude/settings.json', '.claude/CLAUDE.md', '.config/devin/AGENTS.md', '.config/devin/config.json']) {
    const at = new RegExp(f.replaceAll('.', '\\.') + '.*' + old);
    assert.match(r.stdout.split('\n').filter((l) => l.includes('CHANGE BY HAND')).join('\n'), at);
    assert.match(c.stdout.split('\n').filter((l) => l.includes('ISSUE')).join('\n'), at);
  }
  assert.ok(read(path.join(h, '.claude/settings.json')).includes(old), 'kept: nothing proves they are ours');
});
test('a plain --check covers every installed agent', () => {
  const up = upstream(), h = home(), rel = relDir(h);
  ok(install(up, h, '--agent', 'claude-code,codex,devin', '--release', 'latest', '--apply'));
  assert.match(ok(install(rel, h, '--check')).stdout, /Agents: claude-code, codex, devin/);
  write(path.join(h, '.config/devin/config.json'), '{ // note\n}');
  const c = install(rel, h, '--check');
  assert.equal(c.status, 1); assert.match(c.stdout, /ISSUE.*\.config\/devin\/config\.json/);
});
test('a release that changes only a hook\'s timeout is applied', () => {
  const up = upstream(), h = home(), f = path.join(up, 'adapters/codex/hooks.json');
  ok(install(up, h, '--release', 'latest', '--apply'));
  write(f, read(f).replaceAll('"timeout": 10', '"timeout": 60')); write(path.join(up, 'VERSION'), '1.11.0\n');
  git(up, 'commit', '-qam', '1.11.0'); git(up, 'tag', 'v1.11.0');
  ok(install(up, h, '--release', 'latest', '--apply'));
  const text = read(path.join(h, '.codex/hooks.json'));
  assert.match(text, /"timeout": 60/); assert.doesNotMatch(text, /"timeout": 10\b/);
  assertOnly(h, relDir(h), '1.11.0');
});
test('a switch never sets up an agent nobody installed', () => {
  const up = upstream();
  for (const agent of ['pi', 'cursor']) {
    const h = tmp('rel-bare-');
    ok(install(up, h, '--agent', agent, '--apply'));
    if (agent === 'pi') { fs.rmSync(path.join(h, '.pi/agent/AGENTS.md')); write(path.join(h, '.pi/agent/AGENTS.md'), 'mine'); }
    const r = install(up, h, '--release', 'latest', '--apply');
    assert.equal(r.status, 1, agent); assert.match(r.stderr, /codex or pi or devin or cursor/);
    assert.ok(!fs.existsSync(path.join(h, '.claude')) && !fs.existsSync(path.join(h, '.codex')), agent);
  }
});

test('an agent with its own rules file is not left on another copy', () => {
  const up = upstream(), h = home(), old = path.join(tmp('rel-own-'), 'sys');
  git(path.dirname(old), 'clone', '-q', '-b', 'v1.8.0', up, old);
  ok(install(old, h, '--agent', 'claude-code,codex,opencode,antigravity', '--apply'));
  for (const f of ['.config/opencode/AGENTS.md', '.gemini/AGENTS.md']) { fs.rmSync(path.join(h, f)); write(path.join(h, f), 'my own rules'); }
  const stop = install(up, h, '--release', 'latest', '--apply');
  assert.equal(stop.status, 1); assert.match(stop.stderr, /opencode/); assert.match(stop.stderr, /antigravity/);
  ok(install(up, h, '--apply')); // the launcher now names another copy, so the deleted one is unknown
  fs.rmSync(old, { recursive: true });
  const r = ok(install(up, h, '--release', 'latest', '--apply')), c = install(relDir(h), h, '--check');
  assert.equal(c.status, 1);
  for (const f of ['.gemini/config/skills', '.config/opencode/plugins/skill-hint.ts', '.config/opencode/plugins/update-hint.ts']) {
    assert.match(r.stdout, new RegExp(`CHANGE BY HAND.*${f}.*${old}`)); assert.match(c.stdout, new RegExp(`ISSUE.*${f}.*${old}`));
  }
});
test('a plain --check is quiet in a healthy home with a single agent', () => {
  const up = upstream();
  for (const agent of ['claude-code', 'codex', 'opencode', 'pi', 'antigravity', 'devin', 'cursor']) {
    const h = tmp('rel-one-');
    ok(install(up, h, '--agent', agent, '--apply'));
    assert.match(ok(install(up, h, '--check')).stdout, new RegExp(`Agents: ${agent}\\n`));
  }
});
test('a changed hook setting is named as changed', () => {
  const up = upstream(), h = home(), f = path.join(h, '.codex/hooks.json');
  ok(install(up, h, '--apply'));
  write(f, read(f).replace('"timeout": 10', '"timeout": 30'));
  assert.match(install(up, h, '--check').stdout, /ISSUE.*hooks\.json.*1 hook entry missing, duplicated or changed/);
});

test('Codex with its own rules file and damaged hooks is still noticed', () => {
  const up = upstream(), h = home();
  ok(install(up, h, '--apply'));
  fs.rmSync(path.join(h, '.codex/AGENTS.md')); write(path.join(h, '.codex/AGENTS.md'), 'my own rules');
  for (const damage of [(f) => write(f, '{ broken'), (f) => fs.rmSync(f)]) {
    damage(path.join(h, '.codex/hooks.json'));
    const c = install(up, h, '--check');
    assert.equal(c.status, 1); assert.match(c.stdout, /ISSUE.*\.codex\/hooks\.json/);
    const r = install(up, h, '--release', 'latest', '--apply');
    assert.equal(r.status, 1); assert.match(r.stderr, /codex/);
  }
});
test('dead skill links are reported by what the install does with them', () => {
  const up = upstream(), h = home(), old = path.join(tmp('rel-dead-'), 'sys');
  fs.mkdirSync(path.join(h, '.claude/skills'), { recursive: true });
  fs.symlinkSync('/nowhere/skills/gstack-x', path.join(h, '.claude/skills/gstack-x'));
  const moved = ok(install(up, h, '--agent', 'claude-code', '--apply')).stdout;
  assert.match(moved, /gstack-x/); assert.doesNotMatch(moved, /CHANGE BY HAND/, 'it was just moved away');
  // OpenCode alone had links of its own, and their copy is gone. Installed with Claude Code, it gets no links there.
  const h2 = home();
  git(path.dirname(old), 'clone', '-q', '-b', 'v1.10.0', up, old);
  ok(install(old, h2, '--agent', 'opencode', '--apply'));
  ok(install(up, h2, '--agent', 'claude-code', '--apply'));
  fs.rmSync(old, { recursive: true });
  assert.match(ok(install(up, h2, '--agent', 'claude-code,opencode', '--apply')).stdout, /CHANGE BY HAND.*\.config\/opencode\/skills/);
});
