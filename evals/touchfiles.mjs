// Diff-based eval selection. Each fixture declares which repo paths can affect
// it ("touchfiles"); --changed runs only fixtures whose touchfiles intersect the
// git diff. Conservative by design: paths not claimed by any fixture, fixtures
// not listed in touchfiles.json, and an empty diff all select EVERY fixture.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

export function loadTouchfiles(file = path.join(HERE, 'touchfiles.json')) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return { global: [], fixtures: {} }; }
}

// Supports ** (any depth) and * (within a segment).
export function matchGlob(file, pattern) {
  const src = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '\u0001')
    .replace(/\*/g, '[^/]*')
    .replace(/\u0001/g, '.*');
  return new RegExp('^' + src + '$').test(file);
}

function mergeBase(cwd, base) {
  const r = spawnSync('git', ['merge-base', 'HEAD', base], { cwd, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}

export function changedFiles(base = 'main', cwd = ROOT) {
  // Fall back through common default-branch names.
  let mb = mergeBase(cwd, base);
  let usedBase = base;
  if (!mb) {
    for (const alt of ['main', 'master', 'origin/HEAD']) {
      if (alt === base) continue;
      mb = mergeBase(cwd, alt);
      if (mb) { usedBase = alt; break; }
    }
  }
  if (!mb) return { error: `cannot find merge-base with ${base}` };
  // Worktree-vs-merge-base covers committed branch changes AND uncommitted
  // edits in one diff; untracked files need a separate listing.
  const d = spawnSync('git', ['diff', '--name-only', mb], { cwd, encoding: 'utf8' });
  if (d.status !== 0) return { error: `git diff failed: ${(d.stderr || '').trim()}` };
  const u = spawnSync('git', ['ls-files', '--others', '--exclude-standard'], { cwd, encoding: 'utf8' });
  const files = [...new Set([...d.stdout.split('\n'), ...(u.stdout || '').split('\n')].filter(Boolean))];
  return { files, base: usedBase };
}

// Returns { fixtures: [...], reason } — fixtures is ALL fixtures when selection
// must be conservative (no diff, no matches, unmapped fixture present is handled
// by callers passing the full fixture list for "unmapped → all").
export function selectFixtures(touch, changed, allFixtures) {
  if (!changed || changed.error) return { fixtures: allFixtures, reason: changed?.error || 'no diff info — running all' };
  if (!changed.files.length) return { fixtures: allFixtures, reason: 'no changed files — running all' };
  const globalHit = changed.files.some((f) => (touch.global || []).some((g) => matchGlob(f, g)));
  if (globalHit) return { fixtures: allFixtures, reason: 'global touchfiles changed — running all' };
  const selected = new Set();
  for (const f of allFixtures) {
    const pats = touch.fixtures?.[f];
    if (!pats) { selected.add(f); continue; } // unmapped fixture: conservative, always runs
    if (changed.files.some((c) => pats.some((g) => matchGlob(c, g)))) selected.add(f);
  }
  if (!selected.size) return { fixtures: allFixtures, reason: 'no touchfiles matched — running all (safe default)' };
  return { fixtures: allFixtures.filter((f) => selected.has(f)), reason: `selected by ${changed.files.length} changed file(s)` };
}
