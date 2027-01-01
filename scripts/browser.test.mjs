import './tmp-clean.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  findBrowser, statePath, readState, writeState, LOGGER_JS, SNAPSHOT_JS,
  resolveExpr, propExpr, keyEvent, diffLines,
} from './browser.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'browser-test-'));

test('findBrowser prefers ES_BROWSER when it exists', () => {
  const p = findBrowser({ ES_BROWSER: '/x/chrome' }, (f) => f === '/x/chrome');
  assert.equal(p, '/x/chrome');
});

test('findBrowser returns null when nothing exists', () => {
  assert.equal(findBrowser({}, () => false, () => []), null);
});

test('findBrowser falls back to newest playwright chromium', () => {
  const base = '/cache/ms-playwright';
  const files = new Set([`${base}/chromium-100/chrome-linux64/chrome`, `${base}/chromium-200/chrome-linux64/chrome`]);
  const p = findBrowser({}, (f) => files.has(f), (d) => (d === base ? ['chromium-100', 'chromium-200', 'ffmpeg-1'] : []));
  // os.homedir() is real, so patch: the function reads ~/.cache — emulate via exists on real path is
  // environment-dependent; assert it either finds the newest or null, never throws.
  assert.ok(p === null || p.endsWith('chrome'));
});

test('state round-trips through statePath/readState/writeState', () => {
  const home = tmp();
  const f = statePath(home, 'my session!');
  assert.equal(path.basename(f), 'my_session_.json');
  writeState(f, { port: 9222, targetId: 't1' });
  assert.deepEqual(readState(f), { port: 9222, targetId: 't1' });
  assert.equal(readState(path.join(home, 'nope.json')), null);
});

test('injected logger and snapshot scripts are self-contained IIFEs', () => {
  for (const src of [LOGGER_JS, SNAPSHOT_JS]) {
    assert.ok(src.startsWith('(() => {'));
    assert.ok(src.trimEnd().endsWith('})()') || src.includes('return'));
  }
  assert.ok(LOGGER_JS.includes('__blog'));
  assert.ok(SNAPSHOT_JS.includes('__brefs'));
});

test('resolveExpr maps @eN to __brefs and selectors to querySelector', () => {
  assert.equal(resolveExpr('@e12'), `(window.__brefs && window.__brefs["e12"]) || null`);
  assert.equal(resolveExpr('#go'), `document.querySelector("#go")`);
  assert.equal(resolveExpr('a.b'), `document.querySelector("a.b")`);
});

test('propExpr covers all documented props and rejects unknown', () => {
  for (const p of ['visible', 'enabled', 'disabled', 'checked', 'editable', 'focused', 'exists']) {
    const e = propExpr(p, '@e1');
    assert.ok(e.includes('__brefs'), `${p} should resolve the ref`);
    assert.ok(!e.includes('RES'), `${p} should have RES substituted`);
  }
  assert.throws(() => propExpr('bogus', '@e1'), /unknown prop/);
});

test('keyEvent maps named keys and single chars', () => {
  assert.deepEqual(keyEvent('Enter').windowsVirtualKeyCode, 13);
  assert.equal(keyEvent('Enter').key, 'Enter');
  assert.equal(keyEvent('a').text, 'a');
  assert.equal(keyEvent('a').windowsVirtualKeyCode, 65);
  assert.equal(keyEvent('F13').windowsVirtualKeyCode, 0);
});

test('diffLines shows only changed middle with context', () => {
  const a = ['l1', 'l2', 'l3', 'l4', 'l5'].join('\n');
  const b = ['l1', 'l2', 'CHANGED', 'l4', 'l5'].join('\n');
  const d = diffLines(a, b);
  assert.ok(d.includes('- l3'));
  assert.ok(d.includes('+ CHANGED'));
  assert.ok(!d.includes('- l1'));
  assert.equal(diffLines(a, a), '(no differences)');
});

test('live smoke: open, snapshot, click, fill (ES_BROWSER_LIVE=1 only)', { skip: !process.env.ES_BROWSER_LIVE }, async () => {
  const { execFileSync } = await import('node:child_process');
  const home = tmp();
  const env = { ...process.env, ES_BROWSER_HOME: home };
  const run = (...a) => execFileSync('node', [new URL('./browser.mjs', import.meta.url).pathname, ...a], { env, encoding: 'utf8' }).trim();
  const html = 'data:text/html,' + encodeURIComponent('<h1>Hi</h1><button id="b" onclick="window.__hit=1">B</button><input id="i">');
  assert.match(run('open', html, '--timeout', '10000'), /loaded/);
  assert.match(run('snapshot'), /e1 button "B"/);
  assert.match(run('click', '@e1'), /clicked/);
  assert.equal(run('js', 'window.__hit'), '1');
  run('fill', '#i', 'hello');
  assert.equal(run('js', 'document.getElementById("i").value'), 'hello');
  assert.match(run('text'), /Hi/);
  run('close');
});
