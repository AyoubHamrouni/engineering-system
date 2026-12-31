#!/usr/bin/env node
// Installer. Dry run by default. Usage:
//   install.mjs [--agent claude-code,codex (default)|opencode|pi|antigravity|all] [--apply] [--disable-conflicting] [--keep-gstack] [--home DIR]
//   install.mjs --check [--agent ...]   (read-only: report missing, stale or dangling entries; exit 1 if any)
//   install.mjs uninstall [--home DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { localVersion, remoteVersion, isNewer } from '../hooks/update-hint.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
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
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 5).join('\n').replace(/^\/\/ ?/gm, ''));
  process.exit(0);
}

const lst = (p) => { try { return fs.lstatSync(p); } catch { return null; } };
const rel = (p) => path.relative(HOME, p);
const resolvePh = (s) => s.split(PH).join(ROOT);
const list = (d) => { try { return fs.readdirSync(d).sort(); } catch { return []; } };
const systemSkills = list(path.join(ROOT, 'skills'));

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
    for (const { from, to } of m.moved) act(`move back ${from}`, () => { fs.mkdirSync(path.dirname(path.join(HOME, from)), { recursive: true }); fs.rmSync(path.join(HOME, from), { recursive: true, force: true }); fs.renameSync(path.join(dir, 'moved', to), path.join(HOME, from)); });
    for (const d of [...m.createdDirs].reverse()) act(`remove empty dir ${d}`, () => { try { fs.rmdirSync(path.join(HOME, d)); } catch { /* not empty: leave */ } });
    // Keep the backup (never delete owner data) but mark it so a later uninstall skips it.
    if (apply) fs.renameSync(dir, path.join(BACKUP_ROOT, `restored-${stamp}`));
  }
  if (!apply) console.log('Dry run. Re-run with --apply.');
  process.exit(0);
}
if (uninstall) runUninstall();

// ---------- plan ----------
const agents = (() => { const a = opt('--agent', 'claude-code,codex'); const l = a === 'all' ? ALL : a.split(','); for (const x of l) if (!ALL.includes(x)) { console.error('unknown agent ' + x); process.exit(2); } return l; })();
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
const skillLinks = (dir) => {
  for (const s of systemSkills) symlink(path.join(ROOT, 'skills', s), path.join(HOME, dir, s));
  // Links this system made earlier for skills that were since removed or renamed would dangle.
  for (const n of list(path.join(HOME, dir))) {
    const p = path.join(HOME, dir, n), cur = lst(p);
    if (systemSkills.includes(n) || !cur?.isSymbolicLink()) continue;
    const t = fs.readlinkSync(p);
    if (t.startsWith(path.join(ROOT, 'skills') + path.sep) && !fs.existsSync(t)) ops.push({ kind: 'prune', path: p });
  }
};
const copyDir = (srcDir, dstDir, ext) => { for (const f of list(srcDir).filter((x) => x.endsWith(ext))) copy(path.join(srcDir, f), path.join(dstDir, f)); };
const A = (n) => path.join(ROOT, 'adapters', n);

const sharedSkills = new Set();
for (const a of agents) {
  if (a === 'claude-code') {
    ops.push({ kind: 'import-line', path: path.join(HOME, '.claude/CLAUDE.md'), line: resolvePh(fs.readFileSync(A('claude-code/CLAUDE.md.template'), 'utf8')).trim() });
    skillLinks('.claude/skills');
    for (const f of list(path.join(ROOT, 'agents'))) symlink(path.join(ROOT, 'agents', f), path.join(HOME, '.claude/agents', f));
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
    if (!cur?.isSymbolicLink()) continue;
    const t = fs.readlinkSync(p);
    if (t.startsWith(path.join(ROOT, 'skills') + path.sep)) ops.push({ kind: 'prune', path: p });
  }
}
// Portable launchers so skills can inspect workspaces and learnings from any repo.
symlink(path.join(ROOT, 'scripts/workspace.mjs'), path.join(HOME, '.engineering-system/bin/workspace'));
symlink(path.join(ROOT, 'scripts/learn.mjs'), path.join(HOME, '.engineering-system/bin/learn'));
symlink(path.join(ROOT, 'scripts/browser.mjs'), path.join(HOME, '.engineering-system/bin/browser'));
symlink(path.join(ROOT, 'scripts/second-opinion.mjs'), path.join(HOME, '.engineering-system/bin/second-opinion'));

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

