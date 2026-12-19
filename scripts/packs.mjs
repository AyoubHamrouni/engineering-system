#!/usr/bin/env node
// Skill packs: groups of skills kept outside every global skill folder (zero context while off)
// and switched on per project. Dry run by default; add --apply to change anything.
//
//   packs.mjs list
//   packs.mjs build <pack> [--from DIR] [--apply]     snapshot the pack's skills into the packs folder
//     (--from defaults to the manifest's "source" dir when set, else ~/.claude/skills)
//   packs.mjs enable <pack> [--project DIR] [--apply] link the pack into <project>/.claude/skills and .agents/skills
//   packs.mjs disable <pack> [--project DIR] [--apply]
//   packs.mjs status [--project DIR]
// Options: --home DIR (default $HOME), --packs-dir DIR (default <home>/.agent-packs)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { skillCopyPlan } from '../evals/existing.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const [cmd, packName] = argv;
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const apply = argv.includes('--apply');
const HOME = path.resolve(opt('--home', os.homedir()));
const PACKS = path.resolve(opt('--packs-dir', path.join(HOME, '.agent-packs')));
const TARGETS = ['.claude/skills', '.agents/skills'];

export function loadManifest(name) {
  const f = path.join(ROOT, 'packs', `${name}.json`);
  if (!name || !/^[a-z0-9-]+$/.test(name) || !fs.existsSync(f)) throw new Error(`unknown pack "${name ?? ''}". Try: list`);
  const m = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (m.source && !/^[a-z0-9][a-z0-9/_-]*$/.test(m.source)) throw new Error(`bad source in pack "${name}"`);
  for (const s of m.skills) if (!/^[a-z0-9][a-z0-9-]*$/.test(s)) throw new Error(`bad skill name in pack: ${s}`);
  return m;
}
const allPacks = () => fs.readdirSync(path.join(ROOT, 'packs')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
const lst = (p) => { try { return fs.lstatSync(p); } catch { return null; } };
const say = (s) => console.log(s);

export function build(name, { from, apply: doIt = false } = {}) {
  const m = loadManifest(name);
  if (!from) from = m.source ? path.join(ROOT, m.source) : path.join(HOME, '.claude/skills');
  const res = { copied: [], missing: [], excluded: [] };
  for (const s of m.skills) {
    const src = path.join(from, s);
    let st; try { st = fs.statSync(src); } catch { res.missing.push(s); continue; }
    if (!st.isDirectory()) { res.missing.push(s); continue; }
    const plan = skillCopyPlan(src);
    if (!plan.ok) { res.excluded.push(s); continue; }
    res.copied.push(s);
    if (!doIt) continue;
    const dst = path.join(PACKS, name, 'skills', s);
    fs.rmSync(dst, { recursive: true, force: true });
    for (const f of plan.files) { const to = path.join(dst, path.relative(src, f)); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(f, to); }
  }
  return res;
}

const linkPointsIntoPack = (p, name) => {
  const st = lst(p);
  if (!st?.isSymbolicLink()) return false;
  const target = path.resolve(path.dirname(p), fs.readlinkSync(p));
  return target.startsWith(path.join(PACKS, name, 'skills') + path.sep);
};

export function enable(name, project, { apply: doIt = false } = {}) {
  const m = loadManifest(name), res = { linked: [], skipped: [], notBuilt: [] };
  for (const s of m.skills) {
    const src = path.join(PACKS, name, 'skills', s);
    if (!fs.existsSync(path.join(src, 'SKILL.md'))) { res.notBuilt.push(s); continue; }
    for (const t of TARGETS) {
      const dst = path.join(project, t, s);
      if (linkPointsIntoPack(dst, name)) continue;
      if (lst(dst)) { res.skipped.push(path.join(t, s)); continue; } // a real folder or someone else's link: leave it
      res.linked.push(path.join(t, s));
      if (!doIt) continue;
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.symlinkSync(src, dst);
    }
  }
  // Keep the links out of the project's commits, without editing tracked files.
  const gitDir = path.join(project, '.git');
  if (doIt && res.linked.length && fs.existsSync(gitDir) && fs.statSync(gitDir).isDirectory()) {
    const ex = path.join(gitDir, 'info/exclude');
    fs.mkdirSync(path.dirname(ex), { recursive: true });
    const have = fs.existsSync(ex) ? fs.readFileSync(ex, 'utf8') : '';
    const add = res.linked.map((l) => '/' + l).filter((l) => !have.split('\n').includes(l));
    if (add.length) fs.appendFileSync(ex, (have && !have.endsWith('\n') ? '\n' : '') + add.join('\n') + '\n');
  }
  return res;
}

export function disable(name, project, { apply: doIt = false } = {}) {
  const m = loadManifest(name), res = { removed: [], kept: [] };
  for (const s of m.skills) for (const t of TARGETS) {
    const dst = path.join(project, t, s);
    if (!lst(dst)) continue;
    if (!linkPointsIntoPack(dst, name)) { res.kept.push(path.join(t, s)); continue; } // not ours: never touch
    res.removed.push(path.join(t, s));
    if (doIt) fs.unlinkSync(dst);
  }
  return res;
}

export function status(project) {
  return allPacks().map((n) => {
    const m = loadManifest(n);
    const on = m.skills.filter((s) => TARGETS.some((t) => linkPointsIntoPack(path.join(project, t, s), n)));
    const built = m.skills.filter((s) => fs.existsSync(path.join(PACKS, n, 'skills', s, 'SKILL.md')));
    return { pack: n, skills: m.skills.length, built: built.length, enabledHere: on.length };
  });
}

function main() {
  const project = path.resolve(opt('--project', process.cwd()));
  const tag = apply ? '' : ' (dry run; add --apply)';
  if (cmd === 'list') { for (const n of allPacks()) { const m = loadManifest(n); say(`${n}  (${m.skills.length} skills)  ${m.description}`); } return; }
  if (cmd === 'status') { console.table(status(project)); return; }
  if (cmd === 'build') { const r = build(packName, { from: opt('--from'), apply }); say(`build ${packName}${tag}: ${r.copied.length} copied, ${r.missing.length} missing${r.missing.length ? ' (' + r.missing.join(', ') + ')' : ''}, ${r.excluded.length} excluded for non-markdown content${r.excluded.length ? ' (' + r.excluded.join(', ') + ')' : ''}\nPack folder: ${PACKS}/${packName}`); return; }
  if (cmd === 'enable') { const r = enable(packName, project, { apply }); say(`enable ${packName} in ${project}${tag}: ${r.linked.length} links${r.skipped.length ? `, ${r.skipped.length} skipped (already exist)` : ''}${r.notBuilt.length ? `\nNot built yet: run "build ${packName}" first (${r.notBuilt.length} skills)` : ''}\nRestart the agent session in that project.`); return; }
  if (cmd === 'disable') { const r = disable(packName, project, { apply }); say(`disable ${packName} in ${project}${tag}: ${r.removed.length} links removed${r.kept.length ? `, ${r.kept.length} left alone (not pack links)` : ''}`); return; }
  console.error('Usage: packs.mjs list | build <pack> | enable <pack> | disable <pack> | status  [--project DIR] [--apply]'); process.exit(2);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { try { main(); } catch (e) { console.error(e.message); process.exit(1); } }
