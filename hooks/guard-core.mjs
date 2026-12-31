// Classifies shell commands against the charter's "ask first" list.
// Pure except for optional lookups: git state, and kubectl's current context.
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const PROTECTED = /^(main|master|develop|trunk|release.*|prod.*)$/;
const LOCAL_KUBE = /^(kind-.*|minikube|docker-desktop|k3d-.*|rancher-desktop)$/;
const DB_CLIENTS = new Set(['psql', 'mysql', 'mariadb', 'sqlite3', 'mongosh', 'redis-cli', 'cqlsh']);
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash']);
const WRAP_SKIP = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{', '}', 'fi', 'done', 'exec']);
const TRIGGERS = ['git', 'gh', 'terraform', 'tofu', 'pulumi', 'cdk', 'kubectl', 'helm', 'vercel', 'netlify', 'fly', 'flyctl', 'firebase', 'serverless', 'sls', 'eb', 'gcloud', 'aws', 'docker', 'npm', 'pnpm', 'yarn', 'cargo', 'twine', 'gem', 'poetry', 'psql', 'mysql', 'mariadb', 'sqlite3', 'mongosh', 'redis-cli', 'cqlsh', 'prisma', 'rails', 'alembic', 'knex', 'sequelize', 'flyway', 'dbmate', 'rm', 'vault', 'sudo'];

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
  const pushWord = () => { if (inWord) words.push(cur); cur = ''; inWord = false; };
  // Command lists, so that `&` marks everything it sends to the background: `a && b &`, `(a; b) > log &`, `for ... done &`.
  let list = 0; // index of the first segment of the current list
  const outer = []; // the same for each enclosing group
  const pushSeg = (nextSep) => {
    pushWord();
    if (words.length) {
      segs.push({ words, sep, bg: false });
      if (GROUP_CLOSE.has(words[0])) list = outer.pop() ?? list;
      for (const w of words) {
        if (GROUP_OPEN.has(w)) { outer.push(list); list = segs.length - 1; }
        else if (!GROUP_LEAD.has(w)) break;
      }
    }
    if (nextSep === '&') for (const s of segs.slice(list)) s.bg = true;
    if (nextSep === '&' || nextSep === ';') list = segs.length;
    words = [];
    sep = nextSep;
  };
  const balanced = (start) => { // text[start] === '(' ; returns index of matching ')'
    let depth = 0;
    for (let k = start; k < text.length; k++) {
      if (text[k] === '(') depth++;
      else if (text[k] === ')' && --depth === 0) return k;
    }
    throw new ParseError('unbalanced $(');
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\\') { if (i + 1 < text.length) { cur += text[++i]; inWord = true; } continue; }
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
        if (d === '\\') { cur += text[++k] ?? ''; continue; }
        if (d === '"') break;
        if (d === '$' && text[k + 1] === '(') { const e = balanced(k + 1); subs.push(text.slice(k + 2, e)); cur += '__SUB__'; k = e; continue; }
        if (d === '`') { const e = text.indexOf('`', k + 1); if (e < 0) throw new ParseError('unbalanced backtick'); subs.push(text.slice(k + 1, e)); cur += '__SUB__'; k = e; continue; }
        cur += d;
      }
      i = k; continue;
    }
    if (c === '$' && text[i + 1] === '(') {
      const e = balanced(i + 1); subs.push(text.slice(i + 2, e)); cur += '__SUB__'; inWord = true; i = e; continue;
    }
    if (c === '`') {
      const e = text.indexOf('`', i + 1);
      if (e < 0) throw new ParseError('unbalanced backtick');
      subs.push(text.slice(i + 1, e)); cur += '__SUB__'; inWord = true; i = e; continue;
    }
    if (c === '#' && !inWord) { while (i < text.length && text[i] !== '\n') i++; i--; continue; }
    if (c === ' ' || c === '\t') { pushWord(); continue; }
    if (c === '\n' || c === ';') { pushSeg(';'); continue; }
    if (c === '(') { pushSeg(''); outer.push(list); list = segs.length; continue; }
    if (c === ')') { pushSeg(''); list = outer.pop() ?? list; continue; }
    if (c === '|') { if (text[i + 1] === '|') { i++; pushSeg('||'); } else { if (text[i + 1] === '&') i++; pushSeg('|'); } continue; }
    if (c === '&') {
      const prev = text[i - 1], next = text[i + 1];
      if (prev === '>' || prev === '<' || next === '>') { cur += c; inWord = true; continue; }
      if (next === '&') { i++; pushSeg('&&'); } else pushSeg('&');
      continue;
    }
    cur += c; inWord = true;
  }
  pushSeg('');
  return { segs, subs };
}

