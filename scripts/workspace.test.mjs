import './tmp-clean.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WS = path.join(ROOT, 'scripts/workspace.mjs');
const run = (...args) => spawnSync(process.execPath, [WS, ...args], { encoding: 'utf8' });
const GIT_ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t',
};
const sh = (cwd, cmd) => {
  const r = spawnSync('sh', ['-c', `set -e; ${cmd}`], { cwd, encoding: 'utf8', env: GIT_ENV });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  return r.stdout;
};

function setup() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-'));
  const repo = path.join(base, 'repo');
  fs.mkdirSync(repo);
  sh(repo, 'git init -q -b main; echo base > f.txt; git add f.txt; git commit -qm base');
  // Clean worktree on a branch that equals main (merged).
  sh(repo, 'git worktree add -q ../wt-clean -b merged-wt');
  // Merged branch with an untracked file: dirty, must be kept.
  sh(repo, 'git worktree add -q ../wt-dirty -b merged-dirty; echo x > ../wt-dirty/untracked.txt');
  // Unmerged worktree: one commit ahead of main.
  sh(repo, 'git worktree add -q ../wt-unmerged -b unmerged-wt; echo x > ../wt-unmerged/new.txt; git -C ../wt-unmerged add new.txt; git -C ../wt-unmerged commit -qm work');
  // Local merged and unmerged branches, plus a stash.
  sh(repo, 'git branch merged-local main; git checkout -q -b unmerged-local; echo y > y.txt; git add y.txt; git commit -qm local-work; git checkout -q main');
  sh(repo, 'echo stash > stash.txt; git stash push -u -qm keep-me');
  fs.mkdirSync(path.join(repo, '.agent-work/slug'), { recursive: true });
  fs.writeFileSync(path.join(repo, '.agent-work/slug/handoff.md'), '# handoff\n');
  fs.writeFileSync(path.join(repo, '.agent-work/slug/log.txt'), 'log\n');
  return { base, repo, wtClean: path.join(base, 'wt-clean'), wtDirty: path.join(base, 'wt-dirty'), wtUnmerged: path.join(base, 'wt-unmerged') };
}

const DURABLE = "git worktree list --porcelain; git for-each-ref refs/heads --format='%(refname:short)'; git stash list";
test('workspace status reports worktrees, branches, stashes and .agent-work read-only', () => {
  const s = setup();
  const before = sh(s.repo, DURABLE);
  const r = run('status', '--repo', s.repo);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /wt-clean.*clean, merged/);
  assert.match(r.stdout, /wt-dirty.*DIRTY, merged/);
  assert.match(r.stdout, /wt-unmerged.*clean, not-merged/);
  assert.match(r.stdout, /merged-local.*merged/);
  assert.match(r.stdout, /unmerged-local.*NOT-merged/);
  assert.match(r.stdout, /stash@\{0\}.*keep-me/);
  assert.match(r.stdout, /\.agent-work\/slug.*handoff=yes.*log=yes/);
  assert.equal(sh(s.repo, DURABLE), before);
});

