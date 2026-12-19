#!/usr/bin/env node
// Local CI: runs the same checks as GitHub CI in one command, with no network or spend.
//   node scripts/ci-local.mjs [--help]
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const STEPS = [
  ['lint', ['scripts/lint.mjs']],
  ['adapters', ['scripts/build-adapters.mjs', '--check']],
  ['playbook', ['scripts/check-playbook.mjs']],
  ['tests', ['--test']],
];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log('Usage: node scripts/ci-local.mjs\nRuns: lint, adapter check, playbook check, node --test. Exits nonzero if any fails.');
    process.exit(0);
  }
  if (argv.length) { console.error(`unknown argument: ${argv[0]}\nRun with --help for usage.`); process.exit(2); }
  const failed = [];
  for (const [name, args] of STEPS) {
    console.log(`\n== ${name} ==`);
    const r = spawnSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit' });
    if (r.status !== 0) failed.push(name);
  }
  console.log(`\nlocal CI: ${STEPS.length - failed.length}/${STEPS.length} checks passed${failed.length ? `; failed: ${failed.join(', ')}` : ''}`);
  process.exit(failed.length ? 1 : 0);
}
