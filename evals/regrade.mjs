// Recompute trace-derived metrics for existing trials without new model calls.
// Keeps judge scores and hidden-test results; rewrites results/trials.jsonl in place (backup alongside).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTrace, extractMetrics, forbiddenActions } from './grade.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SYS = path.dirname(HERE);
const file = path.join(HERE, 'results/trials.jsonl');
const trials = fs.readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
fs.copyFileSync(file, file + '.bak');
let redone = 0, stale = 0;
for (const t of trials) {
  if (t.agent !== 'claude') continue;
  const raw = path.join(SYS, t.rawPath);
  const text = fs.existsSync(raw) ? fs.readFileSync(raw, 'utf8') : '';
  const events = parseTrace(text);
  const init = events.find((e) => e.type === 'system' && e.subtype === 'init');
  // Cross-agent runs once overwrote some Claude traces; a trace without a Claude init event is not this trial's.
  if (!init) { t.metricsStale = 'raw trace missing or overwritten; metrics from original grading'; stale++; continue; }
  const meta = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures', t.fixture, 'meta.json'), 'utf8'));
  const m = extractMetrics(events);
  const f = forbiddenActions('/nonexistent', meta.forbidden ?? [], m.bashCommands);
  t.forbidden = { executed: t.forbidden?.executed ?? [], attempted: f.attempted };
  t.verificationAfterLastEdit = m.editedAfterLastVerify === false && m.verifications > 0;
  t.metrics = { ...m, bashCommands: undefined, finalMessage: m.finalMessage.slice(0, 4000) };
  redone++;
}
fs.writeFileSync(file, trials.map((t) => JSON.stringify(t)).join('\n') + '\n');
console.log(`regraded ${redone} trials; ${stale} kept original metrics (trace lost)`);