test('workspace sweep is a dry run by default and --apply removes only safe resources', () => {
  const s = setup();
  const before = sh(s.repo, DURABLE);
  const dry = run('sweep', '--repo', s.repo);
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /DRY RUN/);
  assert.match(dry.stdout, /wt-clean.*would remove/);
  assert.match(dry.stdout, /merged-local.*would delete/);
  assert.doesNotMatch(dry.stdout, /wt-dirty.*would remove/);
  assert.doesNotMatch(dry.stdout, /wt-unmerged.*would remove/);
  assert.doesNotMatch(dry.stdout, /unmerged-local.*would delete/);
  assert.equal(sh(s.repo, DURABLE), before);
  assert.ok(fs.existsSync(s.wtClean));

  const r = run('sweep', '--repo', s.repo, '--apply');
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const wts = sh(s.repo, 'git worktree list --porcelain');
  assert.ok(!wts.includes(s.wtClean), wts);
  assert.ok(wts.includes(s.wtDirty), wts);
  assert.ok(wts.includes(s.wtUnmerged), wts);
  assert.ok(!fs.existsSync(s.wtClean));
  assert.ok(fs.existsSync(s.wtDirty));
  const branches = sh(s.repo, "git for-each-ref refs/heads --format='%(refname:short)'").split('\n').filter(Boolean);
  assert.ok(!branches.includes('merged-wt'), branches.join(','));
  assert.ok(!branches.includes('merged-local'), branches.join(','));
  for (const keep of ['merged-dirty', 'unmerged-wt', 'unmerged-local', 'main']) assert.ok(branches.includes(keep), keep);
  assert.match(sh(s.repo, 'git stash list'), /keep-me/);
  assert.ok(fs.existsSync(path.join(s.repo, '.agent-work/slug/handoff.md')));
  assert.match(r.stdout, /Needs owner attention \(kept\):/);
  assert.match(r.stdout, /stash.*never dropped/);
});

test('workspace rejects unknown arguments and non-repos', () => {
  assert.equal(run('--help').status, 0);
  assert.equal(run('status', '--bogus').status, 2);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-norepo-'));
  assert.equal(run('status', '--repo', dir).status, 1);
});

test('workspace sweep keeps detached and locked worktrees', () => {
  const s = setup();
  sh(s.repo, 'git worktree add -q --detach ../wt-detached HEAD');
  sh(s.repo, 'git worktree lock ../wt-clean');
  const dry = run('sweep', '--repo', s.repo);
  assert.equal(dry.status, 0, dry.stderr);
  assert.doesNotMatch(dry.stdout, /wt-clean.*would remove/);
  assert.doesNotMatch(dry.stdout, /wt-detached.*would remove/);
  assert.match(dry.stdout, /wt-clean.*locked/);
  assert.match(dry.stdout, /wt-detached.*detached/);
  const applied = run('sweep', '--repo', s.repo, '--apply');
  assert.equal(applied.status, 0, applied.stderr);
  assert.ok(fs.existsSync(s.wtClean));
  assert.ok(fs.existsSync(path.join(s.base, 'wt-detached')));
});

test('workspace status lists specs whose status disagrees with their criteria', () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-spec-'));
  sh(repo, 'git init -q -b main; echo base > f.txt; git add f.txt; git commit -qm base');
  const spec = (name, status, criteria) => {
    const d = path.join(repo, 'docs/changes', name);
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, 'spec.md'), `---\nid: ${name}\n${status ? `status: ${status}\n` : ''}---\n# X\n\n## Acceptance criteria\n${criteria}\n\n## Out of scope\n- [ ] not a criterion\n`);
  };
  spec('done-building', 'building', '- [x] a — test\n### Part\n- [x] b — test');
  spec('done-planned', 'planned', '- [x] a — test');
  spec('open-implemented', 'implemented', '- [x] a — test\n- [ ] b');
  spec('fine-building', 'building   # note', '- [x] a — test\n- [ ] b');
  spec('fine-planned', 'planned', '- [ ] a');
  spec('fine-implemented', 'implemented', '- [x] a — test');
  spec('fine-superseded', 'superseded', '- [x] a — test');
  spec('no-status', '', '- [x] a — test');
  spec('no-criteria', 'draft', 'none yet');
  fs.mkdirSync(path.join(repo, 'docs/changes/intent-only'));
  const r = run('status', '--repo', repo);
  assert.equal(r.status, 0, r.stderr);
  const part = r.stdout.slice(r.stdout.indexOf('Stale specs'));
  assert.match(part, /^Stale specs \(3\):/);
  assert.match(part, /done-building.*building.*every criterion is ticked/);
  assert.match(part, /done-planned.*planned.*every criterion is ticked/);
  assert.match(part, /open-implemented.*implemented.*1 criterion open/);
  assert.doesNotMatch(part, /fine-|no-status|no-criteria|intent-only/);
});
