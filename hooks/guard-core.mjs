// Stops the few shell commands that cannot be undone and that nothing else catches. Everything else belongs to the
// agent's own permission mode, and merges to GitHub's branch protection. The list is the same for every agent and never
// depends on a mode: an `ask` overrides the mode the owner chose, and where nobody can answer it is a refusal.
// Pure except for optional lookups: git state, and kubectl's current context.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const PROTECTED = /^(main|master|develop|trunk|release([/-]?v?\d.*)?|prod(uction)?([/-].*)?)$/;
const LOCAL_KUBE = /^(kind-.*|minikube|docker-desktop|k3d-.*|rancher-desktop)$/;
const DB_CLIENTS = new Set(['psql', 'mysql', 'mariadb', 'sqlite3', 'mongosh', 'redis-cli', 'cqlsh']);
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash']);
const WRAP_SKIP = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{', '}', 'fi', 'done', 'exec']);

class ParseError extends Error {}

// ---------- tokenizer ----------
function extractHeredocs(raw) {
  const bodies = [];
  const out = [];
  const lines = raw.split('\n');
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    const re = /<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/g;
    let m;
    const found = [];
    while ((m = re.exec(line))) {
      if (line[m.index + 2] === '<') continue; // here-string <<<
      found.push({ tag: m[2], strip: line.slice(m.index, m.index + 3) === '<<-' });
    }
    if (found.length) {
      let idx = 0;
      line = line.replace(re, () => ` __HEREDOC_${bodies.length + idx++}__ `);
      for (const f of found) {
        const body = [];
        let j = i + 1;
        while (j < lines.length && (f.strip ? lines[j].trim() : lines[j]) !== f.tag) body.push(lines[j++]);
        bodies.push(body.join('\n'));
        i = Math.min(j, lines.length);
      }
    }
    out.push(line);
  }
  return { text: out.join('\n'), bodies };
}

