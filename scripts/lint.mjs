#!/usr/bin/env node
// Lint for the engineering system. Usage: node lint.mjs [--root DIR] [--installed]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const rootIdx = args.indexOf('--root');
const ROOT = path.resolve(rootIdx >= 0 ? args[rootIdx + 1] : path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));

const SKILL_NAMES = ['clarify-intent', 'deliver-change', 'write-spec', 'build-in-slices', 'design-architecture', 'build-ui', 'build-ai-feature', 'build-security-tooling', 'verify-work', 'debug-root-cause', 'review-change', 'secure-change', 'audit-repo', 'ship-release', 'migrate-and-refactor', 'coordinate-agents', 'checkpoint-and-resume', 'setup-repo', 'improve-the-system', 'chart-the-way', 'challenge-direction', 'deploy-release', 'triage-incident'];
const REQUIRED_SECTIONS = ['## When', '## Process', '## Done when', '## Next'];
const NO_WAIT = /(?<!never )wait for (the )?(user|owner|approval|confirmation)|do not proceed until|stop and ask|confirm with the (user|owner)/i;
// The only intentional waiting language is deliver-change's owner-invoked step mode; a line
// that merely mentions "ask-first" does not excuse waiting instructions.
const NO_WAIT_STEP_MODE = /`step`: after each play give a two-line status and wait for the owner to say continue\./;
const ALLOWED_SKILL_KEYS = ['name', 'description', 'disable-model-invocation', 'license', 'metadata', 'allowed-tools', 'compatibility'];
const EXEMPT_PREFIXES = ['.agent-work/', 'docs/', 'src/', 'tests/', 'test/', 'lib/', 'app/', 'scripts/', 'packages/', 'config/', 'db/', 'migrations/', 'node_modules/', '.github/', '.claude/', '.codex/', '.agents/', '.opencode/', '.pi/', 'http:', 'https:', 'a/', 'b/', 'origin/', 'HEAD/'];
const EXEMPT_NAMES = new Set(['CLAUDE.md', 'AGENTS.md', 'README.md', 'CHANGELOG.md', 'REVIEW.md', 'package.json', 'tsconfig.json', 'GEMINI.md', 'intent.md', 'spec.md', 'plan.md']);
const PATH_EXT = /\.(md|mjs|js|ts|json|yml|yaml|txt|sh|toml|sha256)$/;

const issues = [];
const issue = (level, check, file, msg, line) =>
  issues.push({ level, check, loc: file ? path.relative(ROOT, file) + (line ? ':' + line : '') : '-', msg });
const err = (...a) => issue('ERROR', ...a);
const warn = (...a) => issue('WARN', ...a);

const exists = (p) => fs.existsSync(p);
const read = (p) => fs.readFileSync(p, 'utf8');
const lsdir = (p) => (exists(p) ? fs.readdirSync(p, { withFileTypes: true }) : []);

function walk(dir, out = []) {
  for (const e of lsdir(dir)) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

// Pi loads skills with a strict YAML parser and drops the ones it cannot read, so a value must be
// one whole quoted string, a list of plain words, or plain text holding nothing YAML gives a meaning.
const isYamlValue = (v) =>
  /^("([^"\\]|\\["\\/bfnrt])*"|'([^']|'')*'|\[\w+(, ?\w+)*\])?$/.test(v)
  || !(/^[[\]{},#&*!|>'"%@`]|^[-?:](\s|$)/.test(v) || /:(\s|$)|\s#/.test(v));

export function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return null;
  const data = {};
  const lines = m[1].split(/\r?\n/);
  let inValue = false; // the last key had its value on its own line, so nothing may be indented under it
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l.trim() || l.trim().startsWith('#')) continue;
    const kv = l.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) { if (/^\s/.test(l) && !inValue) continue; if (/^\s/.test(l)) return { error: `a wrapped value is read differently by each parser; put it on one line, in double quotes: ${l.trim()}` }; return { error: `cannot parse line: ${l}` }; }
    let v = kv[2].trim();
    if (v && !/^[^:]+:\s/.test(l)) return { error: `"${kv[1]}" needs a space after the colon` };
    inValue = v !== '' && !/^[|>][+-]?$/.test(v);
    if (/^[|>][+-]?$/.test(v)) {
      const buf = [];
      while (i + 1 < lines.length && /^\s/.test(lines[i + 1])) buf.push(lines[++i].trim());
      v = buf.join(' ');
    } else if (!isYamlValue(v)) {
      return { error: `strict YAML parsers reject or cut short the value of "${kv[1]}"; put it in double quotes: ${v}` };
    } else if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    data[kv[1]] = v;
  }
  const bodyStart = text.length - m[2].length;
  return { data, body: m[2], bodyStart };
}