// Adds our hook entries to `hooks`, first dropping our own older copies so an upgraded group never runs a command twice.
// Returns how many entries were not already in place exactly once.
function mergeHookEntries(hooks, ours) {
  let changed = 0;
  for (const [ev, entries] of Object.entries(ours)) {
    for (const e of entries) {
      const mine = new Set(e.hooks.map((h) => h.command));
      const has = (g) => g.matcher === e.matcher && (g.hooks ?? []).some((h) => mine.has(h.command));
      const found = (hooks[ev] ?? []).filter(has);
      const commands = found.flatMap((g) => g.hooks.map((h) => h.command)).filter((c) => mine.has(c));
      if (commands.length === mine.size && new Set(commands).size === mine.size) continue;
      const rest = (hooks[ev] ?? []).map((g) => (has(g) ? { ...g, hooks: g.hooks.filter((h) => !mine.has(h.command)) } : g)).filter((g) => g.hooks?.length !== 0);
      hooks[ev] = [...rest, e];
      changed++;
    }
  }
  return changed;
}

function hookCountToAdd(op) {
  let cur = {};
  if (lst(op.path)) { try { cur = JSON.parse(fs.readFileSync(op.path, 'utf8')); } catch { return 'invalid JSON'; } }
  return mergeHookEntries(cur.hooks ?? {}, op.hooks);
}

async function runCheck() {
  const remote = await remoteVersion().catch(() => null);
  const local = localVersion();
  const ver = `v${local ?? '?'}${isNewer(remote?.version, local) ? ` (v${remote.version} available — git pull + reinstall)` : ''}`;
  const groups = new Map();
  const add = (agent, ok, label, detail) => { if (!groups.has(agent)) groups.set(agent, []); groups.get(agent).push({ ok, label, detail }); };
  const seen = new Set();
  let issues = 0;
  const issue = (agent, label, detail) => { issues++; add(agent, false, label, detail); };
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
      if (text.split('\n').some((l) => l.trim() === op.line)) add(agent, true, r, 'import present');
      else issue(agent, r, 'missing import line');
    } else if (op.kind === 'merge-hooks') {
      const n = hookCountToAdd(op);
      if (n === 'invalid JSON') issue(agent, r, 'invalid JSON');
      else if (n) issue(agent, r, `${n} hook entr${n > 1 ? 'ies' : 'y'} missing or duplicated`);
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
      else if (abs === ROOT || abs.startsWith(ROOT + path.sep)) { seen.add(p); issue('shared', rel(p), `unexpected link -> ${t}`); }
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
function createdOrBackup(p) { if (lst(p)) backup(p); else manifest.created.push(rel(p)); }

say(`${apply ? 'Installing' : 'DRY RUN. Nothing will be changed.'} Home: ${HOME}   Version: v${localVersion() ?? '?'}`);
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
    manifest.moved.push({ from: rel(from), to });
    if (apply) { fs.mkdirSync(path.join(BDIR, 'moved'), { recursive: true }); fs.renameSync(from, path.join(BDIR, 'moved', to)); }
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
    if (text.split('\n').some((l) => l.trim() === op.line)) { say(`  ok      ${rel(p)} (import present)`); continue; }
    say(`  append  ${rel(p)}: ${op.line}${lst(p) ? '   (existing backed up)' : ''}`);
    ensureDir(path.dirname(p)); createdOrBackup(p);
    if (apply) fs.writeFileSync(p, text ? text.replace(/\n*$/, '\n\n') + op.line + '\n' : op.line + '\n');
  } else if (op.kind === 'merge-hooks') {
    let cur = {};
    if (lst(p)) { try { cur = JSON.parse(fs.readFileSync(p, 'utf8')); } catch { say(`  SKIP    ${rel(p)}: not valid JSON, left untouched`); continue; } }
    const added = mergeHookEntries(cur.hooks ??= {}, op.hooks);
    if (!added) { say(`  ok      ${rel(p)} (hooks present)`); continue; }
    say(`  merge   ${rel(p)}: +${added} hook entr${added > 1 ? 'ies' : 'y'}${lst(p) ? '   (existing backed up)' : ''}`);
    ensureDir(path.dirname(p)); createdOrBackup(p);
    if (apply) fs.writeFileSync(p, JSON.stringify(cur, null, 2) + '\n');
  }
}

if (apply && (manifest.backedUp.length || manifest.created.length || manifest.moved.length)) {
  fs.mkdirSync(BDIR, { recursive: true });
  fs.writeFileSync(path.join(BDIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  say(`\nBackup: ${BDIR}`);
}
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
if (agents.includes('claude-code') && (agents.includes('opencode') || agents.length > 1))
  say('  Note: OpenCode reads both ~/.claude/skills and ~/.agents/skills; duplicate skills across directories are deduplicated by skill id (see adapters/CAPABILITIES.md).');