const GROUP_OPEN = new Set(['{', 'if', 'while', 'until', 'for', 'case']);
const GROUP_CLOSE = new Set(['}', 'fi', 'done', 'esac']);
const GROUP_LEAD = new Set(['do', 'then', 'else', 'elif', '!', 'time']); // a group can start right after one of these
function tokenize(text) {
  const segs = [];
  const subs = [];
  let words = [];
  let cur = '';
  let inWord = false;
  let sep = '';
  let redir = new Set(), isRedir = false, redirNext = false; // which words are redirects (`2>`, `>/dev/null`) or their targets
  const pushWord = () => {
    if (inWord) {
      const op = isRedir && !cur.startsWith('<<<'); // a here-string is input worth reading
      if (op || redirNext) redir.add(words.length);
      redirNext = op && /[<>]$/.test(cur);
      words.push(cur);
    }
    cur = ''; inWord = false; isRedir = false;
  };
  // Command lists, so that `&` marks everything it sends to the background: `a && b &`, `(a; b) > log &`, `for ... done &`.
  let list = 0; // index of the first segment of the current list
  const outer = []; // the same for each enclosing group
  const pushSeg = (nextSep) => {
    pushWord();
    if (words.length) {
      segs.push({ words, sep, bg: false, redir });
      if (GROUP_CLOSE.has(words[0])) list = outer.pop() ?? list;
      for (const w of words) {
        if (GROUP_OPEN.has(w)) { outer.push(list); list = segs.length - 1; }
        else if (!GROUP_LEAD.has(w)) break;
      }
    }
    if (nextSep === '&') for (const s of segs.slice(list)) s.bg = true;
    if (nextSep === '&' || nextSep === ';') list = segs.length;
    words = []; redir = new Set(); redirNext = false;
    sep = nextSep;
  };
  const balanced = (start) => { // text[start] === '(' ; returns index of matching ')', ignoring quoted text
    let depth = 0;
    for (let k = start; k < text.length; k++) {
      const d = text[k];
      if (d === '\\') k++;
      else if (d === "'") { k = text.indexOf("'", k + 1); if (k < 0) break; }
      else if (d === '"') { for (k++; k < text.length && text[k] !== '"'; k++) { if (text[k] === '\\') k++; else if (text[k] === '$' && text[k + 1] === '(') k = balanced(k + 1); } }
      else if (d === '(') depth++;
      else if (d === ')' && --depth === 0) return k;
    }
    throw new ParseError('unbalanced $(');
  };
  // What a substitution leaves in the word: unknown, except a temp folder, the current folder and the current branch.
  const mark = (sub) => {
    subs.push(sub);
    if (/^\s*mktemp\b/.test(sub)) return '/tmp/__SUB__';
    if (/^\s*(git\s+rev-parse\s+--show-toplevel|pwd)\s*$/.test(sub)) return '.';
    return /^\s*git\s+(branch\s+--show-current|rev-parse\s+--abbrev-ref\s+HEAD|symbolic-ref\s+--short\s+HEAD)\s*$/.test(sub) ? 'HEAD' : '__SUB__';
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\\' && text[i + 1] === '\n') { i++; continue; } // a line continuation leaves nothing behind
    if (c === '\\') { if (i + 1 < text.length) { cur += text[++i]; inWord = true; } continue; }
    if (c === '$' && text[i + 1] === "'") { // $'it\'s'
      let k = i + 2;
      for (; k < text.length && text[k] !== "'"; k++) { if (text[k] === '\\') k++; cur += text[k] ?? ''; }
      if (k >= text.length) throw new ParseError('unbalanced quote');
      inWord = true; i = k; continue;
    }
    if (c === "'") {
      const e = text.indexOf("'", i + 1);
      if (e < 0) throw new ParseError('unbalanced quote');
      cur += text.slice(i + 1, e); inWord = true; i = e; continue;
    }
    if (c === '"') {
      inWord = true;
      let k = i + 1;
      for (;; k++) {
        if (k >= text.length) throw new ParseError('unbalanced quote');
        const d = text[k];
        if (d === '\\') { if (text[++k] !== '\n') cur += text[k] ?? ''; continue; }
        if (d === '"') break;
        if (d === '$' && text[k + 1] === '(') { const e = balanced(k + 1); cur += mark(text.slice(k + 2, e)); k = e; continue; }
        if (d === '`') { const e = text.indexOf('`', k + 1); if (e < 0) throw new ParseError('unbalanced backtick'); cur += mark(text.slice(k + 1, e)); k = e; continue; }
        cur += d;
      }
      i = k; continue;
    }
    if (c === '$' && text[i + 1] === '(') {
      const e = balanced(i + 1); cur += mark(text.slice(i + 2, e)); inWord = true; i = e; continue;
    }
    if (c === '`') {
      const e = text.indexOf('`', i + 1);
      if (e < 0) throw new ParseError('unbalanced backtick');
      cur += mark(text.slice(i + 1, e)); inWord = true; i = e; continue;
    }
    if (c === '#' && !inWord) { while (i < text.length && text[i] !== '\n') i++; i--; continue; }
    if (c === ' ' || c === '\t') { pushWord(); continue; }
    if (c === '\n' || c === ';') { pushSeg(';'); continue; }
    if (c === '(' && /^\w+\+?=$/.test(cur)) { // an array: kept as one value with spaces
      const e = balanced(i), inner = tokenize(text.slice(i + 1, e).replace(/\n/g, ' '));
      subs.push(...inner.subs);
      cur += inner.segs.flatMap((s) => s.words).map((w) => w.replace(/^~(?=\/|$)/, () => '$HOME')).join(' ');
      i = e; continue;
    }
    if (c === '(') { pushSeg(''); outer.push(list); list = segs.length; continue; }
    if (c === ')') { pushSeg(''); list = outer.pop() ?? list; continue; }
    if (c === '|') { if (text[i + 1] === '|') { i++; pushSeg('||'); } else { if (text[i + 1] === '&') i++; pushSeg('|'); } continue; }
    if (c === '&') {
      const prev = text[i - 1], next = text[i + 1];
      if (prev === '>' || prev === '<' || next === '>') { cur += c; inWord = true; continue; }
      if (next === '&') { i++; pushSeg('&&'); } else pushSeg('&');
      continue;
    }
    if (c === '>' || c === '<') {
      if (inWord && !/^(\d*|&)$|[<>&]$/.test(cur)) pushWord();
      isRedir = true;
    }
    cur += c; inWord = true;
  }
  pushSeg('');
  return { segs, subs };
}

// ---------- helpers ----------
const base = (p) => path.basename(p);
const isFlag = (w) => w.startsWith('-') && w.length > 1;
const ASSIGN = /^[A-Za-z_][A-Za-z0-9_]*\+?=/;
const assign = (w, env, from = env) => { // `X=1`, and `X+=1`, which an array keeps apart with a space
  const at = w.indexOf('='), add = w[at - 1] === '+', k = w.slice(0, add ? at - 1 : at), v = expand(w.slice(at + 1), from);
  env[k] = add && from[k] ? `${from[k]} ${v}` : v;
};

function nonFlags(args, valueFlags = []) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--') { out.push(...args.slice(i + 1)); break; }
    if (isFlag(a)) { if (valueFlags.includes(a)) i++; continue; }
    out.push(a);
  }
  return out;
}
// Fills in `~` and every variable whose value is known, as the shell would. An unknown one stays as written.
const expand = (w, env) => w.replace(/^~(?=\/|$)/, () => env.HOME).replace(/\$(?:\{([A-Za-z_]\w*)(?:\[[^\]]*\])?(?:(:?[-?])([^}]*))?\}|([A-Za-z_]\w*))/g, (m, a, op, other, b) => {
  const v = env[a ?? b];
  if (v) return v;
  return op?.endsWith('-') ? other.replace(/^~(?=\/|$)/, () => env.HOME) : m;
});
const UNKNOWN = /\$(\{[^}]*\}|\w+|[@*#?!$-])|__SUB__/g;
const isUnknown = (w) => w.search(UNKNOWN) >= 0;
const hasFlag = (args, ...names) => args.some((a) => names.some((n) => a === n || a.startsWith(n + '=')));
const shortCluster = (args, ch) => args.some((a) => /^-[A-Za-z]+$/.test(a) && a.includes(ch));
function flagValue(args, name) {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === name) return args[i + 1];
    if (args[i].startsWith(name + '=')) return args[i].slice(name.length + 1);
  }
  return undefined;
}