const skillsDir = path.join(ROOT, 'skills');
const agentsDir = path.join(ROOT, 'agents');
const skillDirs = lsdir(skillsDir).filter((e) => e.isDirectory()).map((e) => e.name);
const agentFiles = lsdir(agentsDir).filter((e) => e.isFile() && e.name.endsWith('.md')).map((e) => path.join(agentsDir, e.name));
const agentNames = agentFiles.map((f) => path.basename(f, '.md'));

// 1. Skill frontmatter + 3. size budgets for skills
let totalDesc = 0;
const countLines = (s) => (s === '' ? 0 : s.replace(/\n$/, '').split('\n').length);
for (const name of skillDirs) {
  const file = path.join(skillsDir, name, 'SKILL.md');
  if (!exists(file)) { err('frontmatter', path.join(skillsDir, name), 'missing SKILL.md'); continue; }
  const fm = parseFrontmatter(read(file));
  if (!fm) { err('frontmatter', file, 'missing or unterminated frontmatter'); continue; }
  if (fm.error) { err('frontmatter', file, fm.error); continue; }
  const d = fm.data;
  if (d.name !== name) err('frontmatter', file, `name "${d.name}" must equal directory "${name}"`);
  if (d.name && (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.name) || d.name.length > 64)) err('frontmatter', file, `invalid name "${d.name}"`);
  if (!d.description) err('frontmatter', file, 'description missing');
  else {
    if (d['disable-model-invocation'] !== 'true') totalDesc += d.description.length;
    if (d.description.length > 1024) err('frontmatter', file, `description is ${d.description.length} chars (max 1024)`);
    else if (d.description.length > 300) warn('frontmatter', file, `description is ${d.description.length} chars (over 300)`);
  }
  for (const k of Object.keys(d)) if (!ALLOWED_SKILL_KEYS.includes(k)) err('frontmatter', file, `unknown key "${k}"`);
  const n = countLines(fm.body);
  if (n > 200) err('size', file, `body is ${n} lines (max 200)`);
  else if (n > 150) warn('size', file, `body is ${n} lines (over 150)`);
  if (!/^Prevents:[ \t]*\r?\n(\s*\r?\n)*[ \t]*[-*] +\S/m.test(fm.body)) err('prevents', file, 'missing "Prevents:" line followed by at least one bullet');
  for (const sec of REQUIRED_SECTIONS) if (!new RegExp(`^${sec}\\s*$`, 'm').test(fm.body)) warn('template', file, `missing section "${sec}"`);
  fm.body.split('\n').forEach((l, i) => {
    if (!NO_WAIT.test(l)) return;
    const allowed = path.basename(path.dirname(file)) === 'deliver-change' && NO_WAIT_STEP_MODE.test(l);
    if (!allowed) err('no-wait', file, `waiting language: "${l.trim()}"`, i + 1);
  });
}
for (const f of agentFiles) {
  const fm = parseFrontmatter(read(f));
  if (!fm || fm.error) { err('agent-frontmatter', f, fm?.error || 'missing frontmatter'); continue; }
  for (const k of ['name', 'description', 'tools']) if (!fm.data[k]) err('agent-frontmatter', f, `missing "${k}"`);
}
for (const name of skillDirs) {
  for (const f of walk(path.join(skillsDir, name))) {
    if (!f.endsWith('.md') || path.basename(f) === 'SKILL.md') continue;
    const n = countLines(read(f));
    if (n > 250) warn('size', f, `${n} lines (over 250)`);
  }
}
const agentsMd = path.join(ROOT, 'core', 'AGENTS.md');
if (exists(agentsMd)) {
  const tokens = Math.ceil(read(agentsMd).length / 4);
  if (tokens > 2800) err('size', agentsMd, `~${tokens} tokens (max 2800)`);
  else if (tokens > 2400) warn('size', agentsMd, `~${tokens} tokens (over 2400)`);
}
if (totalDesc > 4500) warn('size', skillsDir, `total description chars ${totalDesc} (over 4500)`);

