#!/usr/bin/env node
// UserPromptSubmit hook: notify once when a newer engineering-system VERSION exists upstream.
// Compares the repo's VERSION file against the default branch on the git remote (GitHub only).
// Remote results are cached for 24h in ~/.engineering-system/update-check.json so the hook
// stays cheap. Fails open: any error exits 0 with no output. --check prints status for humans.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_PATH = path.join(os.homedir(), '.engineering-system', 'update-check.json');
const CACHE_MS = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 2500;

export function localVersion(root = ROOT) {
  try { return fs.readFileSync(path.join(root, 'VERSION'), 'utf8').trim(); } catch { return null; }
}

// owner/repo from a git remote URL (https or ssh forms); null for anything else.
export function githubRepo(remoteUrl) {
  const m = String(remoteUrl ?? '').match(/github\.com[:/]([^/]+)\/([^/.]+?)(?:\.git)?$/);
  return m ? { owner: m[1], repo: m[2] } : null;
}

export function parseVersion(v) {
  const m = String(v ?? '').trim().match(/^(\d+)\.(\d+)\.(\d+)/);
  return m ? [+m[1], +m[2], +m[3]] : null;
}

export function isNewer(remote, local) {
  const r = parseVersion(remote), l = parseVersion(local);
  if (!r || !l) return false;
  for (let i = 0; i < 3; i++) if (r[i] !== l[i]) return r[i] > l[i];
  return false;
}

function git(args, root = ROOT) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 }).trim();
}

// Default branch name via ls-remote symref; falls back to main.
export function defaultBranch(root = ROOT, run = git) {
  try {
    const out = run(['ls-remote', '--symref', 'origin', 'HEAD'], root);
    const m = out.match(/refs\/heads\/(\S+)\s+HEAD/);
    if (m) return m[1];
  } catch { /* offline or no remote */ }
  return 'main';
}

async function fetchText(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) return null;
  return (await res.text()).trim();
}

// Returns { version, fetchedAt } from cache when fresh, else fetches and caches.
// Injected fetchImpl/runCache for tests.
export async function remoteVersion({ root = ROOT, cachePath = CACHE_PATH, now = Date.now(), fetchImpl = fetchText, run = git } = {}) {
  if (process.env.ES_UPDATE_CHECK === '0') return { version: null, fetchedAt: now };
  let cache = null;
  try { cache = JSON.parse(fs.readFileSync(cachePath, 'utf8')); } catch { /* no cache */ }
  // Fresh hits last 24h; cached failures only 1h so an offline blip doesn't hide updates.
  const ttl = cache?.version ? CACHE_MS : 60 * 60 * 1000;
  if (cache && now - (cache.fetchedAt ?? 0) < ttl) return cache;
  let version = null;
  try {
    const gh = githubRepo(run(['remote', 'get-url', 'origin'], root));
    if (gh) {
      const branch = defaultBranch(root, run);
      version = await fetchImpl(`https://raw.githubusercontent.com/${gh.owner}/${gh.repo}/${branch}/VERSION`);
      if (version && !parseVersion(version)) version = null;
    }
  } catch { /* offline: keep quiet */ }
  const next = { version, fetchedAt: now };
  try { fs.mkdirSync(path.dirname(cachePath), { recursive: true }); fs.writeFileSync(cachePath, JSON.stringify(next)); } catch { /* read-only home */ }
  return next;
}

// Agents run from a release folder, or straight from a clone of the repo.
export const updateCommand = (root = ROOT) => root.endsWith(path.join('.engineering-system', 'release'))
  ? `node ${root}/scripts/install.mjs --release latest --apply`
  : `cd ${root} && git pull && node scripts/install.mjs --apply (add --agent for others than Claude Code and Codex)`;

export function hintLine(local, remote, root = ROOT) {
  return `engineering-system update available: v${remote} (installed v${local}). Update: ${updateCommand(root)}`;
}

// Pure decision: should we print the hint? Notifies once per remote version.
export function shouldNotify({ local, remote, notified }) {
  return isNewer(remote, local) && notified !== remote;
}

function readStdin() {
  try { return fs.readFileSync(0, 'utf8'); } catch { return ''; }
}

// Returns the one-line notice when a newer upstream VERSION exists, else null.
// Notifies once per remote version (tracked in the cache file).
export async function updateNotice({ root = ROOT, cachePath = CACHE_PATH, now = Date.now(), fetchImpl = fetchText, run = git } = {}) {
  const local = localVersion(root);
  if (!local) return null;
  const remote = await remoteVersion({ root, cachePath, now, fetchImpl, run });
  let cache = null;
  try { cache = JSON.parse(fs.readFileSync(cachePath, 'utf8')); } catch { /* ignore */ }
  if (!shouldNotify({ local, remote: remote?.version, notified: cache?.notified })) return null;
  try {
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath, JSON.stringify({ ...remote, notified: remote.version }));
  } catch { /* read-only home */ }
  return hintLine(local, remote.version, root);
}

async function main() {
  const local = localVersion();
  if (process.argv.includes('--check')) {
    const remote = await remoteVersion();
    console.log(`installed: ${local ?? 'unknown'}   remote: ${remote?.version ?? 'unreachable'}`);
    if (isNewer(remote?.version, local)) console.log(hintLine(local, remote.version));
    return;
  }
  const line = await updateNotice();
  if (!line) return;
  // Devin CLI hooks expect JSON additionalContext; Claude Code/Codex take plain stdout.
  if (process.env.DEVIN_PROJECT_DIR) {
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: line } }));
  } else {
    console.log(line);
  }
}

// Hook mode: consume stdin so the agent doesn't see a broken pipe, fail open on any error.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  readStdin();
  main().catch(() => {}).finally(() => process.exit(0));
}