function git(dir, gargs) {
  const r = spawnSync('git', ['-C', dir, ...gargs], { encoding: 'utf8', timeout: 2000 });
  return r.status === 0 ? r.stdout : null;
}
const currentBranch = (dir) => { const o = git(dir, ['rev-parse', '--abbrev-ref', 'HEAD']); const b = o?.trim(); return b && b !== 'HEAD' ? b : null; };
const ask = (reason) => ({ decision: 'ask', reason });

// ---------- per-program rules ----------
function gitRule(args, ctx) {
  let dir = ctx.state.cwd;
  let i = 0;
  while (i < args.length && isFlag(args[i])) {
    const a = args[i];
    if (a === '-C') { dir = path.resolve(dir, args[i + 1] ?? '.'); i += 2; }
    else if (a === '-c' || a === '--git-dir' || a === '--work-tree' || a === '--namespace') i += 2;
    else i++;
  }
  const sub = args[i];
  const rest = args.slice(i + 1);
  if (!sub) return null;
  if (sub === 'push') {
    const many = hasFlag(rest, '--all', '--branches') || rest.some((a) => a.includes('*'));
    const plain = rest.includes('--force') || shortCluster(rest, 'f') || rest.some((a) => a.startsWith('+'));
    const force = plain || hasFlag(rest, '--force-with-lease');
    const pos = nonFlags(rest, ['--repo', '--receive-pack', '--exec', '-o', '--push-option']);
    const refspecs = pos.slice(1).flatMap((r) => r.split(/\s+/)).filter(Boolean);
    let targets = refspecs.map((r) => {
      let t = r.replace(/^\+/, '');
      if (t.includes(':')) t = t.split(':').pop();
      t = t.replace(/^refs\/heads\//, '');
      return t;
    });
    // A checkout earlier in the same command has not happened yet, so it is remembered instead of looked up.
    const here = () => ctx.state.branch.get(dir) ?? currentBranch(dir) ?? '$unknown';
    targets = targets.map((t) => (t === 'HEAD' || t === '' ? here() : t));
    if (!targets.length) targets = [here()];
    if (hasFlag(rest, '--mirror')) return ask('git push --mirror rewrites remote refs');
    const gone = hasFlag(rest, '--delete') || shortCluster(rest, 'd') ? targets : refspecs.filter((r) => r.startsWith(':')).map((r) => r.slice(1).replace(/^refs\/heads\//, ''));
    const lost = gone.find((x) => PROTECTED.test(x));
    if (lost) return ask(`delete of protected branch ${lost}`);
    if (force) {
      const t = targets.find((x) => PROTECTED.test(x));
      if (t) return ask(`force push to protected branch ${t}`);
      if (many) return ask('force push to every branch, protected ones included');
      // A lease refuses when the remote moved since the last fetch, so an unknown branch may use it.
      if (plain && targets.some(isUnknown)) return ask('force push to a branch this cannot read (name it, or push without force)');
    }
  }
  const made = rest.findIndex((a) => /^(-[bBcC]|--orphan|--create|--force-create)$/.test(a)); // `-b <new branch>`
  if (sub === 'checkout' || sub === 'switch') {
    const names = rest.includes('--') ? [] : nonFlags(rest);
    if (made >= 0) ctx.state.branch.set(dir, rest[made + 1]);
    else if (rest[0] === '-' || (names.length === 1 && isUnknown(names[0]))) ctx.state.branch.set(dir, '$unknown');
    // One name may be a file to restore, which leaves the branch as it is.
    else if (names.length === 1 && (PROTECTED.test(names[0]) || git(dir, ['for-each-ref', `refs/heads/${names[0]}`, `refs/remotes/*/${names[0]}`]))) ctx.state.branch.set(dir, names[0]);
  }
  if (sub === 'worktree' && rest[0] === 'add') {
    const [to, name] = nonFlags(rest.slice(1), ['-b', '-B', '--reason']);
    if (to) ctx.state.branch.set(path.resolve(dir, to), made >= 0 ? rest[made + 1] : name ?? path.basename(to));
  }
  return null;
}

function ghRule(args) {
  const pos = nonFlags(args, ['-R', '--repo']);
  const [a, b] = pos;
  if (a === 'repo' && ['delete', 'archive'].includes(b)) return ask(`gh repo ${b}`);
  if (a === 'repo' && b === 'sync' && hasFlag(args, '--force') && PROTECTED.test(flagValue(args, '--branch') ?? flagValue(args, '-b') ?? 'main')) return ask('gh repo sync --force');
  if (a === 'pr' && b === 'merge' && hasFlag(args, '--admin')) return ask('gh pr merge --admin skips branch protection');
  if (a === 'repo' && b === 'edit' && hasFlag(args, '--visibility')) return ask('gh repo edit --visibility');
  if (a === 'secret' && ['set', 'delete', 'remove'].includes(b)) return ask(`gh secret ${b}`);
  if (a === 'api') {
    const x = args.findIndex((a) => /^-[a-z]*X/.test(a)); // -X PUT, -XPUT, -iX PUT
    const method = (x >= 0 ? args[x].replace(/^-[a-z]*X=?/, '') || args[x + 1] || '' : flagValue(args, '--method') || (hasFlag(args, '-f', '-F', '--field', '--raw-field', '--input') ? 'POST' : 'GET')).toUpperCase();
    const endpoint = (re) => pos.slice(1).map((p) => p.replace(/\?.*$/, '')).find((p) => re.test(p));
    if (method === 'DELETE' && endpoint(/(^|\/)repos\/[^/]+\/[^/]+\/?$/)) return ask('gh api repo delete');
    if (method === 'PATCH' && endpoint(/(^|\/)repos\/[^/]+\/[^/]+\/?$/) && (hasFlag(args, '--input') || args.some((v) => /^(visibility|private|archived)=/.test(v)))) return ask('gh api repo visibility or archive');
    const ref = endpoint(/\/git\/refs\/heads\//)?.replace(/^.*\/git\/refs\/heads\//, '');
    if (ref && PROTECTED.test(ref) && (method === 'DELETE' || (method === 'PATCH' && (hasFlag(args, '--input') || args.includes('force=true'))))) return ask(`gh api ${method} on protected branch ${ref}`);
    const ep = endpoint(/repos\/.*\/(secrets(\/|$)|collaborators|rulesets|branches\/.*\/protection)/);
    if (ep && ['DELETE', 'PUT', 'PATCH', 'POST'].includes(method))
      return ask(`gh api ${method} on ${ep}`);
  }
  return null;
}

const KUBE_VALUE_FLAGS = ['-n', '--namespace', '--context', '--kubeconfig', '-s', '--server', '--cluster', '--user', '-f', '--filename', '-l', '--selector', '-o', '--output', '--kube-context'];
function kubeIsLocal(args, ctx) {
  let c = flagValue(args, '--context') ?? flagValue(args, '--kube-context');
  if (c === undefined) {
    if (ctx.kubeContext !== undefined) c = ctx.kubeContext;
    else {
      const r = spawnSync('kubectl', ['config', 'current-context'], { encoding: 'utf8', timeout: 2000 });
      c = r.status === 0 ? r.stdout.trim() : null;
    }
  }
  return c ? LOCAL_KUBE.test(c) : false;
}

function dbSqlRule(text) {
  const t = text;
  if (/\bDROP\s+(TABLE|DATABASE|SCHEMA)\b/i.test(t)) return 'DROP statement';
  if (/\bTRUNCATE\b/i.test(t)) return 'TRUNCATE';
  if (/\b(FLUSHALL|FLUSHDB)\b/i.test(t) || /dropDatabase/.test(t)) return 'flush/drop database';
  for (const stmt of t.split(';')) if (/\bDELETE\s+FROM\b/i.test(stmt) && !/\bWHERE\b/i.test(stmt)) return 'DELETE FROM without WHERE';
  return null;
}

function localDbUrl(v) {
  try {
    const h = new URL(v).hostname.replace(/^\[|\]$/g, '');
    return LOCAL_HOST.test(h);
  } catch { return true; }
}

// Local unless the command names another host, or an address this cannot read.
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[?::1\]?|db|postgres|mysql|mariadb|redis|mongo|host\.docker\.internal|\/.*|.*\.local)$/;
// Flags whose value is never an address. redis-cli's -u is one.
const DB_OTHER_FLAGS = /^(-[cefUpav]|--(command|eval|file|username|user|password|port|variable|authenticationDatabase))$/;
function dbIsLocal(prog, args, env) {
  if (prog === 'sqlite3') return true;
  const local = (addr) => { // a URL, a `host=... dbname=...` string, or a bare name
    const q = addr.match(/[?&]host=([^&]+)/)?.[1];
    if (q) return LOCAL_HOST.test(q);
    if (/^\w[\w+]*:\/\/\/|^\w[\w+]*:\/\/[^@/]*@\//.test(addr)) return true; // no host: the local socket
    if (addr.includes('://')) return !isUnknown(addr.replace(/^.*?:\/\/([^@/]*@)?/, '').replace(/\/.*$/, '')) && localDbUrl(addr);
    if (/\bservice=/.test(addr)) return false;
    const host = addr.match(/\bhost(?:addr)?\s*=\s*'?([^\s']+)/)?.[1];
    return host ? LOCAL_HOST.test(host) : undefined;
  };
  const i = args.findIndex((a) => a === '-h' || a === '--host' || /^(--host=|-h.)/.test(a));
  if (i >= 0) return LOCAL_HOST.test(/^(-h|--host)$/.test(args[i]) ? args[i + 1] ?? '' : args[i].replace(/^(--host=|-h)/, ''));
  for (const [k, a0] of args.entries()) {
    const before = args[k - 1] ?? '';
    if (DB_OTHER_FLAGS.test(before) || (before === '-u' && prog !== 'redis-cli')) continue;
    const a = a0.replace(/^--dbname=/, '');
    if (isFlag(a)) continue;
    const l = local(a);
    if (l !== undefined) return l;
    // mysql takes a database name here, never an address.
    if (!['mysql', 'mariadb'].includes(prog) && isUnknown(a) && !/\s/.test(a)) return false;
    if (prog === 'cqlsh' || (prog === 'mongosh' && /^[\w-]+(\.[\w-]+)*([:/][\w/-]*)?$/.test(a) && /[.:/]/.test(a))) return LOCAL_HOST.test(a.replace(/[:/].*$/, ''));
  }
  if (prog === 'psql' && env.PGSERVICE) return false;
  return LOCAL_HOST.test({ psql: env.PGHOST, mysql: env.MYSQL_HOST, mariadb: env.MYSQL_HOST, cqlsh: env.CQLSH_HOST }[prog] || 'localhost');
}

function rmRule(args, ctx) {
  if (!shortCluster(args, 'r') && !shortCluster(args, 'R') && !hasFlag(args, '--recursive')) return null;
  return wipeRule('rm -r', nonFlags(args), ctx);
}
// Recursive deletes: the disk, home, a folder directly in home, anything outside home, a repo that holds the only copy.
// shortcut: paths are compared as text, so a symlink is not followed; resolve it if one ever hides a target.
function wipeRule(what, targets, ctx) {
  const home = path.resolve(ctx.segEnv.HOME), root = path.resolve(ctx.root), cwd = ctx.state.cwd;
  const tmps = ['/tmp', os.tmpdir(), ctx.env.TMPDIR].filter(Boolean).map((p) => path.resolve(p));
  const inside = (p, dir) => { const r = path.relative(dir, p); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
  const resolve = (t) => path.resolve(cwd, t.replace(/\/?[*?][^/]*$/, (m) => (m.startsWith('/') ? '/' : '')) || '.');
  // An unquoted list in one variable is several targets.
  for (const t of targets.flatMap((x) => (/\s/.test(x) ? [x, ...x.split(/\s+/).filter(Boolean)] : [x]))) {
    // An unknown variable may be empty, and then `$X/*` is the whole disk and `~/$X` all of home.
    // `${X:?}` refuses to run when empty, and rm refuses the bare `/` that `$X/$Y` would leave.
    if (isUnknown(t) && !t.includes(':?')) {
      const bare = t.replace(UNKNOWN, '');
      if (bare && !(bare === '/' && t.match(UNKNOWN).length > 1) && inside(home, resolve(bare))) return ask(`${what} of home or the whole disk if a variable is empty (${t})`);
    }
    const p = resolve(t.replace(UNKNOWN, '__unknown__'));
    if (p === '/') return ask(`${what} of filesystem root`);
    if (inside(home, p)) return ask(`${what} of home directory`);
    if (tmps.some((d) => inside(p, d))) continue;
    const clearsRoot = p === root && /[*?]/.test(t); // emptying the folder the session works in
    if (path.dirname(p) === home && !clearsRoot) return ask(`${what} of a folder directly in home (${t})`);
    if (inside(p, root) && !inside(home, root)) continue;
    if (!inside(p, home)) return ask(`${what} outside home and the working directory (${t})`);
    if (!p.includes('/.agent-work/') && holdsOnlyCopy(p)) return ask(`${what} of a repo with work that is not pushed (${t})`);
  }
  return null;
}
// Unfiltered `find <dir> -delete`, and commands that write over a disk.
function findRule(args, ctx) {
  const n = args.findIndex((a) => /^[-(!]/.test(a));
  const tests = n < 0 ? [] : args.slice(n);
  const all = tests.includes('-delete') && tests.every((a, i) => /^-(delete|depth|mindepth|maxdepth|type|xdev|mount)$/.test(a) || /^-(mindepth|maxdepth|type)$/.test(tests[i - 1] ?? ''));
  return all ? wipeRule('find -delete', args.slice(0, n), ctx) : null;
}
const DISK = /^(of=)?\/dev\/(sd|hd|vd|xvd|nvme|mmcblk|disk|mapper\/|dm-)/;
// A repo of its own (a worktree's .git is a file) with uncommitted changes or commits on no remote.
export function holdsOnlyCopy(dir) {
  try { if (!fs.statSync(path.join(dir, '.git'), { throwIfNoEntry: false })?.isDirectory()) return false; } catch (e) { return e.code !== 'ENOTDIR'; } // unreadable: assume so
  const dirty = git(dir, ['status', '--porcelain']), ahead = git(dir, ['log', '--branches', '--not', '--remotes', '--format=%h', '-1']);
  return dirty !== '' || ahead !== '';
}

const MIGRATIONS = [['prisma', 'migrate', 'deploy'], ['rails', 'db:migrate'], ['rake', 'db:migrate'], ['alembic', 'upgrade'], ['knex', 'migrate:latest'], ['sequelize', 'db:migrate'], ['sequelize-cli', 'db:migrate'], ['flyway', 'migrate'], ['dbmate', 'up']];
function migrationRule(prog, args, ctx) {
  const words = nonFlags(args);
  const m = MIGRATIONS.find(([p, ...rest]) => p === prog && rest.every((w, i) => words[i] === w));
  if (!m) return null;
  const env = ctx.segEnv;
  const prod = ['NODE_ENV', 'RAILS_ENV', 'APP_ENV'].some((k) => /^(production|prod)$/.test(env[k] ?? ''));
  const url = env.DATABASE_URL;
  if (prod) return ask(`${m.join(' ')} with production environment`);
  if (url && !localDbUrl(url)) return ask(`${m.join(' ')} against non-local DATABASE_URL`);
  return null;
}

function segmentRule(prog, args, ctx, seg, prevSeg) {
  const nf = nonFlags(args);
  const [a, b, c] = nf;
  switch (prog) {
    case 'git': return gitRule(args, ctx);
    case 'gh': return ghRule(args, ctx);
    case 'terraform': case 'tofu':
      if (['apply', 'destroy', 'import'].includes(a) || (a === 'state' && b === 'rm')) return ask(`${prog} ${a}`);
      return null;
    case 'pulumi': return ['up', 'destroy'].includes(a) ? ask(`pulumi ${a}`) : null;
    case 'cdk': return ['deploy', 'destroy'].includes(a) ? ask(`cdk ${a}`) : null;
    case 'kubectl': case 'helm': {
      const nfk = nonFlags(args, KUBE_VALUE_FLAGS);
      const verb = nfk[0];
      let mutating;
      if (prog === 'kubectl') {
        if (verb === 'create' && nfk[1] === 'secret') return ask('kubectl create secret');
        mutating = ['apply', 'delete', 'scale', 'rollout', 'edit', 'patch', 'replace', 'drain', 'cordon'].includes(verb);
        if (verb === 'rollout' && ['status', 'history'].includes(nfk[1])) mutating = false;
        if (hasFlag(args, '--dry-run') && flagValue(args, '--dry-run') !== 'none') mutating = false;
      } else mutating = ['install', 'upgrade', 'uninstall', 'rollback'].includes(verb);
      if (mutating && !kubeIsLocal(args, ctx)) return ask(`${prog} ${verb} on a non-local cluster`);
      return null;
    }
    case 'vercel':
      if (hasFlag(args, '--prod', '--production') || ['promote', 'rollback'].includes(a) || (a === 'env' && ['add', 'rm', 'remove'].includes(b))) return ask('vercel production/env change');
      return null;
    case 'netlify': return a === 'deploy' && hasFlag(args, '--prod', '--prod-if-unlocked') ? ask('netlify deploy --prod') : null;
    case 'fly': case 'flyctl': case 'firebase': case 'serverless': case 'sls': case 'eb': case 'wrangler':
      return a === 'deploy' ? ask(`${prog} deploy`) : null;
    case 'gcloud':
      if (nf.includes('deploy')) return ask('gcloud deploy');
      if (nf.includes('iam') && !nf.some((x) => /^(list|describe|get-)/.test(x))) return ask('gcloud iam');
      return null;
    case 'aws': {
      const w = nonFlags(args, ['--profile', '--region', '--output', '--endpoint-url']);
      if (w[0] === 'cloudformation' && w[1] === 'deploy') return ask('aws cloudformation deploy');
      if (w[0] === 's3' && w[1] === 'rm') return ask('aws s3 rm');
      if (w[0] === 's3' && w[1] === 'sync' && hasFlag(args, '--delete')) return ask('aws s3 sync --delete');
      if (w[0] === 'iam' && !/^(get|list|simulate|generate)-/.test(w[1] ?? '')) return ask('aws iam');
      if (w[0] === 'secretsmanager' && ['put-secret-value', 'delete-secret'].includes(w[1])) return ask(`aws secretsmanager ${w[1]}`);
      return null;
    }
    case 'docker': return a === 'push' || (a === 'image' && b === 'push') ? ask('docker push') : null;
    case 'npm': case 'pnpm': case 'yarn': case 'bun': {
      const dry = hasFlag(args, '--dry-run');
      // Global options can precede the subcommand (`npm --registry x publish`).
      const [p0, p1] = nonFlags(args, ['--registry', '--userconfig', '--prefix', '-C', '--dir', '--filter', '--cwd', '-w', '--workspace']);
      if (p0 === 'publish' && !dry) return ask(`${prog} publish`);
      if (prog === 'yarn' && p0 === 'npm' && p1 === 'publish' && !dry) return ask('yarn npm publish');
      return null;
    }
    case 'cargo': case 'poetry': return a === 'publish' && !hasFlag(args, '--dry-run') ? ask(`${prog} publish`) : null;
    case 'twine': return a === 'upload' ? ask('twine upload') : null;
    case 'gem': return a === 'push' ? ask('gem push') : null;
    case 'vault': return a === 'kv' && ['put', 'delete'].includes(b) ? ask(`vault kv ${b}`) : null;
    case 'rm': return rmRule(args, ctx);
    case 'find': return findRule(args, ctx);
    default: break;
  }
  if ((/^(mkfs|wipefs|blkdiscard|shred)/.test(prog) || prog === 'dd') && args.some((x) => DISK.test(x) && (prog !== 'dd' || x.startsWith('of=')))) return ask(`${prog} on a disk`);
  if (DB_CLIENTS.has(prog)) {
    const stdin = [seg.heredoc, seg.sep === '|' && prevSeg && ['echo', 'printf', 'cat'].includes(base(prevSeg.words[0] ?? '')) ? prevSeg.words.slice(1).join(' ') : ''].join('\n');
    const why = dbIsLocal(prog, args, ctx.segEnv) ? null : dbSqlRule(args.join(' ') + '\n' + stdin);
    return why ? ask(`${prog}: ${why}`) : null;
  }
  return migrationRule(prog, args, ctx);
}

// ---------- driver ----------
function classifyText(text, ctx, depth) {
  const { text: t, bodies } = extractHeredocs(text);
  const { segs: all, subs } = tokenize(t);
  for (const s of subs) if (depth < 3) { const r = classifyText(s, ctx, depth + 1); if (r.decision === 'ask') return r; }
  for (const seg of all) {
    seg.heredoc = '';
    seg.words = seg.words.filter((_, k) => !seg.redir.has(k)).map((w) => w.replace(/__HEREDOC_(\d+)__/g, (_, n) => { seg.heredoc += bodies[+n] + '\n'; return ''; })).filter((w) => w !== '');
  }
  const segs = all.filter((s) => s.words.length);
  // State the command builds up as it runs: variables, the folder it is in, the branch it checked out.
  // shortcut: a `cd` inside ( ) is not undone after it, follow groups if that ever misleads.
  const run = (from, env, state) => {
    for (let i = from; i < segs.length; i++) {
      const [w0, name, w2, ...values] = segs[i].words.slice(Math.max(0, segs[i].words.findIndex((x) => !GROUP_LEAD.has(x) && x !== '{')));
      if (w0 === 'for' && w2 === 'in') { // the rest of the command runs once per value
        let done = values.length > 0;
        for (const v of values.flatMap((x) => { const e = expand(x, env); return /\s/.test(e) ? [e, ...e.split(/\s+/).filter(Boolean)] : [e]; })) {
          if (ctx.budget.left-- <= 0) { done = false; break; }
          const r = run(i + 1, { ...env, [name]: v }, { cwd: state.cwd, branch: new Map(state.branch) });
          if (r) return r;
        }
        if (done) return null;
        continue;
      }
      const r = classifySegment(segs[i], segs[i - 1] ?? null, { ...ctx, state }, env, depth);
      if (r) return r;
    }
    return null;
  };
  const r = run(0, { ...ctx.env }, { cwd: ctx.cwd, branch: new Map() });
  if (r) return r;
  return { decision: 'allow', reason: '' };
}

function classifySegment(seg, prev, ctx, env, depth) {
  const w = seg.words;
  const segEnv = { ...env };
  let i = 0;
  for (;;) {
    while (i < w.length && ASSIGN.test(w[i])) assign(w[i++], segEnv);
    if (i >= w.length) { Object.assign(env, segEnv); return null; } // bare assignment persists
    const p = base(w[i]);
    if (WRAP_SKIP.has(p)) { i++; continue; }
    if (p === 'sudo' || p === 'doas') { i++; while (isFlag(w[i] ?? '')) i += /^(-[^\WugpCDhRrTtU]*[ugpCDhRrTtU]|--(user|group|prompt|close-from|chdir|host|chroot|role|type|command-timeout|other-user))$/.test(w[i]) ? 2 : 1; continue; }
    if (p === 'env') { i++; while (i < w.length && (isFlag(w[i]) || ASSIGN.test(w[i]))) { if (ASSIGN.test(w[i])) assign(w[i++], segEnv); else i += w[i] === '-u' ? 2 : 1; } continue; }
    if (p === 'command') { if (['-v', '-V'].includes(w[i + 1])) return null; i++; while (isFlag(w[i] ?? '')) i++; continue; }
    if (p === 'nohup') { i++; continue; }
    if (p === 'time') { i++; while (isFlag(w[i] ?? '')) i++; continue; }
    if (p === 'timeout') { i++; while (isFlag(w[i] ?? '')) i++; i++; continue; }
    if (p === 'xargs') { i++; while (i < w.length && isFlag(w[i])) i += ['-I', '-n', '-P', '-L', '-d', '-E', '-s', '-a'].includes(w[i]) ? 2 : 1; continue; }
    if (p === 'npx' || p === 'bunx') { i++; while (isFlag(w[i] ?? '')) i++; continue; }
    if ((p === 'pnpm' || p === 'yarn') && w[i + 1] === 'dlx') { i += 2; while (isFlag(w[i] ?? '')) i++; continue; }
    if ((p === 'bundle') && w[i + 1] === 'exec') { i += 2; continue; }
    break;
  }
  const prog = base(w[i]);
  const raw = w.slice(i + 1), args = raw.map((a) => expand(a, segEnv));
  if (['export', 'declare', 'local', 'readonly', 'typeset'].includes(prog)) { for (const a of raw) if (ASSIGN.test(a)) assign(a, env); return null; }
  if (prog === 'cd' || prog === 'pushd') {
    const to = nonFlags(args)[0] ?? env.HOME;
    ctx.state.cwd = to === '-' || isUnknown(to) ? '/tmp/__SUB__' : path.resolve(ctx.state.cwd, to); // unknown: only absolute targets are judged
    return null;
  }
  const inner = { ...ctx, env: segEnv, cwd: ctx.state.cwd };
  if (depth < 3) {
    const sub = (text) => { const r = classifyText(text, inner, depth + 1); return r.decision === 'ask' ? r : null; };
    if (SHELLS.has(prog)) {
      const ci = raw.findIndex((a) => /^-[A-Za-z]*c[A-Za-z]*$/.test(a));
      if (ci >= 0 && raw[ci + 1] !== undefined) return sub(raw[ci + 1]);
      if (seg.heredoc) { const r = sub(seg.heredoc); if (r) return r; }
    }
    if (prog === 'eval') return sub(raw.join(' '));
  }
  return segmentRule(prog, args, { ...inner, segEnv }, seg, prev);
}

export function classify(command, opts = {}) {
  const text = String(command ?? ''), cwd = opts.cwd || process.cwd(), env = { ...opts.env };
  env.HOME ||= os.homedir();
  const ctx = { root: cwd, cwd, env, kubeContext: opts.kubeContext, budget: { left: 300 } };
  const attempt = (t) => { try { return classifyText(t, ctx, 0); } catch (e) { if (!(e instanceof ParseError)) throw e; return null; } };
  const whole = attempt(text);
  if (whole) return whole;
  // Not valid shell as far as this can tell: judge each piece of a plain split, without its quotes if need be.
  for (const piece of extractHeredocs(text).text.split(/&&|\|\||[;|\n()`]/)) {
    const r = attempt(piece) ?? attempt(piece.replace(/['"\\]/g, ''));
    if (r?.decision === 'ask') return r;
  }
  return { decision: 'allow', reason: '' };
}

// ---------- MCP tools ----------
// The same list for actions that MCP connectors offer. Exact names, so reads never match. The server part of the full name
// (mcp__<server>__<tool>) differs per install, so only the tool part is compared. A tool not listed here is not covered.
const MCP_ASK = {
  deployment: ['create_deployment', 'deploy_to_vercel', 'request_promote', 'request_rollback', 'start_rolling_release', 'approve_rolling_release_stage', 'complete_rolling_release'],
  purchase: ['buy_domain', 'buy_credits'],
  'outside message': ['send_message', 'slack_send_message', 'send_email', 'reply', 'forward'],
  'secret or environment change': ['create_project_env', 'edit_project_env', 'delete_project_env', 'create_or_update_secret', 'delete_secret'],
  'repo deletion': ['delete_repository'],
};
const LOCAL_SERVERS = new Set(['ccd_session_mgmt']); // the desktop app's own: messages go to the owner's other sessions
export const MCP_MATCHER = `mcp__.*__(${Object.values(MCP_ASK).flat().join('|')})$`;

export function classifyMcp(name) {
  const cut = String(name).lastIndexOf('__');
  const server = String(name).slice('mcp__'.length, cut), tool = String(name).slice(cut + 2);
  const kind = Object.keys(MCP_ASK).find((k) => MCP_ASK[k].includes(tool));
  if (kind && !LOCAL_SERVERS.has(server)) return ask(`${tool} (${kind})`);
  return { decision: 'allow', reason: '' };
}

// Shared by the Claude Code and Codex entry points.
export const SHELL_TOOLS = new Set(['Bash', 'shell', 'exec_command', 'local_shell', 'container.exec']);
export function commandOf(input) {
  const ti = input?.tool_input ?? {};
  const c = ti.command ?? ti.cmd;
  return Array.isArray(c) ? c.join(' ') : typeof c === 'string' ? c : null;
}

// Quote-aware split into { words, sep, bg }: `sep` is what came before the segment ('' first, else && || | & ;), and `bg`
// is true when `&` sends it to the background.
// `subs` holds the text of each $(...). A command that cannot be parsed falls back to a plain split.
export function shellParts(command) {
  try {
    return tokenize(extractHeredocs(String(command ?? '')).text);
  } catch {
    const segs = String(command ?? '').split(/&&|\|\||;|\n|\|/).map((x) => x.trim()).filter(Boolean).map((x) => ({ words: x.split(/\s+/), sep: ';' }));
    return { segs, subs: [] };
  }
}
// The same split as strings (used by the eval grader).
export const shellSegments = (command) => shellParts(command).segs.map((s) => s.words.join(' '));
