#!/usr/bin/env node
// Usage ledger: how often each skill was used, per agent. Names and counts only; no prompt or file content is kept.
// Reads local history read-only: Claude Code and Pi transcripts, Codex rollouts, the OpenCode database (sqlite3 -readonly),
// and the skill-hint log written by hooks/skill-hint.mjs.
// With --repo it adds field measures for that repo: owner and guard prompts from Claude Code transcripts, and pull
// request results from GitHub through `gh`, read-only.
// Usage: node scripts/usage-report.mjs [--home DIR] [--days N] [--out FILE] [--repo OWNER/NAME]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const NAME = /^[a-z0-9][a-z0-9:_-]{0,63}$/i;
const ok = (n) => typeof n === 'string' && NAME.test(n);

function* files(dir, ext) {
  let ents = [];
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* files(p, ext);
    else if (e.name.endsWith(ext)) yield p;
  }
}
const recent = (p, since) => { try { return fs.statSync(p).mtimeMs >= since; } catch { return false; } };
const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);

// Resuming or forking a session copies earlier entries into a new file under the same uuid.
const firstSeen = () => { const seen = new Set(); return (id) => !id || (!seen.has(id) && !!seen.add(id)); };

// Trying the system out leaves transcripts too, and they would be counted as real use. A session is a test when it ran in
// the system's temp folder or in `.agent-work/` scratch; `.agent-work/wt-*` is where real work's worktrees live.
// Only Claude Code is filtered: eval runs of the other agents keep their history out of the home folder.
// shortcut: known by folder only, mark test sessions explicitly if tests start running somewhere else.
const TEMP = [...new Set(['/tmp', '/var/tmp', os.tmpdir()])];
export const isTestSession = (cwd) => typeof cwd === 'string'
  && (TEMP.some((t) => cwd === t || cwd.startsWith(t + path.sep)) || /[\\/]\.agent-work[\\/](?!wt-)/.test(cwd));

// `tests`, when given, collects the calls left out.
export function claudeCounts(home, since, tests = new Map()) {
  const m = new Map(), isNew = firstSeen();
  for (const f of files(path.join(home, '.claude/projects'), '.jsonl')) {
    if (!recent(f, since)) continue;
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      if (!line.includes('"name":"Skill"')) continue;
      try {
        const d = JSON.parse(line), c = d?.message?.content;
        if (d?.type === 'api-request-blob') continue; // a raw copy of messages the transcript already holds
        // A copy can get a new uuid, but the call keeps its id.
        if (Array.isArray(c)) for (const x of c) if (x?.type === 'tool_use' && x.name === 'Skill' && ok(x.input?.skill) && isNew(x.id ?? d.uuid)) bump(isTestSession(d.cwd) ? tests : m, x.input.skill);
      } catch { /* skip */ }
    }
  }
  return m;
}

// Codex and Pi load a skill by reading its SKILL.md; count those reads in tool calls only.
const SKILL_READ = /skills\/([a-z0-9][a-z0-9_-]*)\/SKILL\.md/gi;
export function fileReadCounts(dir, since, isCall) {
  const m = new Map();
  for (const f of files(dir, '.jsonl')) {
    if (!recent(f, since)) continue;
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      if (!isCall(line)) continue;
      const seen = new Set();
      for (const mm of line.matchAll(SKILL_READ)) seen.add(mm[1]);
      for (const n of seen) bump(m, n);
    }
  }
  return m;
}
export const codexCounts = (home, since) => fileReadCounts(path.join(home, '.codex/sessions'), since, (l) => /"type":"(function_call|local_shell_call|custom_tool_call)"/.test(l));
export const piCounts = (home, since) => fileReadCounts(path.join(home, '.pi/agent/sessions'), since, (l) => /"type":"toolCall"|"toolCall"|"tool_call"|"toolUse"/.test(l) && !/"role":"user"/.test(l));

export function opencodeCounts(home, since) {
  const m = new Map();
  if (!Number.isFinite(since)) return m;
  const db = path.join(home, '.local/share/opencode/opencode.db');
  if (!fs.existsSync(db)) return m;
  try {
    const out = execFileSync('sqlite3', ['-readonly', db,
      `select json_extract(data,'$.state.input.name'), count(*) from part where json_extract(data,'$.tool')='skill' and time_created >= ${Math.floor(since)} group by 1`],
    { encoding: 'utf8', timeout: 60000 });
    for (const l of out.split('\n')) { const [n, c] = l.split('|'); if (ok(n)) m.set(n, Number(c)); }
  } catch { /* sqlite3 missing or db busy: report nothing */ }
  return m;
}

export function hintCounts(home, since) {
  const m = new Map();
  const f = path.join(home, '.engineering-system/usage/hints.log');
  let t = '';
  try { t = fs.readFileSync(f, 'utf8'); } catch { return m; }
  for (const l of t.split('\n')) {
    const [ts, names] = l.split('\t');
    if (!names || Date.parse(ts) < since) continue;
    for (const n of names.split(',')) if (ok(n)) bump(m, n);
  }
  return m;
}

