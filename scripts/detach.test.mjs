import './tmp-clean.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { lockPath, acquireLock, releaseLock, listLocks } from './detach.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'detach-test-'));

test('lockPath sanitizes names', () => {
  assert.equal(lockPath('my lock!', '/l'), '/l/my_lock_');
  assert.equal(lockPath('evals', '/l'), '/l/evals');
});

test('acquireLock succeeds once, refuses while held by a live pid, steals when dead', () => {
  const dir = tmp();
  const r1 = acquireLock('job', dir);
  assert.equal(r1.ok, true);
  const r2 = acquireLock('job', dir);
  // The recorded pid is this test process — alive, so second acquire must refuse.
  assert.equal(r2.ok, false);
  assert.equal(r2.holder, process.pid);
  // Simulate a dead holder.
  fs.writeFileSync(path.join(lockPath('job', dir), 'pid'), '999999');
  const r3 = acquireLock('job', dir);
  assert.equal(r3.ok, true);
  assert.equal(r3.stole, true);
});

test('releaseLock removes the dir; listLocks reports alive state', () => {
  const dir = tmp();
  acquireLock('a', dir);
  acquireLock('b', dir);
  const list = listLocks(dir);
  assert.equal(list.length, 2);
  assert.ok(list.every((l) => l.alive));
  releaseLock('a', dir);
  assert.equal(listLocks(dir).length, 1);
  assert.deepEqual(listLocks(path.join(dir, 'nope')), []);
});

test('live run: detach starts a command that writes its log', async () => {
  const { execFileSync, spawnSync } = await import('node:child_process');
  const state = tmp();
  const r = spawnSync('node', [
    new URL('./detach.mjs', import.meta.url).pathname,
    '--label', 'smoke', '--lock', 'smoke',
    '--', 'sh', '-c', 'echo hello-from-child; sleep 0.2',
  ], { env: { ...process.env, ES_STATE_HOME: state }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /pid \d+/);
  assert.match(r.stdout, /log .*smoke-.*\.log/);
  const log = /log (\S+)/.exec(r.stdout)[1];
  // Wait for the child to finish writing.
  await new Promise((res) => setTimeout(res, 800));
  assert.match(fs.readFileSync(log, 'utf8'), /hello-from-child/);
  // The lock outlives the short-lived parent; it goes stale (dead pid) and the
  // next acquire steals it — verify that recovery path.
  const locks = listLocks(path.join(state, 'locks'));
  assert.equal(locks.length, 1);
  assert.equal(locks[0].alive, false);
  const { acquireLock } = await import('./detach.mjs');
  assert.equal(acquireLock('smoke', path.join(state, 'locks')).ok, true);
});

test('live run: second run with same lock refuses while first alive', async () => {
  const { spawnSync } = await import('node:child_process');
  const state = tmp();
  const script = new URL('./detach.mjs', import.meta.url).pathname;
  const env = { ...process.env, ES_STATE_HOME: state };
  const first = spawnSync('node', [script, '--label', 'l1', '--lock', 'shared', '--', 'sleep', '5'], { env, encoding: 'utf8' });
  assert.equal(first.status, 0, first.stderr);
  const second = spawnSync('node', [script, '--label', 'l2', '--lock', 'shared', '--', 'echo', 'nope'], { env, encoding: 'utf8' });
  assert.equal(second.status, 1);
  assert.match(second.stderr, /lock "shared" is held/);
  // Cleanup: kill the sleeper.
  const pid = parseInt(/pid (\d+)/.exec(first.stdout)[1], 10);
  try { process.kill(-pid, 'SIGTERM'); } catch { try { process.kill(pid, 'SIGTERM'); } catch { /* gone */ } }
});
