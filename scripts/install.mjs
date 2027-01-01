#!/usr/bin/env node
// Installer. Dry run by default. Usage:
//   install.mjs [--agent claude-code,codex (default)|opencode|pi|antigravity|all] [--apply] [--disable-conflicting] [--keep-gstack] [--home DIR]
//   install.mjs --release <vX.Y.Z|latest> [--agent ...] [--apply]   (run agents from that release, kept in ~/.engineering-system/release;
//                                        every agent already installed moves too, because they share that folder; an earlier tag rolls back)
//   install.mjs --check [--agent ...]   (read-only: report missing, stale or dangling entries; exit 1 if any)
//   install.mjs uninstall [--home DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { localVersion, remoteVersion, isNewer, updateCommand } from '../hooks/update-hint.mjs';

let ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PH = '${ENGINEERING_SYSTEM}';
const argv = process.argv.slice(2);
const uninstall = argv[0] === 'uninstall';
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const apply = argv.includes('--apply');
const check = argv.includes('--check');
const disableConflicting = argv.includes('--disable-conflicting');
const keepGstack = argv.includes('--keep-gstack');
const HOME = path.resolve(opt('--home', os.homedir()));
const BACKUP_ROOT = path.join(HOME, '.engineering-system-backup');
const ALL = ['claude-code', 'codex', 'opencode', 'pi', 'antigravity', 'devin', 'cursor'];

if (argv.includes('--help') || argv.includes('-h')) {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 7).join('\n').replace(/^\/\/ ?/gm, ''));
  process.exit(0);
}

const lst = (p) => { try { return fs.lstatSync(p); } catch { return null; } };
const rel = (p) => path.relative(HOME, p);
const resolvePh = (s) => s.split(PH).join(ROOT);
const list = (d) => { try { return fs.readdirSync(d).sort(); } catch { return []; } };

// ---------- uninstall ----------
function runUninstall() {
  // Every install with changes writes its own backup. Unwind all of them, newest first, so that
  // installing twice (e.g. after an update) still uninstalls back to the original state.
  const stamps = list(BACKUP_ROOT).filter((d) => !d.startsWith('restored-') && fs.existsSync(path.join(BACKUP_ROOT, d, 'manifest.json')));
  if (!stamps.length) { console.error('no backup found in ' + BACKUP_ROOT); process.exit(1); }
  for (const stamp of [...stamps].sort().reverse()) {
    const dir = path.join(BACKUP_ROOT, stamp);
    const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    console.log(`${apply ? 'Restoring' : 'Would restore'} backup ${stamp}`);
    const act = (msg, fn) => { console.log('  ' + msg); if (apply) fn(); };
    for (const p of m.created) act(`remove ${p}`, () => fs.rmSync(path.join(HOME, p), { recursive: true, force: true }));
    for (const p of m.backedUp) act(`restore ${p}`, () => {
      const dst = path.join(HOME, p);
      fs.rmSync(dst, { recursive: true, force: true });
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      const src = path.join(dir, 'files', p);
      if (lst(src).isSymbolicLink()) fs.symlinkSync(fs.readlinkSync(src), dst); // cpSync fails on a dangling link
      else fs.cpSync(src, dst, { recursive: true, verbatimSymlinks: true, preserveTimestamps: true });
    });
    for (const { from, to } of m.moved) if (!lst(path.join(dir, 'moved', to))) console.log(`  leave ${from}: the backup has no copy of it`); else act(`move back ${from}`, () => { fs.mkdirSync(path.dirname(path.join(HOME, from)), { recursive: true }); fs.rmSync(path.join(HOME, from), { recursive: true, force: true }); fs.renameSync(path.join(dir, 'moved', to), path.join(HOME, from)); });
    for (const d of [...m.createdDirs].reverse()) act(`remove empty dir ${d}`, () => { try { fs.rmdirSync(path.join(HOME, d)); } catch { /* not empty: leave */ } });
    // Keep the backup (never delete owner data) but mark it so a later uninstall skips it.
    if (apply) fs.renameSync(dir, path.join(BACKUP_ROOT, `restored-${stamp}`));
  }
  if (!apply) console.log('Dry run. Re-run with --apply.');
  process.exit(0);
}
if (uninstall) runUninstall();

// ---------- copies of this system ----------
// Entries are ours when they point into a copy of this system: this one, the one the launchers point at (it may have been
// moved or deleted since), or any folder that looks like one. So a switch replaces them instead of adding a second set.
const linkOf = (p) => { try { return fs.readlinkSync(p); } catch { return null; } };
const previousRoot = linkOf(path.join(HOME, '.engineering-system/bin/workspace'))?.replace(/\/scripts\/workspace\.mjs$/, '');
const isSystemRoot = (r) => r === ROOT || r === previousRoot || ['core/AGENTS.md', 'scripts/install.mjs', 'adapters'].every((f) => fs.existsSync(path.join(r, f)));
// The copy a path such as <copy>/skills/<name> belongs to, or null.
function ownerOf(p, inner) {
  const root = p?.match(new RegExp(`^(/.*)/${inner}$`))?.[1];
  return root && isSystemRoot(root) ? root : null;
}
const IMPORT = 'core/AGENTS\\.md', HOOK = 'hooks/[\\w-]+\\.mjs';
const importRoot = (line) => (line.trim().startsWith('@') ? ownerOf(line.trim().slice(1).replace(/^~(?=\/)/, HOME), IMPORT) : null);
const RELEASE = path.join(lst(HOME) ? fs.realpathSync(HOME) : HOME, '.engineering-system/release');
// Hooks no release installs any more, whose file stays in the repo for another use (the OpenCode plugin imports this one).
const RETIRED_HOOKS = new Set(['skill-hint.mjs']);
// A copy's hooks folder may also hold a hook the owner wrote, so an existing file is ours only when that copy installs it.
function hookRoot(h) {
  const file = typeof h?.command === 'string' && h.command.startsWith('node ') ? h.command.slice(5) : null, root = ownerOf(file, HOOK);
  if (!root || root === RELEASE || !fs.existsSync(file) || RETIRED_HOOKS.has(path.basename(file))) return root;
  const shipped = ['claude-code/settings.hooks.json', 'codex/hooks.json', 'devin/config.hooks.json'].some((f) => {
    try { return fs.readFileSync(path.join(root, 'adapters', f), 'utf8').includes(`/hooks/${path.basename(file)}`); } catch { return false; }
  });
  return shipped ? root : null;
}