// Phase map completeness
if (exists(agentsMd)) {
  const named = new Set([...read(agentsMd).matchAll(/`([a-z0-9]+(?:-[a-z0-9]+)+)`/g)].map((m) => m[1]));
  for (const n of skillDirs) if (!named.has(n)) err('phase-map', agentsMd, `skill "${n}" is not named in backticks`);
  // A route to a skill only the owner can start is a dead end, unless the line says to ask them
  read(agentsMd).split('\n').forEach((l, i) => {
    for (const [, n] of l.split(/ask the owner to type/i)[0].matchAll(/`([a-z0-9]+(?:-[a-z0-9]+)+)`/g)) {
      if (!skillDirs.includes(n)) continue;
      if (parseFrontmatter(read(path.join(skillsDir, n, 'SKILL.md')))?.data?.['disable-model-invocation'] === 'true') err('phase-map', agentsMd, `\`${n}\` can only be started by the owner; say "ask the owner to type"`, i + 1);
    }
  });
  for (const n of SKILL_NAMES) if (named.has(n) && !skillDirs.includes(n)) warn('phase-map', agentsMd, `\`${n}\` has no skill folder yet`);
}

// Skill hints: every model-invoked skill has hook patterns, and every entry names a skill
{
  const hp = path.join(ROOT, 'hooks', 'skill-hints.json');
  if (exists(hp) && skillDirs.length) {
    let hints = {};
    try { hints = JSON.parse(read(hp)); } catch (e) { err('skill-hints', hp, `invalid JSON: ${e.message}`); }
    const invocable = skillDirs.filter((n) => {
      const fm = parseFrontmatter(read(path.join(skillsDir, n, 'SKILL.md')));
      return fm.data && fm.data['disable-model-invocation'] !== 'true';
    });
    for (const n of invocable) {
      const h = hints[n];
      const count = (h?.strong?.length ?? 0) + (h?.weak?.length ?? 0);
      if (!h || !Array.isArray(h.strong) || !h.strong.length || count < 3 || count > 12) err('skill-hints', hp, `skill "${n}" needs {strong, weak} with at least 1 strong and 3 to 12 patterns in all`);
    }
    for (const [n, h] of Object.entries(hints)) {
      if (!skillDirs.includes(n)) err('skill-hints', hp, `entry "${n}" names no skill`);
      for (const pat of [...(h.strong ?? []), ...(h.weak ?? [])]) { try { new RegExp(pat, 'i'); } catch { err('skill-hints', hp, `bad pattern in "${n}": ${pat}`); } }
    }
  }
}

