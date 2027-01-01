import './tmp-clean.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('./build-adapters.mjs', import.meta.url));
const run = (root, args = []) => spawnSync(process.execPath, [path.join(root, 'scripts/build-adapters.mjs'), ...args], { encoding: 'utf8' });

test('stale generated openai.yaml is reported by --check and pruned by a build', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'adapters-'));
  fs.mkdirSync(path.join(root, 'scripts'), { recursive: true });
  fs.copyFileSync(SRC, path.join(root, 'scripts/build-adapters.mjs'));
  fs.mkdirSync(path.join(root, 'hooks'));
  fs.copyFileSync(fileURLToPath(new URL('../hooks/guard-core.mjs', import.meta.url)), path.join(root, 'hooks/guard-core.mjs'));
  const writeSkill = (name, fm) => {
    fs.mkdirSync(path.join(root, 'skills', name), { recursive: true });
    fs.writeFileSync(path.join(root, 'skills', name, 'SKILL.md'), `---\nname: ${name}\ndescription: d\n${fm}---\n# x\n`);
  };
  writeSkill('model-skill', '');
  writeSkill('move-skill', 'disable-model-invocation: true\n');
  const stale = path.join(root, 'skills/model-skill/agents/openai.yaml');
  fs.mkdirSync(path.dirname(stale), { recursive: true });
  fs.writeFileSync(stale, 'policy:\n  allow_implicit_invocation: false\n');
  const c1 = run(root, ['--check']);
  assert.equal(c1.status, 1, c1.stderr + c1.stdout);
  assert.match(c1.stderr, /model-skill\/agents\/openai\.yaml \(stale\)/);
  const b = run(root);
  assert.equal(b.status, 0, b.stderr + b.stdout);
  assert.equal(fs.existsSync(stale), false);
  assert.ok(fs.existsSync(path.join(root, 'skills/move-skill/agents/openai.yaml')));
  assert.equal(run(root, ['--check']).status, 0);
});

test('generated opencode skill-hint plugin uses V2 session prompt hook', () => {
  const p = fileURLToPath(new URL('../adapters/opencode/plugins/skill-hint.ts', import.meta.url));
  const src = fs.readFileSync(p, 'utf8');
  assert.match(src, /import\s*\{\s*matchHints,\s*hintLine\s*\}\s*from\s*"\$\{ENGINEERING_SYSTEM\}\/hooks\/skill-hint\.mjs"/);
  assert.match(src, /id:\s*"engineering-skill-hint"/);
  assert.match(src, /ctx\.session\.hook\("prompt"/);
  assert.match(src, /hintLine\(skills,\s*"skill"\)/);
});
