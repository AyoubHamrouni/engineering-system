import './tmp-clean.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const LEARN = fileURLToPath(new URL('./learn.mjs', import.meta.url));
const run = (home, ...args) => spawnSync(process.execPath, [LEARN, ...args, '--home', home], { encoding: 'utf8', env: { ...process.env, ES_LEARNINGS_FILE: '' } });

test('learn.mjs add, list, filter and atomic resolve', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'learn-'));
  const a1 = run(home, 'add', '--kind', 'missing-check', '--area', 'hooks', '--summary', 'Add test for empty input', '--evidence', 'session-1');
  assert.equal(a1.status, 0, a1.stderr);
  const id = a1.stdout.match(/^added ([0-9a-f]+) /)[1];

  const a2 = run(home, 'add', '--kind', 'correction', '--summary', 'Split commits per concern');
  assert.equal(a2.status, 0, a2.stderr);

  const all = run(home, 'list');
  assert.equal(all.status, 0);
  assert.equal(all.stdout.trim().split('\n').length, 2);

  const res = run(home, 'resolve', id, '--status', 'promoted', '--resolution', 'added unit test');
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /promoted/);

  const open = run(home, 'list', '--status', 'open');
  assert.equal(open.status, 0);
  assert.equal(open.stdout.trim().split('\n').length, 1);
  assert.match(open.stdout, /Split commits per concern/);
});

test('learn.mjs refuses secret-shaped content and invalid arguments', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'learn-sec-'));
  const fakeKey = 'sk_' + 'live_' + '1234567890abcdef1234';
  const bad = run(home, 'add', '--kind', 'correction', '--summary', `rotate ${fakeKey}`);
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /looks like a secret/);

  assert.equal(run(home, 'add', '--kind', 'bogus', '--summary', 'x').status, 2);
  assert.equal(run(home, '--bogus').status, 2);
  assert.equal(spawnSync(process.execPath, [LEARN, '--help'], { encoding: 'utf8' }).status, 0);
});

test('learn.mjs compact caps output at 15 lines and includes handoff pointer', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'learn-cmp-'));
  for (let i = 0; i < 16; i++) {
    const r = run(home, 'add', '--kind', 'navigation', '--summary', `item ${i}`);
    assert.equal(r.status, 0, r.stderr);
  }
  const c = run(home, 'compact', '--file', '.agent-work/task/handoff.md', '--max', '20');
  assert.equal(c.status, 0, c.stderr);
  const lines = c.stdout.trim().split('\n');
  assert.ok(lines.length <= 15, `got ${lines.length} lines`);
  assert.match(c.stdout, /Handoff: `\.agent-work\/task\/handoff\.md`/);
  assert.match(c.stdout, /older open/);
});

test('learn.mjs digest combines open learnings with usage report', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'learn-dig-'));
  assert.equal(run(home, 'add', '--kind', 'no-op', '--summary', 'Unused prose line').status, 0);
  const d = run(home, 'digest', '--days', '7');
  assert.equal(d.status, 0, d.stderr);
  assert.match(d.stdout, /# Learnings digest \(1 open\)/);
  assert.match(d.stdout, /# Skill usage, last 7 days/);
});

test('learn.mjs query filters, dedupes and orders newest first', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'learn-q-'));
  assert.equal(run(home, 'add', '--kind', 'correction', '--area', 'browse', '--summary', 'browser refs go stale after navigation').status, 0);
  assert.equal(run(home, 'add', '--kind', 'tool-economy', '--area', 'deps', '--summary', 'prefer repo utils over new deps').status, 0);
  assert.equal(run(home, 'add', '--kind', 'correction', '--area', 'browse', '--summary', 'browser refs go stale after navigation').status, 0);

  const q = run(home, 'query', 'browser');
  assert.equal(q.status, 0, q.stderr);
  const rows = q.stdout.trim().split('\n');
  assert.equal(rows.length, 1, 'exact duplicate collapses to newest');
  assert.match(rows[0], /correction\tbrowse\tbrowser refs go stale/);

  const k = run(home, 'query', 'repo utils', '--kind', 'tool-economy');
  assert.equal(k.status, 0);
  assert.match(k.stdout, /prefer repo utils/);

  const none = run(home, 'query', 'zzz-no-match');
  assert.equal(none.status, 0);
  assert.equal(none.stdout.trim(), 'none');

  const j = run(home, 'query', 'browser', '--json');
  assert.equal(j.status, 0);
  assert.equal(JSON.parse(j.stdout).length, 1);

  const bad = run(home, 'query', 'x', '--kind', 'bogus');
  assert.equal(bad.status, 2);
});
