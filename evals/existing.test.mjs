import '../scripts/tmp-clean.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { copyExisting, CREDENTIAL_NAME } from './existing.mjs';

function fakeHome() {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'existing-'));
  const mk = (rel, body = 'x') => { const p = path.join(h, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, body); };
  mk('.claude/skills/good/SKILL.md', '---\nname: good\n---\n');
  mk('.claude/skills/good/notes.md');
  mk('.claude/skills/good/auth.json', 'SECRET');
  mk('.claude/skills/good/.credentials.json', 'SECRET');
  mk('.claude/skills/good/oauth_creds.json', 'SECRET');
  mk('.claude/skills/withbinary/SKILL.md', '---\nname: withbinary\n---\n');
  mk('.claude/skills/withbinary/tool.bin', '\0\0');
  mk('.claude/skills/pruneme/SKILL.md', '---\nname: pruneme\n---\n');
  mk('.claude/.credentials.json', 'SECRET');
  mk('.claude/settings.json', '{"theme":"x"}');
  return h;
}

test('copy step never copies credential-named files', () => {
  const home = fakeHome(), trial = fs.mkdtempSync(path.join(os.tmpdir(), 'trial-'));
  const r = copyExisting(trial, { home });
  const all = []; (function w(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) e.isDirectory() ? w(path.join(d, e.name)) : all.push(path.join(d, e.name)); })(trial);
  assert.deepEqual(r.copied, ['good', 'pruneme']);
  for (const f of all) { assert.ok(!CREDENTIAL_NAME.test(f), f); assert.ok(!fs.readFileSync(f, 'utf8').includes('SECRET'), f); }
  assert.ok(all.some((f) => f.endsWith('good/notes.md')));
  assert.ok(!fs.existsSync(path.join(trial, '.claude/settings.json')), 'settings are not copied');
});

test('folders with non-markdown content are excluded and noted; pruned names are skipped', () => {
  const home = fakeHome(), trial = fs.mkdtempSync(path.join(os.tmpdir(), 'trial-'));
  const r = copyExisting(trial, { home, prune: ['pruneme'] });
  assert.deepEqual(r.copied, ['good']);
  assert.deepEqual(r.excluded.map((e) => e.name + ':' + e.reason).sort(), ['pruneme:pruned', 'withbinary:non-markdown content']);
});

test('credential name list matches the audit list', () => {
  for (const n of ['auth.json', 'auth.lock', '.credentials.json', 'oauth_creds.json', 'google_accounts.json', '.claude.json', 'credential-user-scope', 'Cookies', 'Local State', 'history.jsonl', 'x.sqlite', 'a-oauth-token-b']) assert.ok(CREDENTIAL_NAME.test('/a/' + n), n);
  assert.ok(!CREDENTIAL_NAME.test('/a/SKILL.md'));
});