// A guard's reason can hold a path or a branch name, so only these fixed names are kept.
const GUARD_KINDS = [
  ['protected path', /matches \.agent-protected-paths/],
  ['merge', /^(gh pr merge|gh api (pull request|branch|graphql) merge)\b|^\w+ \(merge\)/],
  ['push', /^(force push|push|git push)\b/],
  ['rm -rf', /^rm -rf\b/],
  ['git discard', /^git (reset|clean|checkout|restore|stash|worktree|branch)\b/],
  ['deploy', /\bdeploy\b.* \(ask-first|^(vercel|terraform|tofu|pulumi|kubectl|helm) /],
  ['database', /^(psql|mysql|mariadb|sqlite3|mongosh|redis-cli)\b/],
  ['sudo', /^sudo\b/],
  ['unparseable', /^unparseable command/],
];
export const guardKind = (reason) => GUARD_KINDS.find(([, re]) => re.test(reason))?.[0] ?? 'other';

const NOT_TYPED = /^\s*(<[a-z][\w-]*[\s>]|This session is being continued|Another Claude session sent|\[Request interrupted)/;
function isOwnerPrompt(d) {
  const origin = (d.attachment ?? d).origin?.kind;
  if (d.isSidechain || d.isMeta) return false;
  if (d.attachment) return d.attachment.type === 'queued_command' && origin === 'human'; // typed while the agent worked
  if (d.type !== 'user' || (origin && origin !== 'human')) return false;
  const c = d.message?.content;
  const text = typeof c === 'string' ? c : (Array.isArray(c) ? c : []).filter((x) => x?.type === 'text').map((x) => x.text).join('\n');
  return text.trim() !== '' && (origin === 'human' || !NOT_TYPED.test(text));
}
// The transcript may name the hook only as "command hook", so our guards are known by their wording.
const OUR_GUARD = /\(ask-first per engineering rules\)|matches \.agent-protected-paths/;
function guardReason(d) {
  const a = d.attachment;
  if (a?.hookEvent !== 'PreToolUse' || !OUR_GUARD.test(a.stdout ?? '')) return null;
  const h = JSON.parse(a.stdout).hookSpecificOutput;
  return h?.permissionDecision === 'ask' ? String(h.permissionDecisionReason) : null;
}

// The GitHub repo a session ran in. A removed worktree is looked up through the folder that held it.
// shortcut: a deleted worktree kept beside its repo is not found, record the repo per session if that matters.
function repoFinder() {
  const cache = new Map();
  return (cwd) => {
    let dir = String(cwd ?? '');
    if (!path.isAbsolute(dir)) return '';
    while (!fs.existsSync(dir)) dir = path.dirname(dir);
    if (!cache.has(dir)) {
      let url = '';
      try { url = execFileSync('git', ['-C', dir, 'remote', 'get-url', 'origin'], { encoding: 'utf8', timeout: 10000, stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* not a repo */ }
      cache.set(dir, url.match(/github\.com[:/](.+?)(?:\.git)?\/?$/)?.[1].toLowerCase() ?? '');
    }
    return cache.get(dir);
  };
}

export function sessionCounts(home, repo, since) {
  const isNew = firstSeen(), repoOf = repoFinder(), guards = new Map();
  let prompts = 0;
  for (const f of files(path.join(home, '.claude/projects'), '.jsonl')) {
    if (!recent(f, since)) continue;
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      if (!line.includes('"type":"user"') && !line.includes('"type":"attachment"')) continue;
      try {
        const d = JSON.parse(line), prompt = isOwnerPrompt(d), reason = guardReason(d);
        if ((!prompt && reason === null) || !(Date.parse(d.timestamp) >= since) || repoOf(d.cwd) !== repo.toLowerCase() || !isNew(d.uuid)) continue;
        if (prompt) prompts++; else bump(guards, guardKind(reason));
      } catch { /* skip */ }
    }
  }
  return { prompts, guards };
}

const DAY = 86400000, MAX_PRS = 200, MAX_RUNS = 1000;
const gh = (...args) => JSON.parse(execFileSync('gh', args, { encoding: 'utf8', timeout: 120000, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }));

// true or false for the first commit whose CI finished; null when no run is on record for this pull request.
function firstRunGreen(pr, runs) {
  const mine = runs.filter((r) => r.headBranch === pr.headRefName && r.conclusion && !['skipped', 'cancelled'].includes(r.conclusion)
    && Date.parse(r.createdAt) >= Date.parse(pr.createdAt) - 60000 && r.createdAt <= pr.mergedAt)
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  if (!mine.length) return null;
  return mine.filter((r) => r.headSha === mine[0].headSha).every((r) => r.attempt === 1 && ['success', 'neutral'].includes(r.conclusion));
}

export function fieldMeasures(home, repo, days) {
  const now = Date.now(), since = now - days * DAY;
  const { prompts, guards } = sessionCounts(home, repo, since);
  const kinds = [...guards].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}: ${n}`).join(', ');
  const guardLine = `- Guard prompts: ${[...guards.values()].reduce((a, b) => a + b, 0)}${kinds ? ` (${kinds})` : ''}`;
  const head = [`## Field measures: ${repo}`, '', 'Claude Code sessions on this machine only. Work done elsewhere has pull requests here but no prompts.', ''];
  let prs, runs;
  try {
    prs = gh('pr', 'list', '-R', repo, '--state', 'merged', '--search', `merged:>=${new Date(since).toISOString().slice(0, 10)}`, '--limit', String(MAX_PRS), '--json', 'number,title,createdAt,mergedAt,headRefName,files');
    runs = gh('run', 'list', '-R', repo, '--event', 'pull_request', '--limit', String(MAX_RUNS), '--json', 'headBranch,headSha,conclusion,createdAt,attempt');
  } catch {
    return [...head, `- Owner prompts: ${prompts}`, guardLine, '- Missing, because `gh` gave no answer: prompts per merged pull request, first CI run, reverts, follow-up fixes', ''].join('\n');
  }
  const oldest = runs.length < MAX_RUNS ? '' : runs.reduce((a, r) => (r.createdAt < a ? r.createdAt : a), '9');
  const first = prs.filter((p) => p.createdAt >= oldest).map((p) => firstRunGreen(p, runs)).filter((g) => g !== null);
  const over = prs.filter((p) => Date.parse(p.mergedAt) + 14 * DAY <= now);
  const followed = over.filter((p) => prs.some((q) => /^(hot|bug)?fix\b/i.test(q.title) && q.mergedAt > p.mergedAt
    && Date.parse(q.mergedAt) - Date.parse(p.mergedAt) <= 14 * DAY && q.files.some((f) => p.files.some((g) => g.path === f.path))));
  return [...head,
    `- Owner prompts: ${prompts}, for ${prs.length} merged pull requests${prs.length ? ` (${(prompts / prs.length).toFixed(1)} each)` : ''}`,
    guardLine,
    `- First CI run green: ${first.filter(Boolean).length} of ${first.length} with a finished run`,
    `- Reverts: ${prs.filter((p) => /^revert\b/i.test(p.title)).length}`,
    `- Followed by a fix within 14 days: ${followed.length} of ${over.length} whose 14 days are over (a later "fix" pull request touched one of the same files, so read each one)`,
    ...(prs.length === MAX_PRS ? [`- Only the newest ${MAX_PRS} pull requests were read. Use a shorter window.`] : []),
    ''].join('\n');
}

export function report(home, days = 30) {
  const since = Date.now() - days * 86400000;
  const tests = new Map();
  const sources = {
    'claude-code': claudeCounts(home, since, tests),
    codex: codexCounts(home, since),
    opencode: opencodeCounts(home, since),
    pi: piCounts(home, since),
    'skill-hints shown': hintCounts(home, since),
  };
  const installed = new Set();
  for (const d of ['.claude/skills', '.agents/skills', '.gemini/config/skills', '.config/opencode/skills']) {
    try { for (const n of fs.readdirSync(path.join(home, d))) if (ok(n)) installed.add(n); } catch { /* absent */ }
  }
  const used = new Set();
  for (const [k, m] of Object.entries(sources)) if (k !== 'skill-hints shown') for (const n of m.keys()) used.add(n);
  const lines = [`# Skill usage, last ${days} days`, '', 'Names and counts only. Reads: skill calls (Claude Code, OpenCode), SKILL.md reads (Codex, Pi), hints shown.', ''];
  for (const [k, m] of Object.entries(sources)) {
    lines.push(`## ${k}`);
    const rows = [...m].sort((a, b) => b[1] - a[1]);
    lines.push(rows.length ? rows.map(([n, c]) => `- ${n}: ${c}`).join('\n') : '- none');
    if (k === 'claude-code' && tests.size) lines.push('', `Left out: ${[...tests.values()].reduce((a, b) => a + b, 0)} calls from test sessions (temp folders and \`.agent-work/\` scratch).`);
    lines.push('');
  }
  const idle = [...installed].filter((n) => !used.has(n)).sort();
  lines.push('## Installed but not used in this window', idle.length ? idle.join(', ') : 'none', '', 'Not used means no evidence in the history above, not proof of no value. Review before removing.');
  return lines.join('\n') + '\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const opt = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
  const home = opt('--home', os.homedir());
  const days = Number(opt('--days', 30));
  const repos = a.flatMap((x, i) => (x === '--repo' ? [a[i + 1] ?? ''] : []));
  const bad = repos.find((r) => !/^\w[\w.-]*\/[\w.-]+$/.test(r));
  if (bad !== undefined) { console.error(`--repo needs OWNER/NAME, got "${bad}"`); process.exit(2); }
  const text = [report(home, days), ...repos.map((r) => fieldMeasures(home, r, days))].join('\n');
  const out = opt('--out', path.join(home, '.engineering-system/usage', `report-${new Date().toISOString().slice(0, 10)}.md`));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, text);
  process.stdout.write(text + `\nSaved to ${out}\n`);
}
