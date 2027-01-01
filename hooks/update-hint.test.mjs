import '../scripts/tmp-clean.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { localVersion, githubRepo, parseVersion, isNewer, defaultBranch, remoteVersion, hintLine, shouldNotify } from './update-hint.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'es-update-'));

test('localVersion reads VERSION and tolerates absence', () => {
  const d = tmp();
  assert.equal(localVersion(d), null);
  fs.writeFileSync(path.join(d, 'VERSION'), '1.2.3\n');
  assert.equal(localVersion(d), '1.2.3');
});

test('githubRepo parses https and ssh remotes, rejects others', () => {
  assert.deepEqual(githubRepo('https://github.com/AyoubHamrouni/engineering-system.git'), { owner: 'AyoubHamrouni', repo: 'engineering-system' });
  assert.deepEqual(githubRepo('git@github' + '.com:AyoubHamrouni/engineering-system.git'), { owner: 'AyoubHamrouni', repo: 'engineering-system' });
  assert.deepEqual(githubRepo('https://github.com/o/r'), { owner: 'o', repo: 'r' });
  assert.equal(githubRepo('https://gitlab.com/o/r.git'), null);
  assert.equal(githubRepo('not a url'), null);
});

test('isNewer compares semver tuples', () => {
  assert.equal(isNewer('1.1.0', '1.0.0'), true);
  assert.equal(isNewer('1.0.1', '1.0.0'), true);
  assert.equal(isNewer('2.0.0', '1.9.9'), true);
  assert.equal(isNewer('1.0.0', '1.0.0'), false);
  assert.equal(isNewer('1.0.0', '1.1.0'), false);
  assert.equal(isNewer('1.0', '1.0.0'), false);
  assert.equal(isNewer('garbage', '1.0.0'), false);
});

test('defaultBranch parses symref and falls back to main', () => {
  const run = () => 'ref: refs/heads/trunk\tHEAD\nabc123\tHEAD\n';
  assert.equal(defaultBranch('/x', run), 'trunk');
  assert.equal(defaultBranch('/x', () => { throw new Error('offline'); }), 'main');
  assert.equal(defaultBranch('/x', () => 'abc\tHEAD'), 'main');
});

test('remoteVersion caches fresh hits and refetches stale ones', async () => {
  const d = tmp(), cache = path.join(d, 'c.json');
  const run = (args) => args[0] === 'remote' ? 'https://github.com/o/r.git' : 'ref: refs/heads/main\tHEAD';
  const fetchImpl = async () => '9.9.9';
  const r1 = await remoteVersion({ root: d, cachePath: cache, run, fetchImpl, now: 1000 });
  assert.equal(r1.version, '9.9.9');
  let calls = 0;
  const counting = async () => { calls++; return '8.8.8'; };
  const r2 = await remoteVersion({ root: d, cachePath: cache, run, fetchImpl: counting, now: 2000 });
  assert.equal(r2.version, '9.9.9');
  assert.equal(calls, 0);
  const r3 = await remoteVersion({ root: d, cachePath: cache, run, fetchImpl: counting, now: 1000 + 25 * 60 * 60 * 1000 });
  assert.equal(r3.version, '8.8.8');
  assert.equal(calls, 1);
});

test('remoteVersion caches failures briefly and rejects bad versions', async () => {
  const d = tmp(), cache = path.join(d, 'c.json');
  const run = (a) => a[0] === 'remote' ? 'https://github.com/o/r.git' : 'ref: refs/heads/main\tHEAD';
  const bad = await remoteVersion({ root: d, cachePath: cache, run, fetchImpl: async () => 'not-a-version', now: 1000 });
  assert.equal(bad.version, null);
  const fresh = await remoteVersion({ root: d, cachePath: cache, run, fetchImpl: async () => '2.0.0', now: 2000 });
  assert.equal(fresh.version, null); // failure cached for 1h
  const later = await remoteVersion({ root: d, cachePath: cache, run, fetchImpl: async () => '2.0.0', now: 1000 + 2 * 60 * 60 * 1000 });
  assert.equal(later.version, '2.0.0');
});

test('remoteVersion is quiet for non-GitHub remotes and offline', async () => {
  const d = tmp(), cache = path.join(d, 'c.json');
  const gitlab = await remoteVersion({ root: d, cachePath: cache, run: () => 'https://gitlab.com/o/r.git', fetchImpl: async () => '9.9.9', now: 1 });
  assert.equal(gitlab.version, null);
  const offline = await remoteVersion({ root: d, cachePath: path.join(d, 'c2.json'), run: () => { throw new Error('no git'); }, fetchImpl: async () => '9.9.9', now: 1 });
  assert.equal(offline.version, null);
});

test('shouldNotify fires once per remote version', () => {
  assert.equal(shouldNotify({ local: '1.0.0', remote: '1.1.0', notified: undefined }), true);
  assert.equal(shouldNotify({ local: '1.0.0', remote: '1.1.0', notified: '1.1.0' }), false);
  assert.equal(shouldNotify({ local: '1.0.0', remote: '1.2.0', notified: '1.1.0' }), true);
  assert.equal(shouldNotify({ local: '1.0.0', remote: '1.0.0', notified: undefined }), false);
  assert.equal(shouldNotify({ local: '1.0.0', remote: null, notified: undefined }), false);
});

test('hintLine names versions and the update command', () => {
  const line = hintLine('1.0.0', '1.1.0', '/repo');
  assert.match(line, /v1\.1\.0/);
  assert.match(line, /v1\.0\.0/);
  assert.match(line, /git pull/);
  assert.match(line, /\/repo/);
  const release = hintLine('1.0.0', '1.1.0', '/srv/u/.engineering-system/release');
  assert.match(release, /--release latest --apply/); assert.doesNotMatch(release, /git pull/);
});