// Personal data: home paths of a real user and email addresses must not ship in the repo
{
  const HOME_PATH = /\/home\/(?!user\b|you\b|name\b|me\b|example\b|runner\b)[a-z][a-z0-9_-]*\//i;
  const EMAIL = /[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/;
  const FAKE_DOMAIN = /(^|\.)(example\.(com|org|net)|x\.io|users\.noreply\.github\.com|noreply\.[a-z.]+|[a-z]+\.test|invalid|localhost)$/i;
  const git = spawnSync('git', ['-C', ROOT, 'ls-files'], { encoding: 'utf8' });
  const list = git.status === 0 && git.stdout.trim() ? git.stdout.trim().split('\n').map((f) => path.join(ROOT, f)) : walk(ROOT).filter((f) => !f.includes(`${path.sep}.git${path.sep}`));
  for (const f of list) {
    if (!exists(f) || /(^|\/)evals\/results\/raw\//.test(f) || /\.(png|jpg|wav|bundle|gz|zip)$/i.test(f)) continue;
    let txt; try { txt = read(f); } catch { continue; }
    if (txt.includes('\0')) continue;
    txt.split('\n').forEach((l, i) => {
      if (HOME_PATH.test(l)) err('personal-data', f, 'a real home path (use ~ or $HOME)', i + 1);
      else { const m = EMAIL.exec(l); if (m && !FAKE_DOMAIN.test(m[1])) err('personal-data', f, 'an email address', i + 1); }
    });
  }
}

// 4. Links and 5. skill references
function isPathLike(s) {
  if (/[\s<>{}*$|()]/.test(s)) return false;
  if (/^[a-z]+:\/\//.test(s) || s.startsWith('#') || s.startsWith('mailto:')) return false;
  return s.includes('/') || PATH_EXT.test(s);
}
for (const name of skillDirs) {
  const dir = path.join(skillsDir, name);
  for (const f of walk(dir).filter((x) => x.endsWith('.md'))) {
    const lines = read(f).split('\n');
    let inFence = false;
    lines.forEach((line, i) => {
      if (/^\s*```/.test(line)) { inFence = !inFence; return; }
      const cands = [];
      for (const m of line.matchAll(/`([^`]+)`/g)) cands.push({ t: m[1], tick: true });
      for (const m of line.matchAll(/\]\(([^)\s]+)\)/g)) cands.push({ t: m[1], tick: false });
      for (let { t, tick } of cands) {
        t = t.replace(/[#?].*$/, '').replace(/[.,;:]$/, '');
        if (!t) continue;
        if (!inFence && tick && /^[a-z]+(-[a-z0-9]+)+$/.test(t) && !skillDirs.includes(t) && !agentNames.includes(t)) {
          const verbs = new Set(skillDirs.map((s) => s.split('-')[0]));
          if (verbs.has(t.split('-')[0])) warn('skill-ref', f, `\`${t}\` looks like a skill but does not exist`, i + 1);
        }
        t = t.replace(/^@/, '');
        if (EXEMPT_NAMES.has(t)) continue;
        if (!isPathLike(t)) continue;
        if (EXEMPT_PREFIXES.some((p) => t.startsWith(p))) continue;
        if (t.startsWith('/') || t.startsWith('~') || t.startsWith('..')) {
          if (t.startsWith('..') || t.startsWith('/') || t.startsWith('~')) {
            if (t.startsWith('/') && !tick) { /* absolute urls path */ }
            err('links', f, `path "${t}" points outside the skill folder`, i + 1);
          }
          continue;
        }
        const target = path.resolve(path.dirname(f), t);
        if (!target.startsWith(dir + path.sep)) err('links', f, `path "${t}" resolves outside the skill folder`, i + 1);
        else if (!exists(target)) err('links', f, `path "${t}" does not exist in the skill folder`, i + 1);
      }
    });
  }
}

// 6. Duplication
{
  const files = [
    ...(exists(agentsMd) ? [agentsMd] : []),
    ...skillDirs.flatMap((n) => walk(path.join(skillsDir, n)).filter((x) => x.endsWith('.md'))),
    ...agentFiles,
  ];
  const seen = new Map();
  const reported = new Set();
  for (const f of files) {
    read(f).split('\n').forEach((raw, i) => {
      const norm = raw.replace(/^\s*(?:[-*+]|\d+\.)\s+/, '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (norm.split(' ').length < 10) return;
      const prev = seen.get(norm);
      if (!prev) { seen.set(norm, { f, i: i + 1 }); return; }
      if (prev.f !== f && !reported.has(norm + f)) {
        reported.add(norm + f);
        warn('duplication', f, `line duplicates ${path.relative(ROOT, prev.f)}:${prev.i}`, i + 1);
      }
    });
  }
}

// 8. Adapter staleness
{
  const b = path.join(ROOT, 'scripts', 'build-adapters.mjs');
  if (exists(b)) {
    const r = spawnSync(process.execPath, [b, '--check'], { cwd: ROOT, encoding: 'utf8' });
    if (r.status !== 0) err('adapters', b, `build-adapters --check exited ${r.status}: ${(r.stdout + r.stderr).trim().split('\n')[0]}`);
  }
}

// 10. Installed collisions
if (flag('--installed')) {
  const home = os.homedir();
  const dirs = ['.claude/skills', '.agents/skills', '.config/opencode/skills', '.pi/agent/skills'];
  for (const d of dirs) {
    for (const e of lsdir(path.join(home, d))) {
      if (skillDirs.includes(e.name)) warn('installed', path.join(home, d, e.name), `collides with system skill "${e.name}"`);
    }
  }
}

for (const i of issues) console.log(`${i.level} ${i.check} ${i.loc} ${i.msg}`);
const errors = issues.filter((i) => i.level === 'ERROR').length;
console.log(`lint: ${errors} error(s), ${issues.length - errors} warning(s)`);
process.exit(errors ? 1 : 0);