const RULES = { codex: '.codex/AGENTS.md', opencode: '.config/opencode/AGENTS.md', pi: '.pi/agent/AGENTS.md', antigravity: '.gemini/AGENTS.md', devin: '.config/devin/AGENTS.md' };
function claudeRules() { try { return fs.readFileSync(path.join(HOME, '.claude/CLAUDE.md'), 'utf8').split('\n'); } catch { return []; } }
function installedAgents() {
  // Cursor has no file of its own: it reads the shared skills folder.
  const shared = list(path.join(HOME, '.agents/skills')).some((n) => ownerOf(linkOf(path.join(HOME, '.agents/skills', n)), 'skills/[^/]+'));
  return ALL.filter((a) => (a === 'claude-code' ? claudeRules().some(importRoot) : a === 'cursor' ? shared && fs.existsSync(path.join(HOME, '.cursor')) : ownerOf(linkOf(path.join(HOME, RULES[a])), IMPORT)));
}

const HOOK_FILES = { 'claude-code': '.claude/settings.json', codex: '.codex/hooks.json', devin: '.config/devin/config.json' };
function hookCommands(file) {
  let hooks; try { hooks = JSON.parse(fs.readFileSync(path.join(HOME, file), 'utf8')).hooks; } catch { return []; }
  return Object.values(hooks ?? {}).flatMap((groups) => (Array.isArray(groups) ? groups : [])).flatMap((g) => (Array.isArray(g?.hooks) ? g.hooks : []));
}
const SKILL_DIRS = { '.claude/skills': ['claude-code'], '.gemini/config/skills': ['antigravity'], '.agents/skills': ['codex', 'pi', 'devin', 'cursor'], '.config/opencode/skills': ['opencode'] };
// OpenCode's plugins are copies with the path of our hooks written into them.
const pluginHooks = () => ['skill-hint.ts', 'update-hint.ts'].flatMap((n) => {
  const file = `.config/opencode/plugins/${n}`;
  try { return [...fs.readFileSync(path.join(HOME, file), 'utf8').matchAll(/ from "(\/[^"]+\/hooks\/[\w-]+\.mjs)"/g)].map((m) => ({ file, hook: m[1] })); } catch { return []; }
});
// Agents that load our hooks or skills although their rules file is the owner's own, so installedAgents() cannot see them.
// Each entry lists the agents it could be: several read the shared skills folder.
function missedAgents(covered) {
  const byHook = Object.keys(HOOK_FILES).filter((a) => !covered.includes(a) && hookCommands(HOOK_FILES[a]).some(hookRoot));
  if (!covered.includes('opencode') && pluginHooks().some((p) => ownerOf(p.hook, HOOK))) byHook.push('opencode');
  // Codex may keep our reviewer although its hooks file is damaged or gone, and would then run without the guard.
  let reviewer = ''; try { reviewer = fs.readFileSync(path.join(HOME, '.codex/agents/reviewer.toml'), 'utf8'); } catch { /* none */ }
  if (![...covered, ...byHook].includes('codex') && reviewer.includes('You review changes you did not write')) byHook.push('codex');
  const bySkill = Object.entries(SKILL_DIRS).filter(([d, as]) => !as.some((a) => covered.includes(a) || byHook.includes(a)) && list(path.join(HOME, d)).some((n) => ownerOf(linkOf(path.join(HOME, d, n)), 'skills/[^/]+'))).map(([, as]) => as);
  return [...byHook.map((a) => [a]), ...bySkill];
}

// Rules, hooks and skills whose file is gone, left by a copy that was deleted. Nothing proves they were ours (the disk may just be
// unmounted), so they are kept and reported, for every agent.
function brokenEntries(covered) {
  const missing = (f) => !!f && !fs.existsSync(f);
  const out = claudeRules().filter((l) => /^\s*@(~|\/).*\/core\/AGENTS\.md\s*$/.test(l) && !importRoot(l) && missing(l.trim().slice(1).replace(/^~(?=\/)/, HOME)))
    .map((l) => ({ agent: 'claude-code', file: '.claude/CLAUDE.md', detail: `imports rules from a missing file: ${l.trim()} (delete the line)` }));
  for (const [agent, file] of Object.entries(RULES)) {
    const t = linkOf(path.join(HOME, file));
    if (!covered.includes(agent) && t?.endsWith('/core/AGENTS.md') && missing(path.resolve(path.dirname(path.join(HOME, file)), t))) out.push({ agent, file, detail: `links to a missing file: ${t} (install with --agent ${agent}, or delete the link)` });
  }
  for (const [agent, file] of Object.entries(HOOK_FILES)) for (const h of hookCommands(file)) {
    const f = typeof h?.command === 'string' ? h.command.match(/^node (\/.*\/hooks\/[\w-]+\.mjs)$/)?.[1] : null;
    if (missing(f) && !hookRoot(h)) out.push({ agent, file, detail: `runs a hook that is missing: ${h.command} (delete the entry)` });
  }
  if (!covered.includes('opencode')) for (const { file, hook } of pluginHooks()) if (missing(hook) && !ownerOf(hook, HOOK)) out.push({ agent: 'opencode', file, detail: `loads a missing file: ${hook} (install with --agent opencode, or delete the plugin)` });
  for (const [dir, as] of Object.entries(SKILL_DIRS)) {
    const used = as.some((a) => covered.includes(a));
    if (check && used) continue; // runCheck lists these one by one
    const handled = (n) => ops.some((op) => op.path === path.join(HOME, dir, n)) || moves.some((m) => m.dir === dir && m.name === n);
    const dead = list(path.join(HOME, dir)).filter((n) => !handled(n)).map((n) => linkOf(path.join(HOME, dir, n)))
      .filter((t) => /^\/.*\/skills\/[^/]+$/.test(t ?? '') && missing(t) && !ownerOf(t, 'skills/[^/]+'));
    if (dead.length) out.push({ agent: as[0], file: dir, detail: `has ${dead.length} link(s) to missing files, such as ${dead[0]} (delete them)` });
  }
  return out;
}

// ---------- release ----------
// Agents run from a separate clone, so an unfinished edit in a development checkout never reaches them. Its path stays
// the same across releases, so links and hook commands do too.
const parseAgents = (a) => { const l = a === 'all' ? ALL : String(a).split(','); for (const x of l) if (!ALL.includes(x)) { console.error('unknown agent ' + x); process.exit(2); } return l; };
let agents = parseAgents(opt('--agent', 'claude-code,codex'));
// Without --agent, check the agents in use: skipping one could call a half-finished switch healthy, and checking one that was
// never installed raises false alarms. When only the shared skills folder is known to be in use, Cursor's check covers just that.
if (check && !argv.includes('--agent')) {
  const installed = installedAgents(), used = [...installed, ...missedAgents(installed).map((c) => c.at(-1))];
  if (used.length) agents = ALL.filter((a) => used.includes(a));
}
if (argv.includes('--release')) useRelease(String(opt('--release') ?? ''));

function useRelease(wanted) {
  const fail = (msg) => { console.error(msg); process.exit(1); };
  // Git's own variables, set when a git hook calls this, would redirect these commands to another repo.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  const git = (...args) => {
    const r = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'advice.detachedHead=false', ...args], { encoding: 'utf8', env, timeout: 120_000 });
    if (r.status !== 0) fail(`git ${args.filter((a) => !a.startsWith('/')).join(' ')} failed: ${(r.stderr || r.error?.message || '').trim()}`);
    return r.stdout.trim();
  };
  if (check) fail('--release and --check do not combine: run --check on its own');
  if (wanted !== 'latest' && !/^v\d+\.\d+\.\d+$/.test(wanted)) fail(`--release needs a tag such as v1.1.0, or latest (got "${wanted}")`);
  // Git looks in parent folders when a folder is not a repo of its own, and could then act on the owner's repo.
  const ownRepo = (d) => { const r = spawnSync('git', ['-C', d, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', env }); return r.status === 0 && r.stdout.trim() === fs.realpathSync(d); };
  const dir = RELEASE, exists = !!lst(dir);
  if (!exists && !ownRepo(ROOT)) fail(`${ROOT} is not a git clone, so there is no origin to download a release from`);
  if (exists && (!fs.existsSync(dir) || !ownRepo(dir))) fail(`${dir} exists but is not a release clone. Move it away first.`);
  const url = git('-C', exists ? dir : ROOT, 'remote', 'get-url', 'origin');
  const tags = git('ls-remote', '--tags', '--refs', '--', url).split('\n').map((l) => l.split('refs/tags/')[1]).filter((t) => /^v\d+\.\d+\.\d+$/.test(t ?? ''));
  const tag = wanted === 'latest' ? tags.reduce((a, b) => (!a || isNewer(b.slice(1), a.slice(1)) ? b : a), null) : wanted;
  if (!tag || !tags.includes(tag)) fail(`no release ${wanted} at ${url}`);
  const mine = localVersion(ROOT);
  if (exists && isNewer(localVersion(dir), mine)) fail(`the installed release v${localVersion(dir)} is newer than this installer (v${mine}). Run: node ${[path.join(dir, 'scripts/install.mjs'), ...argv].map((a) => `'${a.replaceAll("'", `'\\''`)}'`).join(' ')}`);
  if (exists && git('-C', dir, 'status', '--porcelain')) fail(`${dir} has local changes. Releases are not edited: move your edits elsewhere. If you made none, an earlier run was interrupted: move the folder away and run this again.`);
  // Every installed agent shares the folder, so all of them move, not only the named ones.
  const installed = installedAgents(), named = argv.includes('--agent') ? agents : [], found = ALL.filter((a) => installed.includes(a) || named.includes(a));
  const missed = missedAgents(found);
  if (missed.length) fail(`${missed.map((c) => c.join(' or ')).join(', ')} still uses this system's hooks or skills, but its rules file is not ours. Name the agents you use with --agent to move them too, for example --agent ${missed.map((c) => c[0]).join(',')} (this replaces an agent's rules file, with a backup; Claude Code only gets an import line).`);
  if (found.length) agents = found; // otherwise a first install, of the default agents
  console.log(`Release ${tag} -> ${dir}   (now: ${exists ? 'v' + localVersion(dir) : 'none'})`);
  if (!apply) { console.log(`Agents: ${agents.join(', ')}\nDry run. Nothing was downloaded or changed. Re-run with --apply.`); process.exit(0); }
  if (!exists) {
    // Built beside its final place and renamed, so an interrupted download never looks like a release.
    fs.mkdirSync(path.dirname(dir), { recursive: true });
    const part = fs.mkdtempSync(dir + '-part-');
    process.on('exit', () => fs.rmSync(part, { recursive: true, force: true }));
    git('clone', '-q', '--no-local', '--no-checkout', '--', url, part);
    git('-C', part, 'checkout', '-q', '--detach', `refs/tags/${tag}`);
    fs.renameSync(part, dir);
    for (const n of list(path.dirname(dir))) if (n.startsWith('release-part-')) fs.rmSync(path.join(path.dirname(dir), n), { recursive: true, force: true }); // from a killed run
  } else {
    git('-C', dir, 'fetch', '-q', 'origin', `refs/tags/${tag}:refs/tags/${tag}`); // fails when a published tag was moved
    git('-C', dir, 'checkout', '-q', '--detach', `refs/tags/${tag}`);
  }
  // The newer of the two installers does the work: an older one cannot clean up after a newer release.
  if (isNewer(tag.slice(1), mine)) {
    const pass = argv.filter((a, i) => a !== '--release' && argv[i - 1] !== '--release' && a !== '--agent' && argv[i - 1] !== '--agent');
    const r = spawnSync(process.execPath, [path.join(dir, 'scripts/install.mjs'), ...pass, '--agent', agents.join(',')], { stdio: 'inherit', env });
    process.exit(r.status ?? 1);
  }
  ROOT = dir;
}
const systemSkills = list(path.join(ROOT, 'skills'));

// ---------- plan ----------
const ops = []; // {kind, path, ...}
const moves = [];
const keeps = [];

const GSTACK = ['review', 'ship', 'investigate', 'spec', 'land-and-deploy', 'qa', 'qa-only', 'health', 'retro', 'careful', 'guard', 'freeze', 'unfreeze', 'context-save', 'context-restore', 'document-release', 'document-generate', 'founder-gate', 'strategy-review', 'learn', '_gstack-command'];
const GSTACK_RE = /^(plan-|mvp-|idea-)/;
const isGstackProcess = (n) => GSTACK.includes(n) || GSTACK_RE.test(n);

if (disableConflicting) {
  for (const n of list(path.join(HOME, '.agents/skills'))) (systemSkills.includes(n) ? keeps : moves).push({ dir: '.agents/skills', name: n, why: systemSkills.includes(n) ? 'system skill' : 'not a system skill' });
  for (const d of ['.claude/skills', '.codex/skills']) {
    for (const n of list(path.join(HOME, d))) {
      const base = d === '.codex/skills' && n.startsWith('gstack-') ? n.slice(7) : n;
      const hit = isGstackProcess(base) && !systemSkills.includes(n);
      (hit ? moves : keeps).push({ dir: d, name: n, why: hit ? 'gstack process skill' : 'kept' });
    }
  }
}

// gstack skills are removed by default (moved to backup, never deleted); --keep-gstack opts out.
// Detection: name prefix gstack(-) or the "(gstack)" tag gstack writes into SKILL.md descriptions
// (unprefixed installs like .claude/skills/careful carry it). Only $HOME agent dirs are scanned.
const GSTACK_DIRS = ['.claude/skills', '.codex/skills', '.agents/skills', '.config/opencode/skills', '.gemini/config/skills', '.cursor/skills'];
const GSTACK_NAME = /^gstack(-|$)/;
const isGstackSkill = (dir, n) => {
  if (systemSkills.includes(n)) return false;
  if (GSTACK_NAME.test(n)) return true;
  try {
    return /\(gstack\)/.test(fs.readFileSync(path.join(HOME, dir, n, 'SKILL.md'), 'utf8').slice(0, 4096));
  } catch { return false; }
};
if (!keepGstack) {
  const seenMove = new Set(moves.map((m) => `${m.dir}/${m.name}`));
  for (const d of GSTACK_DIRS) {
    for (const n of list(path.join(HOME, d))) {
      if (seenMove.has(`${d}/${n}`) || !isGstackSkill(d, n)) continue;
      seenMove.add(`${d}/${n}`);
      moves.push({ dir: d, name: n, why: 'gstack skill' });
    }
  }
  // A skill the --disable-conflicting pass kept can still be a gstack skill: don't print it as KEEP.
  for (let i = keeps.length - 1; i >= 0; i--) if (seenMove.has(`${keeps[i].dir}/${keeps[i].name}`)) keeps.splice(i, 1);
}

const symlink = (target, p) => ops.push({ kind: 'symlink', path: p, target });
const copy = (src, p) => ops.push({ kind: 'copy', path: p, content: resolvePh(fs.readFileSync(src, 'utf8')) });
const mergeHooks = (src, p) => ops.push({ kind: 'merge-hooks', path: p, hooks: JSON.parse(resolvePh(fs.readFileSync(src, 'utf8'))).hooks });
// Links every file or folder in ROOT/<from> into HOME/<dir>, and prunes links this system made for names it no longer has.
const linkAll = (from, dir, names = list(path.join(ROOT, from))) => {
  for (const n of names) symlink(path.join(ROOT, from, n), path.join(HOME, dir, n));
  for (const n of list(path.join(HOME, dir))) {
    const p = path.join(HOME, dir, n), t = linkOf(p), root = ownerOf(t, `${from}/[^/]+`);
    if (!names.includes(n) && root && (root !== ROOT || !fs.existsSync(t))) ops.push({ kind: 'prune', path: p });
  }
};
const skillLinks = (dir) => linkAll('skills', dir);
// shortcut: a copied agent or plugin file that an older release lacks stays behind, prune copies once a release removes one.
const copyDir = (srcDir, dstDir, ext) => { for (const f of list(srcDir).filter((x) => x.endsWith(ext))) copy(path.join(srcDir, f), path.join(dstDir, f)); };
const A = (n) => path.join(ROOT, 'adapters', n);

const sharedSkills = new Set();
for (const a of agents) {
  if (a === 'claude-code') {
    ops.push({ kind: 'import-line', path: path.join(HOME, '.claude/CLAUDE.md'), line: resolvePh(fs.readFileSync(A('claude-code/CLAUDE.md.template'), 'utf8')).trim() });
    skillLinks('.claude/skills');
    linkAll('agents', '.claude/agents');
    mergeHooks(A('claude-code/settings.hooks.json'), path.join(HOME, '.claude/settings.json'));
  } else if (a === 'codex') {
    symlink(path.join(ROOT, 'core/AGENTS.md'), path.join(HOME, '.codex/AGENTS.md'));
    sharedSkills.add('codex');
    copyDir(A('codex/agents'), path.join(HOME, '.codex/agents'), '.toml');
    mergeHooks(A('codex/hooks.json'), path.join(HOME, '.codex/hooks.json'));
  } else if (a === 'opencode') {
    symlink(path.join(ROOT, 'core/AGENTS.md'), path.join(HOME, '.config/opencode/AGENTS.md'));
    copyDir(A('opencode/agents'), path.join(HOME, '.config/opencode/agents'), '.md');
    copy(A('opencode/plugins/skill-hint.ts'), path.join(HOME, '.config/opencode/plugins/skill-hint.ts'));
    copy(A('opencode/plugins/update-hint.ts'), path.join(HOME, '.config/opencode/plugins/update-hint.ts'));
    // engineering-guard.ts stays in adapters/ (experimental) and is not installed; use permission.bash deny rules.
  } else if (a === 'pi') {
    symlink(path.join(ROOT, 'core/AGENTS.md'), path.join(HOME, '.pi/agent/AGENTS.md'));
    sharedSkills.add('pi');
    // Tier: rules and skills only. The generated agents/extension stay in adapters/ (experimental) and are not installed.
  } else if (a === 'antigravity') {
    // Documented paths: ~/.gemini/AGENTS.md (always on) and ~/.gemini/config/skills/<name>/SKILL.md. Tier: rules and skills only, no hooks.
    symlink(path.join(ROOT, 'core/AGENTS.md'), path.join(HOME, '.gemini/AGENTS.md'));
    skillLinks('.gemini/config/skills');
  } else if (a === 'devin') {
    // Devin CLI: global rules at ~/.config/devin/AGENTS.md, skills via ~/.agents/skills (shared),
    // hooks merged into ~/.config/devin/config.json under "hooks" (only update-hint; it emits
    // Devin's JSON additionalContext format — the other hooks' plain stdout is not injected).
    symlink(path.join(ROOT, 'core/AGENTS.md'), path.join(HOME, '.config/devin/AGENTS.md'));
    sharedSkills.add('devin');
    mergeHooks(A('devin/config.hooks.json'), path.join(HOME, '.config/devin/config.json'));
  } else if (a === 'cursor') {
    // Cursor desktop/CLI: user skills at ~/.agents/skills (shared, already covered) — Cursor also
    // reads ~/.cursor/skills, but one canonical copy avoids duplicates. User rules live only in the
    // app's settings UI (no filesystem location); project rules are .cursor/rules/*.mdc per repo.
    sharedSkills.add('cursor');
  }
}
// Skill placement: Codex and Pi read ~/.agents/skills; Claude Code reads ~/.claude/skills (and not ~/.agents/skills);
// OpenCode reads both, so it gets no directory of its own unless it is the only target.
const opencodeOwnDir = agents.includes('opencode') && !sharedSkills.size && !agents.includes('claude-code');
if (sharedSkills.size) skillLinks('.agents/skills');
if (opencodeOwnDir) skillLinks('.config/opencode/skills');
// When OpenCode gets skills from the shared/claude dirs, any system-skill links left in its
// own dir are duplicates from an earlier OpenCode-only install: prune them (and dangling ones).
if (agents.includes('opencode') && !opencodeOwnDir) {
  const dir = path.join(HOME, '.config/opencode/skills');
  for (const n of list(dir)) {
    const p = path.join(dir, n), cur = lst(p);
    if (cur?.isSymbolicLink() && ownerOf(linkOf(p), 'skills/[^/]+')) ops.push({ kind: 'prune', path: p });
  }
}
// Portable launchers, so skills can call these from any repo. `learn` was retired in 1.3.0: it stays listed so that its
// old link is removed.
for (const n of ['workspace', 'learn', 'browser', 'second-opinion']) {
  const target = path.join(ROOT, 'scripts', `${n}.mjs`), p = path.join(HOME, '.engineering-system/bin', n);
  if (fs.existsSync(target)) symlink(target, p); else if (lst(p)) ops.push({ kind: 'prune', path: p });
}

// OpenCode's own config may name a skills folder. It is the owner's file, so a wrong folder is reported, not edited.
const strayFolders = agents.includes('opencode') ? ['opencode.jsonc', 'opencode.json'].flatMap((f) => {
  let text = ''; try { text = fs.readFileSync(path.join(HOME, '.config/opencode', f), 'utf8'); } catch { return []; }
  return [...text.matchAll(/"(\/[^"\n]+)\/skills\/?"/g)].filter((m) => m[1] !== ROOT && isSystemRoot(m[1])).map((m) => ({ file: `.config/opencode/${f}`, detail: `loads skills from another copy: ${m[1]}/skills (change it to ${ROOT}/skills)` }));
}) : [];
// A hook in another copy that the copy does not install may be the owner's, so it is kept and reported.
const strayHooks = agents.filter((a) => HOOK_FILES[a]).flatMap((a) => hookCommands(HOOK_FILES[a]).filter((h) => {
  const root = typeof h?.command === 'string' && h.command.startsWith('node ') ? ownerOf(h.command.slice(5), HOOK) : null;
  return root && root !== ROOT && !hookRoot(h);
}).map((h) => ({ agent: a, file: HOOK_FILES[a], detail: `runs a hook from another copy: ${h.command} (delete the entry, or move the file elsewhere if it is yours)` }))).concat(brokenEntries(agents));

// ---------- check ----------
if (check) await runCheck();

function agentOf(p) {
  const r = rel(p);
  if (r.startsWith('.claude')) return 'claude-code';
  if (r.startsWith('.codex')) return 'codex';
  if (r.startsWith('.config/opencode')) return 'opencode';
  if (r.startsWith('.pi')) return 'pi';
  if (r.startsWith('.gemini')) return 'antigravity';
  if (r.startsWith('.config/devin')) return 'devin';
  if (r.startsWith('.cursor')) return 'cursor';
  if (r.startsWith('.agents')) return 'shared';
  return 'shared';
}

// Adds our hook entries to `hooks`, first dropping our own older copies (another copy of the system, a hook this release
// lacks, an older matcher or timeout), so nothing runs twice. Returns how many entries were not already in place exactly once.
// Values of an unexpected shape are the owner's and pass through. `removed` collects the commands dropped.
function mergeHookEntries(hooks, ours, removed = []) {
  let changed = 0;
  const hooksIn = (g) => (Array.isArray(g?.hooks) ? g.hooks : []), groupsIn = (ev) => (Array.isArray(hooks[ev]) ? hooks[ev] : []);
  const without = (g, drop) => ({ ...g, hooks: g.hooks.filter((h) => !drop(h)) });
  for (const ev of Object.keys(hooks)) {
    const stale = (g, h) => hookRoot(h) && !(ours[ev] ?? []).some((e) => e.matcher === g.matcher && e.hooks.some((x) => x.command === h.command));
    const gone = groupsIn(ev).flatMap((g) => hooksIn(g).filter((h) => stale(g, h)).map((h) => h.command));
    if (!gone.length) continue;
    changed += gone.length; removed.push(...gone);
    hooks[ev] = hooks[ev].map((g) => (hooksIn(g).some((h) => stale(g, h)) ? without(g, (h) => stale(g, h)) : g)).filter((g) => g?.hooks?.length !== 0);
    if (!hooks[ev].length) delete hooks[ev];
  }
  for (const [ev, entries] of Object.entries(ours)) {
    for (const e of entries) {
      const mine = new Set(e.hooks.map((h) => h.command));
      const has = (g) => g?.matcher === e.matcher && hooksIn(g).some((h) => mine.has(h?.command));
      const found = groupsIn(ev).filter(has);
      const current = found.flatMap((g) => g.hooks).filter((h) => mine.has(h?.command));
      if (current.length === mine.size && e.hooks.every((h) => current.some((c) => isDeepStrictEqual(c, h)))) continue;
      const rest = groupsIn(ev).map((g) => (has(g) ? without(g, (h) => mine.has(h?.command)) : g)).filter((g) => g?.hooks?.length !== 0);
      hooks[ev] = [...rest, e];
      changed++;
    }
  }
  return changed;
}

// The parsed settings, or null when our hooks cannot be merged into them without losing what is there.
function readSettings(op) {
  if (!lst(op.path)) return { hooks: {} };
  const isMap = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
  let cur; try { cur = JSON.parse(fs.readFileSync(op.path, 'utf8')); } catch { return null; }
  if (!isMap(cur) || !isMap(cur.hooks ??= {})) return null;
  return Object.keys(op.hooks).every((ev) => Array.isArray(cur.hooks[ev] ?? [])) ? cur : null;
}

function hookCountToAdd(op) {
  const cur = readSettings(op);
  return cur ? mergeHookEntries(cur.hooks, op.hooks) : 'unreadable';
}

async function runCheck() {
  const remote = await remoteVersion().catch(() => null);
  const local = localVersion(ROOT);
  const ver = `v${local ?? '?'}${isNewer(remote?.version, local) ? ` (v${remote.version} available — update: ${updateCommand(ROOT)})` : ''}`;
  const groups = new Map();
  const add = (agent, ok, label, detail) => { if (!groups.has(agent)) groups.set(agent, []); groups.get(agent).push({ ok, label, detail }); };
  const seen = new Set();
  let issues = 0;
  const issue = (agent, label, detail) => { issues++; add(agent, false, label, detail); };
  for (const s of strayFolders) issue('opencode', s.file, s.detail);
  for (const s of strayHooks) issue(s.agent, s.file, s.detail);
  for (const m of moves) issue(agentOf(path.join(HOME, m.dir, m.name)), `${m.dir}/${m.name}`, `${m.why} (would move to backup)`);
  for (const op of ops) {
    const p = op.path, r = rel(p), cur = lst(p), agent = agentOf(p), seenPath = p;
    seen.add(seenPath);
    if (op.kind === 'prune') { issue(agent, r, 'stale system skill link (would prune)'); continue; }
    if (op.kind === 'symlink') {
      if (!cur) { issue(agent, r, `missing link -> ${op.target}`); continue; }
      if (!cur.isSymbolicLink()) { issue(agent, r, `not a symlink (expected -> ${op.target})`); continue; }
      const t = fs.readlinkSync(p);
      if (t !== op.target) issue(agent, r, `stale link -> ${t} (expected ${op.target})`);
      else if (!fs.existsSync(p)) issue(agent, r, `dangling link -> ${t}`);
      else add(agent, true, r, 'ok');
    } else if (op.kind === 'copy') {
      if (!cur) issue(agent, r, 'missing file');
      else if (cur.isSymbolicLink() || fs.readFileSync(p, 'utf8') !== op.content) issue(agent, r, 'stale file');
      else add(agent, true, r, 'ok');
    } else if (op.kind === 'import-line') {
      const text = cur ? fs.readFileSync(p, 'utf8') : '';
      const found = text.split('\n').filter(importRoot);
      if (found.length === 1 && found[0].trim() === op.line) add(agent, true, r, 'import present');
      else issue(agent, r, found.length ? 'imports the rules from another copy, or twice' : 'missing import line');
    } else if (op.kind === 'merge-hooks') {
      const n = hookCountToAdd(op);
      if (n === 'unreadable') issue(agent, r, 'not valid JSON, or its hooks have an unexpected shape');
      else if (n) issue(agent, r, `${n} hook entr${n > 1 ? 'ies' : 'y'} missing, duplicated or changed`);
      else add(agent, true, r, 'hooks present');
    }
  }
  // Report dangling links anywhere under managed skill dirs, including ones we do not own.
  for (const a of agents) {
    const dirs = {
      'claude-code': ['.claude/skills', '.claude/agents'],
      codex: ['.codex/agents'],
      opencode: ['.config/opencode/skills', '.config/opencode/agents'],
      pi: ['.pi/agent/agents'],
      antigravity: ['.gemini/config/skills'],
      devin: ['.config/devin'],
      cursor: ['.cursor/skills'],
    }[a] ?? [];
    if (a === 'codex' || a === 'antigravity' || a === 'pi' || a === 'opencode' || a === 'devin' || a === 'cursor') dirs.push('.agents/skills');
    for (const d of dirs) for (const n of list(path.join(HOME, d))) {
      const p = path.join(HOME, d, n);
      if (seen.has(p)) continue;
      const cur = lst(p);
      if (!cur?.isSymbolicLink()) continue;
      const t = fs.readlinkSync(p), abs = path.resolve(path.dirname(p), t);
      if (!fs.existsSync(p)) { seen.add(p); issue('shared', rel(p), `dangling link -> ${t}`); }
      else if (abs === ROOT || abs.startsWith(ROOT + path.sep) || ownerOf(abs, '(?:skills|agents)/[^/]+')) { seen.add(p); issue('shared', rel(p), `unexpected link -> ${t}`); }
    }
  }
  console.log(`CHECK ONLY: no files will be changed. Home: ${HOME}   Version: ${ver}`);
  console.log(`Agents: ${agents.join(', ')}\n`);
  const order = [...ALL, 'shared'];
  let okCount = 0;
  for (const a of order) {
    const rows = groups.get(a);
    if (!rows) continue;
    rows.sort((x, y) => (x.label < y.label ? -1 : x.label > y.label ? 1 : 0));
    console.log(`${a}:`);
    for (const r of rows) { if (r.ok) okCount++; console.log(`  ${r.ok ? 'ok     ' : 'ISSUE  '} ${r.label}  (${r.detail})`); }
  }
  console.log(issues ? `\ncheck found ${issues} issue(s) across ${agents.length} agent(s).` : `\ncheck passed: ${okCount} item(s) current.`);
  process.exit(issues ? 1 : 0);
}

// ---------- execute ----------
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const BDIR = path.join(BACKUP_ROOT, stamp);
const manifest = { version: 1, home: HOME, created: [], backedUp: [], moved: [], createdDirs: [] };
const say = (s) => console.log(s);

function ensureDir(d) {
  const missing = [];
  for (let p = d; p !== HOME && !lst(p) && p !== path.dirname(p); p = path.dirname(p)) missing.push(p);
  for (const p of missing.reverse()) { if (apply) fs.mkdirSync(p); manifest.createdDirs.push(rel(p)); }
}
const backedUp = new Set();
function backup(p) {
  const r = rel(p);
  if (backedUp.has(r) || !lst(p)) return;
  backedUp.add(r);
  if (apply) { const dst = path.join(BDIR, 'files', r); fs.mkdirSync(path.dirname(dst), { recursive: true }); 
    // cpSync fails on a dangling symlink, so copy a symlink as a symlink.
    if (lst(p).isSymbolicLink()) fs.symlinkSync(fs.readlinkSync(p), dst);
    else fs.cpSync(p, dst, { recursive: true, verbatimSymlinks: true, preserveTimestamps: true });
  }
  manifest.backedUp.push(r);
}
// Also runs on a crash, so a half-finished install can still be undone.
function writeManifest() {
  if (!apply || !(manifest.backedUp.length || manifest.created.length || manifest.moved.length)) return false;
  fs.mkdirSync(BDIR, { recursive: true });
  fs.writeFileSync(path.join(BDIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return true;
}
process.on('exit', writeManifest);
const skipped = [];
function createdOrBackup(p) { if (lst(p)) backup(p); else manifest.created.push(rel(p)); }

say(`${apply ? 'Installing' : 'DRY RUN. Nothing will be changed.'} Home: ${HOME}   Version: v${localVersion(ROOT) ?? '?'}`);
say(`Agents: ${agents.join(', ')}   System: ${ROOT}\n`);

if (disableConflicting) {
  say('Kept:');
  for (const k of keeps) say(`  KEEP ${k.dir}/${k.name}  (${k.why})`);
  say('');
}
if (moves.length) {
  say('Skills moved to the backup folder (never deleted):');
  for (const m of moves) say(`  MOVE ${m.dir}/${m.name}  (${m.why})`);
  say('');
  for (const m of moves) {
    const from = path.join(HOME, m.dir, m.name);
    const to = `${m.dir.replace(/\//g, '_')}__${m.name}`;
    if (apply) { fs.mkdirSync(path.join(BDIR, 'moved'), { recursive: true }); fs.renameSync(from, path.join(BDIR, 'moved', to)); }
    manifest.moved.push({ from: rel(from), to }); // only once moved: undo clears `from` before bringing the copy back
  }
}

for (const op of ops) {
  const p = op.path;
  if (op.kind === 'prune') {
    say(`  prune   ${rel(p)} (stale system skill link, backed up)`);
    backup(p);
    if (apply) fs.rmSync(p, { force: true });
  } else if (op.kind === 'symlink') {
    const cur = lst(p);
    if (cur?.isSymbolicLink() && fs.readlinkSync(p) === op.target) { say(`  ok      ${rel(p)} (already linked)`); continue; }
    say(`  symlink ${rel(p)} -> ${op.target}${cur ? '   (existing backed up)' : ''}`);
    ensureDir(path.dirname(p)); createdOrBackup(p);
    if (apply) { fs.rmSync(p, { recursive: true, force: true }); fs.symlinkSync(op.target, p); }
  } else if (op.kind === 'copy') {
    const cur = lst(p);
    if (cur && !cur.isSymbolicLink() && fs.readFileSync(p, 'utf8') === op.content) { say(`  ok      ${rel(p)} (already current)`); continue; }
    say(`  copy    ${rel(p)}${cur ? '   (existing backed up)' : ''}`);
    ensureDir(path.dirname(p)); createdOrBackup(p);
    if (apply) { fs.rmSync(p, { recursive: true, force: true }); fs.writeFileSync(p, op.content); }
  } else if (op.kind === 'import-line') {
    const text = lst(p) ? fs.readFileSync(p, 'utf8') : '';
    const lines = text.split('\n'), found = lines.filter(importRoot);
    if (found.length === 1 && found[0].trim() === op.line) { say(`  ok      ${rel(p)} (import present)`); continue; }
    say(`  ${found.length ? 'replace' : 'append '} ${rel(p)}: ${op.line}${lst(p) ? '   (existing backed up)' : ''}`);
    ensureDir(path.dirname(p)); createdOrBackup(p);
    if (apply && found.length) {
      const first = lines.findIndex(importRoot);
      fs.writeFileSync(p, lines.map((l, i) => (i === first ? op.line : l)).filter((l, i) => i === first || !importRoot(lines[i])).join('\n'));
    } else if (apply) fs.writeFileSync(p, text ? text.replace(/\n*$/, '\n\n') + op.line + '\n' : op.line + '\n');
  } else if (op.kind === 'merge-hooks') {
    const cur = readSettings(op);
    if (!cur) { skipped.push(rel(p)); say(`  SKIP    ${rel(p)}: not valid JSON, or its hooks have an unexpected shape. Left untouched`); continue; }
    const removed = [], changes = mergeHookEntries(cur.hooks, op.hooks, removed);
    if (!changes) { say(`  ok      ${rel(p)} (hooks present)`); continue; }
    for (const c of removed) say(`  remove hook ${rel(p)}: ${c}`);
    say(`  merge   ${rel(p)}: ${changes} hook change${changes > 1 ? 's' : ''}${lst(p) ? '   (existing backed up)' : ''}`);
    ensureDir(path.dirname(p)); createdOrBackup(p);
    if (apply) fs.writeFileSync(p, JSON.stringify(cur, null, 2) + '\n');
  }
}

for (const s of [...strayFolders, ...strayHooks]) say(`  CHANGE BY HAND  ${s.file} ${s.detail}`);

if (writeManifest()) say(`\nBackup: ${BDIR}`);
if (!apply) say('\nDry run only. Re-run with --apply to make these changes. Undo with: install.mjs uninstall --apply');
else say('\nUninstall: node scripts/install.mjs uninstall --apply');

say('\nNext steps:');
const next = {
  'claude-code': 'Claude Code: restart the session. Check with /memory (charter import), /agents (reviewer, investigator) and /hooks.',
  codex: 'Codex: restart codex, then review and trust the new hooks in /hooks. WARNING: Codex hook loading is unverified (see adapters/CAPABILITIES.md); until /hooks lists engineering-guard as trusted, the guard is not active on Codex. Check that AGENTS.md loads and the skills list shows all ' + systemSkills.length + ' skills.',
  opencode: 'OpenCode: rules, skills, subagents (reviewer, investigator) and skill-hint plugin (V2). No guard plugin; use permission.bash deny rules in opencode.jsonc for destructive commands. Restart, then check that AGENTS.md loads and the skills list shows all ' + systemSkills.length + ' skills.',
  antigravity: 'Antigravity: rules and skills only (no hooks). Restart, run /skills reload in the CLI, and check that AGENTS.md loads and the skills list shows all ' + systemSkills.length + ' skills.',
  pi: 'Pi: rules and skills only (no guard extension, no subagents). Restart pi, then check that AGENTS.md loads and the skills list shows all ' + systemSkills.length + ' skills.',
  devin: 'Devin CLI: global rules (~/.config/devin/AGENTS.md), skills via ~/.agents/skills, update-hint hook in ~/.config/devin/config.json. Restart devin, then check /hooks lists engineering update-hint and the skills list shows all ' + systemSkills.length + ' skills.',
  cursor: 'Cursor: skills via ~/.agents/skills (shared). User rules have no filesystem location — set them once in Settings > Rules if wanted. Restart Cursor, then check the agent can invoke the skills.',
};
for (const a of agents) say('  - ' + next[a]);
if (skipped.length) {
  console.error(`\nNOT DONE: ${skipped.join(', ')} is not valid JSON or its hooks have an unexpected shape, so its hooks were not changed. Fix the file and run this again.`);
  process.exitCode = 1;
}
if (agents.includes('claude-code') && (agents.includes('opencode') || agents.length > 1))
  say('  Note: OpenCode reads both ~/.claude/skills and ~/.agents/skills; duplicate skills across directories are deduplicated by skill id (see adapters/CAPABILITIES.md).');
