#!/usr/bin/env node
// Workspace inventory and safe cleanup for git worktrees, branches, stashes and agent scratch; status also lists stale specs.
//   workspace.mjs status [--repo DIR]
//   workspace.mjs sweep [--repo DIR] [--apply]    (dry run by default)
// sweep --apply removes only clean worktrees whose branch is merged into the default branch,
// and merged local branches with no unmerged commits. Stashes are never dropped.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { criteria, specStatus } from '../hooks/completion-core.mjs';

const USAGE = `Usage:
  workspace.mjs status [--repo DIR]
  workspace.mjs sweep [--repo DIR] [--apply]

status is read-only. sweep is a dry run unless --apply is passed; it removes only
clean worktrees on branches merged into the default branch, and merged local branches.
Stashes, dirty/unmerged worktrees and unmerged branches are always kept and listed.`;

const argv = process.argv.slice(2);
let cmd = null, apply = false, repo = process.cwd();
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--help' || a === '-h') { console.log(USAGE); process.exit(0); }
  if (a === '--apply') { apply = true; continue; }
  if (a === '--repo') { if (i + 1 >= argv.length) { console.error('missing value for --repo'); process.exit(2); } repo = argv[++i]; continue; }
  if (a.startsWith('--repo=')) { repo = a.slice(7); continue; }
  if (a.startsWith('-')) { console.error(`unknown argument: ${a}\nRun with --help for usage.`); process.exit(2); }
  if (cmd) { console.error(`unexpected argument: ${a}\nRun with --help for usage.`); process.exit(2); }
  cmd = a;
}
if (!cmd || !['status', 'sweep'].includes(cmd)) { console.error(USAGE); process.exit(2); }

function git(cwd, args) {
  const r = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', timeout: 10000 });
  return { ok: r.status === 0, out: (r.stdout ?? '').trimEnd(), err: (r.stderr ?? '').trim() };
}
const top = git(repo, ['rev-parse', '--show-toplevel']);
if (!top.ok) { console.error(`not a git repository: ${repo}`); process.exit(1); }
const ROOT = top.out;

function defaultBranch() {
  const sym = git(ROOT, ['symbolic-ref', '--quiet', 'refs/remotes/origin/HEAD']);
  if (sym.ok) return sym.out.trim().replace(/^refs\/remotes\/origin\//, '');
  for (const b of ['main', 'master']) if (git(ROOT, ['rev-parse', '--verify', '--quiet', `refs/heads/${b}`]).ok) return b;
  return git(ROOT, ['rev-parse', '--abbrev-ref', 'HEAD']).out.trim();
}
const DEFAULT = defaultBranch();

function age(epochSec) {
  const s = Math.max(0, Math.floor(Date.now() / 1000 - epochSec));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

function worktrees() {
  const r = git(ROOT, ['worktree', 'list', '--porcelain']);
  if (!r.ok) return [];
  const list = [];
  let cur = null;
  const flush = () => { if (cur) { list.push(cur); cur = null; } };
  for (const line of r.out.split('\n')) {
    if (!line.trim()) { flush(); continue; }
    const sp = line.indexOf(' ');
    const k = sp < 0 ? line : line.slice(0, sp);
    const v = sp < 0 ? '' : line.slice(sp + 1);
    if (k === 'worktree') { flush(); cur = { path: v, branch: null, head: null, detached: false, bare: false, locked: false, prunable: false }; }
    else if (!cur) continue;
    else if (k === 'branch') cur.branch = v.replace(/^refs\/heads\//, '');
    else if (k === 'HEAD') cur.head = v;
    else if (k === 'detached') cur.detached = true;
    else if (k === 'bare') cur.bare = true;
    else if (k === 'locked') cur.locked = true;
    else if (k === 'prunable') cur.prunable = true;
  }
  flush();
  for (const w of list) {
    w.primary = path.resolve(w.path) === path.resolve(ROOT);
    w.exists = fs.existsSync(w.path);
    const st = w.exists && !w.bare ? git(w.path, ['status', '--porcelain']) : null;
    w.dirty = st ? (st.ok ? st.out.trim() !== '' : null) : null;
    const ref = w.branch ? `refs/heads/${w.branch}` : w.head;
    w.merged = ref ? git(ROOT, ['merge-base', '--is-ancestor', ref, DEFAULT]).ok : null;
  }
  return list;
}

function branches(wts) {
  const cur = git(ROOT, ['symbolic-ref', '--quiet', '--abbrev-ref', 'HEAD']).out.trim();
  const checkedOut = new Set(wts.filter((w) => w.branch).map((w) => w.branch));
  const r = git(ROOT, ['for-each-ref', 'refs/heads', '--format=%(refname:short)%09%(upstream:short)%09%(upstream:track)%09%(committerdate:unix)%09%(subject)']);
  if (!r.ok) return [];
  return r.out.split('\n').filter(Boolean).map((line) => {
    const [name, upstream, track, date, ...subj] = line.split('\t');
    const merged = name === DEFAULT || git(ROOT, ['merge-base', '--is-ancestor', `refs/heads/${name}`, DEFAULT]).ok;
    return { name, upstream, track, date: Number(date), subject: subj.join('\t'), merged, current: name === cur, checkedOut: checkedOut.has(name) };
  });
}

function stashes() {
  const r = git(ROOT, ['stash', 'list', '--format=%gd%x09%ct%x09%gs']);
  if (!r.ok) return [];
  return r.out.split('\n').filter(Boolean).map((line) => {
    const [ref, date, ...msg] = line.split('\t');
    return { ref, date: Number(date), msg: msg.join('\t') };
  });
}

function filesUnder(dir) {
  const out = [];
  const visit = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) visit(p);
      else out.push(p);
    }
  };
  visit(dir);
  return out;
}

