#!/usr/bin/env node
// Installer. Dry run by default. Usage:
//   install.mjs [--agent claude-code,codex (default)|opencode|pi|antigravity|all] [--apply] [--disable-conflicting] [--home DIR]
//   install.mjs uninstall [--home DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PH = '${ENGINEERING_SYSTEM}';
const argv = process.argv.slice(2);
const uninstall = argv[0] === 'uninstall';
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const apply = argv.includes('--apply');
const disableConflicting = argv.includes('--disable-conflicting');
const HOME = path.resolve(opt('--home', os.homedir()));
const BACKUP_ROOT = path.join(HOME, '.engineering-system-backup');
const ALL = ['claude-code', 'codex', 'opencode', 'pi', 'antigravity'];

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
    // Tier: rules and skills only. The generated agents/plugin stay in adapters/ (experimental) and are not installed.
  } else if (a === 'pi') {
    symlink(path.join(ROOT, 'core/AGENTS.md'), path.join(HOME, '.pi/agent/AGENTS.md'));
    sharedSkills.add('pi');
    // Tier: rules and skills only. The generated agents/extension stay in adapters/ (experimental) and are not installed.
  } else if (a === 'antigravity') {
    // Documented paths: ~/.gemini/AGENTS.md (always on) and ~/.gemini/config/skills/<name>/SKILL.md. Tier: rules and skills only, no hooks.
    symlink(path.join(ROOT, 'core/AGENTS.md'), path.join(HOME, '.gemini/AGENTS.md'));
    skillLinks('.gemini/config/skills');
  }
}
// Skill placement: Codex and Pi read ~/.agents/skills; Claude Code reads ~/.claude/skills (and not ~/.agents/skills);
// OpenCode reads both, so it gets no directory of its own unless it is the only target.
if (sharedSkills.size) skillLinks('.agents/skills');
if (agents.includes('opencode') && !sharedSkills.size && !agents.includes('claude-code')) skillLinks('.config/opencode/skills');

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

say(`${apply ? 'Installing' : 'DRY RUN. Nothing will be changed.'} Home: ${HOME}`);
say(`Agents: ${agents.join(', ')}   System: ${ROOT}\n`);

if (disableConflicting) {
  say('Conflicting skills (moved to the backup folder, never deleted):');
  for (const m of moves) say(`  MOVE ${m.dir}/${m.name}  (${m.why})`);
  say('Kept:');
  for (const k of keeps) say(`  KEEP ${k.dir}/${k.name}  (${k.why})`);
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
    say(`  prune   ${rel(p)} (dangling link to a removed skill, backed up)`);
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
    const have = new Set(JSON.stringify(cur.hooks ?? {}).match(/"command":"[^"]*"/g) ?? []);
    let added = 0;
    cur.hooks ??= {};
    for (const [ev, entries] of Object.entries(op.hooks)) {
      for (const e of entries) {
        if (e.hooks.every((h) => have.has(`"command":${JSON.stringify(h.command)}`))) continue;
        (cur.hooks[ev] ??= []).push(e); added++;
      }
    }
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
  opencode: 'OpenCode: rules and skills only (no guard plugin, no subagents). Restart, then check that AGENTS.md loads and the skills list shows all ' + systemSkills.length + ' skills.',
  antigravity: 'Antigravity: rules and skills only (no hooks). Restart, run /skills reload in the CLI, and check that AGENTS.md loads and the skills list shows all ' + systemSkills.length + ' skills.',
  pi: 'Pi: rules and skills only (no guard extension, no subagents). Restart pi, then check that AGENTS.md loads and the skills list shows all ' + systemSkills.length + ' skills.',
};
for (const a of agents) say('  - ' + next[a]);
if (agents.includes('claude-code') && (agents.includes('opencode') || agents.length > 1))
  say('  Note: OpenCode reads both ~/.claude/skills and ~/.agents/skills; duplicate skills across directories are deduplicated by skill id (see adapters/CAPABILITIES.md).');