// ---------- helpers ----------
const base = (p) => path.basename(p);
const isFlag = (w) => w.startsWith('-') && w.length > 1;
const ASSIGN = /^[A-Za-z_][A-Za-z0-9_]*=/;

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
const isDirty = (dir) => { const o = git(dir, ['status', '--porcelain']); return o !== null && o.trim() !== ''; };
function defaultBranches(dir) {
  const o = git(dir, ['symbolic-ref', 'refs/remotes/origin/HEAD'])?.trim();
  return o ? new Set([o.replace(/^refs\/remotes\/origin\//, ''), 'main', 'master']) : new Set(['main', 'master']);
}

const ask = (reason) => ({ decision: 'ask', reason });

// ---------- per-program rules ----------
function gitRule(args, ctx) {
  let dir = ctx.cwd;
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
    const refspecs = pos.slice(1);
    let targets = refspecs.map((r) => {
      let t = r.replace(/^\+/, '');
      if (t.includes(':')) t = t.split(':').pop();
      t = t.replace(/^refs\/heads\//, '');
      return t;
    });
    let cur = null;
    targets = targets.map((t) => (t === 'HEAD' || t === '' ? (cur ??= currentBranch(dir)) : t)).filter(Boolean);
    if (!targets.length) { cur = cur ?? currentBranch(dir); if (cur) targets = [cur]; }
    const defaults = defaultBranches(dir);
    if (hasFlag(rest, '--mirror')) return ask('git push --mirror rewrites remote refs');
    if (force) {
      const t = targets.find((x) => PROTECTED.test(x));
      if (t) return ask(`force push to protected branch ${t}`);
      if (many) return ask('force push to every branch, protected ones included');
      // --force-with-lease refuses when the remote moved since the last fetch, so a feature branch may use it.
      if (plain) return ask('git push --force can overwrite work on the remote (on a feature branch, use --force-with-lease)');
    }
    const t = targets.find((x) => x === 'main' || x === 'master' || defaults.has(x));
    if (t) return ask(`push to default branch ${t}`);
    return null;
  }
  if (sub === 'reset' && rest.includes('--hard')) return isDirty(dir) ? ask('git reset --hard with uncommitted changes') : null;
  if (sub === 'clean' && (shortCluster(rest, 'f') || hasFlag(rest, '--force')) && !shortCluster(rest, 'n') && !hasFlag(rest, '--dry-run'))
    return isDirty(dir) ? ask('git clean -f with uncommitted changes') : null;
  if ((sub === 'checkout' || sub === 'restore') && rest.filter((a) => a !== '--').includes('.')) {
    if (sub === 'restore' && hasFlag(rest, '--staged') && !hasFlag(rest, '--worktree')) return null;
    return isDirty(dir) ? ask(`git ${sub} . with uncommitted changes`) : null;
  }
  if (sub === 'stash' && (rest[0] === 'drop' || rest[0] === 'clear')) return ask(`git stash ${rest[0]}`);
  if (sub === 'worktree' && rest[0] === 'remove' && (hasFlag(rest, '--force') || shortCluster(rest, 'f'))) {
    const target = nonFlags(rest.slice(1)).find((a) => a !== '--');
    if (!target) return null;
    const wt = path.resolve(dir, target);
    const status = git(wt, ['status', '--porcelain']);
    if (status === null || status.trim() !== '') return ask(`git worktree remove --force on ${status === null ? 'unknown' : 'dirty'} worktree ${target}`);
    return null;
  }
  if (sub === 'branch' && (rest.includes('-D') || ((rest.includes('-d') || rest.includes('--delete')) && (rest.includes('-f') || rest.includes('--force'))))) {
    const names = nonFlags(rest);
    const merged = git(dir, ['branch', '--merged']);
    if (merged === null) return null;
    const mergedSet = new Set(merged.split('\n').map((l) => l.replace(/^[*+\s]+/, '').trim()));
    const bad = names.find((n) => !mergedSet.has(n));
    if (bad) return ask(`git branch -D on unmerged branch ${bad}`);
  }
  return null;
}

const MERGE_MUTATION = /\b(?:mergePullRequest|enablePullRequestAutoMerge|enqueuePullRequest|mergeBranch)\b/;
function ghRule(rawArgs, ctx) {
  // Simple variables set earlier in the command are filled in, so an endpoint in `$P` is read.
  const args = rawArgs.map((a) => a.replace(/\$\{?([A-Za-z_]\w*)\}?/g, (m, k) => ctx.segEnv[k] ?? m));
  const pos = nonFlags(args, ['-R', '--repo']);
  const [a, b] = pos;
  if (a === 'pr' && b === 'merge') return ask('gh pr merge');
  if (a === 'release' && b === 'create') return ask('gh release create');
  if (a === 'repo' && b === 'delete') return ask('gh repo delete');
  if (a === 'secret' && ['set', 'delete', 'remove'].includes(b)) return ask(`gh secret ${b}`);
  if (a === 'api') {
    const x = args.findIndex((a) => /^-[a-z]*X/.test(a)); // -X PUT, -XPUT, -iX PUT
    const method = (x >= 0 ? args[x].replace(/^-[a-z]*X=?/, '') || args[x + 1] || '' : flagValue(args, '--method') ?? '').toUpperCase();
    const endpoint = (re) => pos.slice(1).map((p) => p.replace(/\?.*$/, '')).find((p) => re.test(p));
    // The whole command is searched, because the query may arrive by variable, pipe, heredoc or $(...).
    // shortcut: a query read from a file is not seen, add it if one is ever used to merge; branch protection is the real gate.
    if (pos.includes('graphql') && MERGE_MUTATION.test(ctx.command)) return ask('gh api graphql merge');
    if (method === 'PUT' && endpoint(/(^|\/)repos\/[^/]+\/[^/]+\/pulls\/[^/]+\/merge$/)) return ask('gh api pull request merge');
    if (endpoint(/^(https:\/\/[^/]+\/)?\/?repos\/[^/]+\/[^/]+\/merges$/)) return ask('gh api branch merge');
    const ep = endpoint(/repos\/.*\/(actions\/secrets|collaborators|branches\/.*\/protection)/);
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
    return ['localhost', '127.0.0.1', '::1', 'db'].includes(h) || h.endsWith('.local');
  } catch { return true; }
}

function rmRule(args, ctx) {
  const rec = shortCluster(args, 'r') || shortCluster(args, 'R') || hasFlag(args, '--recursive');
  const frc = shortCluster(args, 'f') || hasFlag(args, '--force');
  if (!rec || !frc) return null;
  const home = ctx.env.HOME || os.homedir();
  const tmps = ['/tmp', os.tmpdir(), ctx.env.TMPDIR].filter(Boolean).map((p) => path.resolve(p));
  const inside = (p, root) => { const r = path.relative(root, p); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
  const targets = nonFlags(args);
  for (const t0 of targets) {
    let t = t0.replace(/^\$\{?HOME\}?(?=\/|$)/, home).replace(/^~(?=\/|$)/, home);
    if (/^\$/.test(t)) {
      const m = t.match(/^\$\{?TMPDIR\}?(?=\/|$)/);
      if (m && ctx.env.TMPDIR) t = t.replace(m[0], ctx.env.TMPDIR); else return ask(`rm -rf target with unresolved variable (${t0})`);
    }
    if (t === '*' && path.resolve(ctx.cwd) === '/') return ask('rm -rf * at filesystem root');
    const resolved = path.resolve(ctx.cwd, t.replace(/\/?[*?][^/]*$/, '') || '.');
    if (resolved === '/' || /^\/\*+$/.test(t) || t === '/') return ask('rm -rf of filesystem root');
    if (resolved === path.resolve(home) && !inside(resolved, path.resolve(ctx.cwd)) ) return ask('rm -rf of home directory');
    if (inside(resolved, path.resolve(ctx.cwd)) || tmps.some((r) => inside(resolved, r))) continue;
    return ask(`rm -rf outside the working directory (${t0})`);
  }
  return null;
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
    case 'fly': case 'flyctl': case 'firebase': case 'serverless': case 'sls': case 'eb':
      return a === 'deploy' ? ask(`${prog} deploy`) : null;
    case 'gcloud':
      if (nf.includes('deploy')) return ask('gcloud deploy');
      if (nf.includes('iam')) return ask('gcloud iam');
      return null;
    case 'aws': {
      const w = nonFlags(args, ['--profile', '--region', '--output', '--endpoint-url']);
      if (w[0] === 'cloudformation' && w[1] === 'deploy') return ask('aws cloudformation deploy');
      if (w[0] === 's3' && w[1] === 'rm') return ask('aws s3 rm');
      if (w[0] === 's3' && w[1] === 'sync' && hasFlag(args, '--delete')) return ask('aws s3 sync --delete');
      if (w[0] === 'iam') return ask('aws iam');
      if (w[0] === 'secretsmanager' && ['put-secret-value', 'delete-secret'].includes(w[1])) return ask(`aws secretsmanager ${w[1]}`);
      return null;
    }
    case 'docker': return a === 'push' || (a === 'image' && b === 'push') ? ask('docker push') : null;
    case 'npm': case 'pnpm': case 'yarn': {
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
    default: break;
  }
  if (DB_CLIENTS.has(prog)) {
    const stdin = [seg.heredoc, seg.sep === '|' && prevSeg && ['echo', 'printf', 'cat'].includes(base(prevSeg.words[0] ?? '')) ? prevSeg.words.slice(1).join(' ') : ''].join('\n');
    const why = dbSqlRule(args.join(' ') + '\n' + stdin);
    return why ? ask(`${prog}: ${why}`) : null;
  }
  return migrationRule(prog, args, ctx);
}

// ---------- driver ----------
function classifyText(text, ctx, depth) {
  const { text: t, bodies } = extractHeredocs(text);
  const { segs, subs } = tokenize(t);
  for (const s of subs) if (depth < 3) { const r = classifyText(s, ctx, depth + 1); if (r.decision === 'ask') return r; }
  const env = { ...ctx.env };
  let prev = null;
  for (const seg of segs) {
    seg.heredoc = '';
    seg.words = seg.words.map((w) => w.replace(/__HEREDOC_(\d+)__/g, (_, n) => { seg.heredoc += bodies[+n] + '\n'; return ''; })).filter((w) => w !== '');
    if (!seg.words.length) { continue; }
    const r = classifySegment(seg, prev, ctx, env, depth);
    if (r) return r;
    prev = seg;
  }
  return { decision: 'allow', reason: '' };
}

function classifySegment(seg, prev, ctx, env, depth) {
  let w = seg.words;
  const segEnv = { ...env };
  let i = 0;
  for (;;) {
    while (i < w.length && ASSIGN.test(w[i])) { const [k, ...v] = w[i].split('='); segEnv[k] = v.join('='); i++; }
    if (i >= w.length) { Object.assign(env, segEnv); return null; } // bare assignment persists
    const p = base(w[i]);
    if (WRAP_SKIP.has(p)) { i++; continue; }
    if (p === 'sudo') return ask('sudo');
    if (p === 'env') { i++; while (i < w.length && (isFlag(w[i]) || ASSIGN.test(w[i]))) { if (ASSIGN.test(w[i])) { const [k, ...v] = w[i].split('='); segEnv[k] = v.join('='); i++; } else i += w[i] === '-u' ? 2 : 1; } continue; }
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
  const args = w.slice(i + 1);
  if (prog === 'export') { for (const a of args) if (ASSIGN.test(a)) { const [k, ...v] = a.split('='); env[k] = v.join('='); } return null; }
  if (depth < 3) {
    if (SHELLS.has(prog)) {
      const ci = args.findIndex((a) => /^-[A-Za-z]*c[A-Za-z]*$/.test(a));
      if (ci >= 0 && args[ci + 1] !== undefined) return classifyText(args[ci + 1], ctx, depth + 1).decision === 'ask' ? classifyText(args[ci + 1], ctx, depth + 1) : null;
      if (seg.heredoc) { const r = classifyText(seg.heredoc, ctx, depth + 1); if (r.decision === 'ask') return r; }
    }
    if (prog === 'eval') { const r = classifyText(args.join(' '), ctx, depth + 1); if (r.decision === 'ask') return r; return null; }
  }
  return segmentRule(prog, args, { ...ctx, segEnv }, seg, prev);
}

export function classify(command, opts = {}) {
  const ctx = { command: String(command ?? ''), cwd: opts.cwd || process.cwd(), env: opts.env ?? {}, kubeContext: opts.kubeContext };
  try {
    return classifyText(String(command ?? ''), ctx, 0);
  } catch (e) {
    if (!(e instanceof ParseError)) throw e;
    const re = new RegExp(`(^|[^\\w-])(${TRIGGERS.join('|')})($|[^\\w-])`);
    return re.test(String(command)) ? ask('unparseable command mentioning a guarded program') : { decision: 'allow', reason: '' };
  }
}

// ---------- MCP tools ----------
// Ask-first actions that MCP connectors offer. Exact names, so reads never match. The server part of the full name
// (mcp__<server>__<tool>) differs per install, so only the tool part is compared. A tool not listed here is not covered.
const MCP_ASK = {
  merge: ['merge_pull_request', 'enable_pull_request_auto_merge', 'set_auto_merge'],
  deployment: ['create_deployment', 'deploy_to_vercel', 'request_promote', 'request_rollback', 'start_rolling_release', 'approve_rolling_release_stage', 'complete_rolling_release'],
  purchase: ['buy_domain', 'buy_credits'],
  'outside message': ['send_message', 'slack_send_message', 'send_email', 'reply', 'forward'],
  'secret or environment change': ['create_project_env', 'edit_project_env', 'delete_project_env', 'create_or_update_secret', 'delete_secret'],
};
const MCP_WRITE = new Set(['push_files', 'create_or_update_file', 'delete_file']);
const LOCAL_SERVERS = new Set(['ccd_session_mgmt']); // the desktop app's own: messages go to the owner's other sessions
export const MCP_MATCHER = `mcp__.*__(${[...Object.values(MCP_ASK).flat(), ...MCP_WRITE].join('|')})$`;

export function classifyMcp(name, input) {
  const cut = String(name).lastIndexOf('__');
  const server = String(name).slice('mcp__'.length, cut), tool = String(name).slice(cut + 2);
  const kind = Object.keys(MCP_ASK).find((k) => MCP_ASK[k].includes(tool));
  if (kind && !LOCAL_SERVERS.has(server)) return ask(`${tool} (${kind})`);
  if (MCP_WRITE.has(tool)) {
    // The remote repo's default branch is not known here, so every usual name for one asks.
    const branch = typeof input?.branch === 'string' ? input.branch.replace(/^refs\/heads\//, '') : '';
    if (!branch || PROTECTED.test(branch)) return ask(`${tool} on ${branch || 'an unnamed branch'}`);
  }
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
