// Classifies file edits: protected paths ask, high-confidence secrets in the new content deny.
// Pure except for reading the project's `.agent-protected-paths`.
import fs from 'node:fs';
import path from 'node:path';

export const EDIT_TOOL_NAMES = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
export const PROTECTED_FILE = '.agent-protected-paths';

// High-confidence only: each pattern has a recognizable prefix or header.
export const SECRET_PATTERNS = [
  ['PEM private key', /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/],
  ['AWS access key ID', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['GitHub token', /\b(?:gh[pous]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,})/],
  ['Slack token', /\bxox[abpr]-[A-Za-z0-9-]{10,}/],
  ['Stripe live key', /\bsk_live_[A-Za-z0-9]{16,}/],
  ['Anthropic or OpenAI key', /\bsk-(?:ant|proj)-[A-Za-z0-9_-]{20,}/],
  ['JWT assigned to a secret, token or password', /(?:secret|token|password)\w*["']?\s*[:=]\s*["']?eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/i],
];
const FAKE_WORD = /\b(fake|example|dummy|test)\b/i;
const TEST_PATH = /(^|\/)(tests?|__tests__|spec|specs|fixtures?|__fixtures__)\//i;

export const pathOf = (input) => input?.tool_input?.file_path ?? input?.tool_input?.notebook_path ?? '';

// New content the edit would write, as a list of strings.
export function contentsOf(input) {
  const t = input?.tool_input ?? {};
  if (Array.isArray(t.edits)) return t.edits.map((e) => String(e.new_string ?? ''));
  return [t.content, t.new_string, t.new_source].filter((x) => typeof x === 'string');
}

// First secret-shaped match, skipping a line that carries a whole word fake/example/dummy/test in a test or fixture path.
export function findSecret(text, filePath) {
  const testy = TEST_PATH.test(filePath) || /\.(test|spec)\.[a-z]+$/i.test(filePath);
  for (const line of text.split('\n')) {
    for (const [name, re] of SECRET_PATTERNS) {
      if (re.test(line) && !(testy && FAKE_WORD.test(line))) return name;
    }
  }
  return null;
}

// gitignore-style glob to RegExp: `*` and `?` stay inside a segment, `**` crosses them,
// a leading `/` anchors to the config's directory, a pattern with no `/` matches at any depth, a trailing `/` means a directory.
export function globToRegExp(glob) {
  let g = glob;
  const dirOnly = g.endsWith('/');
  if (dirOnly) g = g.slice(0, -1);
  const anchored = g.startsWith('/') || g.includes('/');
  g = g.replace(/^\//, '');
  let re = '';
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === '*' && g[i + 1] === '*') { re += '.*'; i++; if (g[i + 1] === '/') i++; }
    else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp((anchored ? '^' : '(^|/)') + re + (dirOnly ? '/' : '(/|$)'));
}

// Every rules file from startDir up to the repo root, so one in a subfolder adds rules and never removes any.
export function loadProtected(startDir) {
  const found = [];
  for (let d = path.resolve(startDir || '.'); ; d = path.dirname(d)) {
    const f = path.join(d, PROTECTED_FILE);
    if (fs.existsSync(f)) {
      const rules = fs.readFileSync(f, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
        .map((l) => ({ neg: l.startsWith('!'), re: globToRegExp(l.replace(/^!/, '')) }));
      found.push({ dir: d, rules });
    }
    if (fs.existsSync(path.join(d, '.git')) || path.dirname(d) === d) return found;
  }
}

export function isProtected(filePath, cfg) {
  if (!cfg || !filePath) return false;
  const rel = path.relative(cfg.dir, path.resolve(cfg.dir, filePath)).split(path.sep).join('/');
  if (rel.startsWith('..')) return false;
  let hit = false;
  for (const r of cfg.rules) if (r.re.test(rel + (rel.endsWith('/') ? '' : ''))) hit = !r.neg;
  return hit;
}

// The path with links resolved, for a file or a link target that may not exist yet.
function realPath(p, hops = 0) {
  try { return fs.realpathSync(p); } catch { /* missing, or a link to something missing */ }
  if (path.dirname(p) === p || hops > 40) return p;
  const dir = realPath(path.dirname(p), hops + 1);
  let target; try { target = fs.readlinkSync(p); } catch { return path.join(dir, path.basename(p)); }
  return realPath(path.resolve(dir, target), hops + 1);
}

// Returns { decision: 'allow' | 'ask' | 'deny', reason }.
export function classifyEdit(input) {
  if (!EDIT_TOOL_NAMES.has(input?.tool_name)) return { decision: 'allow' };
  const file = pathOf(input);
  for (const text of contentsOf(input)) {
    const name = findSecret(text, file);
    if (name) return { decision: 'deny', reason: `Blocked: the new content of ${file || 'this edit'} holds what looks like a secret (${name}). Read it from an environment variable or the secret store instead. In a test or fixture file, mark the line with the word fake, example, dummy or test.` };
  }
  // Rules of the repo that holds the file, as named and with links resolved, plus those of the session's folder.
  const named = path.resolve(input.cwd || '.', file), real = realPath(named);
  const hit = file && [[named, path.dirname(named)], [real, path.dirname(real)], [named, input.cwd]].some(([p, from]) => loadProtected(from).some((cfg) => isProtected(p, cfg)));
  if (hit) return { decision: 'ask', reason: `${file} matches ${PROTECTED_FILE} (generated, frozen or infrastructure code). Approve this edit only if the owner asked for a change here.` };
  return { decision: 'allow' };
}