function agentDirs() {
  const base = path.join(ROOT, '.agent-work');
  let entries;
  try { entries = fs.readdirSync(base, { withFileTypes: true }); } catch { return []; }
  return entries.filter((e) => e.isDirectory()).map((e) => {
    const full = path.join(base, e.name);
    let files = [], mtime = fs.statSync(full).mtimeMs;
    try { files = filesUnder(full); for (const f of files) mtime = Math.max(mtime, fs.statSync(f).mtimeMs); } catch { /* raced */ }
    const names = files.map((f) => path.relative(full, f));
    return {
      name: e.name,
      age: age(Math.floor(mtime / 1000)),
      handoff: names.some((n) => /handoff/i.test(n)),
      log: names.some((n) => /(^|\/)log(\.|$)|\.log$/i.test(n)),
    };
  }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

// Specs in this checkout that say one thing in `status` and another in their ticks.
function staleSpecs() {
  const base = path.join(ROOT, 'docs/changes');
  let names;
  try { names = fs.readdirSync(base).sort(); } catch { return []; }
  return names.flatMap((name) => {
    let text;
    try { text = fs.readFileSync(path.join(base, name, 'spec.md'), 'utf8'); } catch { return []; }
    const status = specStatus(text), { open, ticked } = criteria(text);
    if (status === 'implemented' && open) return [{ name, status, why: `${open} ${open === 1 ? 'criterion' : 'criteria'} open` }];
    if (status && !['implemented', 'superseded'].includes(status) && ticked && !open) return [{ name, status, why: 'every criterion is ticked' }];
    return [];
  });
}

function statusReport() {
  const wts = worktrees(), bs = branches(wts), st = stashes(), ad = agentDirs();
  console.log(`Repo: ${ROOT}   Default branch: ${DEFAULT}\n`);
  console.log(`Worktrees (${wts.length}):`);
  for (const w of wts) {
    const tags = [
      w.primary ? 'primary' : null,
      w.branch ?? (w.detached ? 'detached' : w.bare ? 'bare' : 'unknown'),
      w.dirty === false ? 'clean' : w.dirty === true ? 'DIRTY' : 'state-unknown',
      w.merged === true ? 'merged' : w.merged === false ? 'not-merged' : 'merge-unknown',
      w.locked ? 'locked' : null,
      w.prunable ? 'prunable' : null,
    ].filter(Boolean);
    console.log(`  ${w.primary ? '*' : '-'} ${w.path}  [${tags.join(', ')}]`);
  }
  console.log(`\nLocal branches (${bs.length}):`);
  for (const b of bs) {
    const tags = [
      b.current ? 'current' : null,
      b.merged ? 'merged' : 'NOT-merged',
      b.upstream ? `upstream=${b.upstream}${b.track ? ` ${b.track}` : ''}` : 'no-upstream',
      `last ${age(b.date)} ago`,
    ].filter(Boolean);
    console.log(`  ${b.name}  [${tags.join(', ')}]  ${b.subject}`);
  }
  console.log(`\nStashes (${st.length}):`);
  if (!st.length) console.log('  none');
  for (const s of st) console.log(`  ${s.ref}  age ${age(s.date)}  ${s.msg}`);
  console.log(`\n.agent-work (${ad.length}):`);
  if (!ad.length) console.log('  none');
  for (const a of ad) console.log(`  .agent-work/${a.name}  age ${a.age}  handoff=${a.handoff ? 'yes' : 'no'}  log=${a.log ? 'yes' : 'no'}`);
  const stale = staleSpecs();
  console.log(`\nStale specs (${stale.length}):`);
  if (!stale.length) console.log('  none');
  for (const s of stale) console.log(`  docs/changes/${s.name}/spec.md  status is ${s.status}, but ${s.why}`);
}

function sweep() {
  const wts = worktrees(), bs = branches(wts), st = stashes(), ad = agentDirs();
  const removeWts = wts.filter((w) => !w.primary && w.branch && w.exists && !w.locked && w.dirty === false && w.merged === true);
  const removePaths = new Set(removeWts.map((w) => path.resolve(w.path)));
  const remainingWts = wts.filter((w) => !removePaths.has(path.resolve(w.path)));
  const remainingCheckedOut = new Set(remainingWts.filter((w) => w.branch).map((w) => w.branch));
  // Safe: not default/current, not checked out by a surviving worktree, and fully merged into default.
  const safeBranches = bs.filter((b) => b.name !== DEFAULT && !b.current && !remainingCheckedOut.has(b.name) && b.merged);

  console.log(`${apply ? 'SWEEP' : 'DRY RUN (no changes; pass --apply to remove)'} Repo: ${ROOT}   Default branch: ${DEFAULT}\n`);
  console.log(`Worktrees to remove (${removeWts.length}):`);
  if (!removeWts.length) console.log('  none');
  for (const w of removeWts) console.log(`  ${w.path}  [${w.branch}, clean, merged, would remove]`);
  console.log(`\nMerged local branches to delete (${safeBranches.length}):`);
  if (!safeBranches.length) console.log('  none');
  for (const b of safeBranches) console.log(`  ${b.name}  [merged into ${DEFAULT}, would delete]`);

  const errors = [];
  if (apply) {
    for (const w of removeWts) {
      const r = git(ROOT, ['worktree', 'remove', w.path]);
      if (!r.ok) errors.push(`worktree ${w.path}: ${r.err || 'git worktree remove failed'}`);
    }
    for (const b of safeBranches) {
      const r = git(ROOT, ['branch', '-d', b.name]);
      if (!r.ok) errors.push(`branch ${b.name}: ${r.err || 'git branch -d failed'}`);
    }
    if (removeWts.length) git(ROOT, ['worktree', 'prune']);
  }
  console.log(`\nRemoved (${apply ? removeWts.length + safeBranches.length : 0}):`);
  if (apply) {
    for (const w of removeWts) if (!errors.some((e) => e.includes(w.path))) console.log(`  worktree ${w.path}`);
    for (const b of safeBranches) if (!errors.some((e) => e.startsWith(`branch ${b.name}:`))) console.log(`  branch ${b.name}`);
  } else {
    console.log('  nothing (dry run)');
  }

  console.log('\nNeeds owner attention (kept):');
  let any = false;
  for (const w of wts) {
    if (w.primary || removePaths.has(path.resolve(w.path))) continue;
    any = true;
    const why = w.locked ? 'locked' : w.dirty !== false ? (w.dirty === true ? 'dirty' : 'state unknown') : w.merged !== true ? 'branch not merged into ' + DEFAULT : 'not safe to remove';
    console.log(`  worktree ${w.path}  [${w.branch ?? 'detached'}: ${why}]`);
  }
  for (const b of bs) {
    if (b.name === DEFAULT || safeBranches.includes(b)) continue;
    any = true;
    const why = b.current ? 'current branch' : remainingCheckedOut.has(b.name) ? 'checked out in a worktree' : !b.merged ? `not merged into ${DEFAULT}` : 'kept';
    console.log(`  branch ${b.name}  [${why}]`);
  }
  for (const s of st) { any = true; console.log(`  stash ${s.ref}  (never dropped)  ${s.msg}`); }
  for (const a of ad) { any = true; console.log(`  .agent-work/${a.name}  [age ${a.age}, handoff=${a.handoff ? 'yes' : 'no'}]`); }
  if (!any) console.log('  none');
  if (errors.length) {
    console.log('\nFailed removals:');
    for (const e of errors) console.log(`  ${e}`);
  }
  if (!apply && (removeWts.length || safeBranches.length)) console.log('\nDry run only. Re-run with --apply to make these removals.');
  process.exit(errors.length ? 1 : 0);
}

if (cmd === 'status') statusReport();
else sweep();
