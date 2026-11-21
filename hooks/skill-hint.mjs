#!/usr/bin/env node
// UserPromptSubmit hook: print one line naming the top 2 skills whose hint patterns match the prompt.
// Fails open: any error exits 0 with no output.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HINTS_PATH = fileURLToPath(new URL('./skill-hints.json', import.meta.url));
let compiled = null;
const rx = (list = []) => list.map((p) => new RegExp(p, 'i'));
const load = (hints) => Object.entries(hints).map(([skill, v]) => [skill, rx(v.strong), rx(v.weak)]);
const MAX_WORDS = 150;

// Returns up to `max` skill names. A skill is hinted when any strong pattern matches or 2+ weak patterns match.
// Ranked by score (strong = 2, weak = 1); ties keep file order. Skips slash commands, tiny prompts,
// long briefs (planning work) and session-continuation summaries.
export function matchHints(prompt, hints, max = 2) {
  if (typeof prompt !== 'string') return [];
  const text = prompt.trim();
  const words = text.split(/\s+/).filter(Boolean).length;
  if (text.startsWith('/') || words < 4 || words > MAX_WORDS || /^This session is being continued/i.test(text)) return [];
  const table = hints ? load(hints) : (compiled ??= load(JSON.parse(fs.readFileSync(HINTS_PATH, 'utf8'))));
  return table
    .map(([skill, strong, weak], i) => {
      const s = strong.filter((r) => r.test(text)).length, w = weak.filter((r) => r.test(text)).length;
      return { skill, score: 2 * s + w, ok: s > 0 || w >= 2, i };
    })
    .filter((x) => x.ok)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, max)
    .map((x) => x.skill);
}

export const hintLine = (skills) => skills.length ? `Relevant skills: ${skills.map((s) => `\`${s}\``).join(', ')}. Load them before starting unless the task is Light.` : '';

// Local usage ledger: a timestamp and skill names only, never the prompt. Off with ES_USAGE_LOG=0. Never throws.
function logHint(skills) {
  try {
    if (process.env.ES_USAGE_LOG === '0') return;
    const names = (Array.isArray(skills) ? skills : []).map((s) => (typeof s === 'string' ? s : s?.skill ?? s?.name)).filter(Boolean);
    if (!names.length) return;
    const dir = path.join(process.env.HOME || os.homedir(), '.engineering-system/usage');
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, 'hints.log'), `${new Date().toISOString()}\t${names.join(',')}\n`);
  } catch { /* fail open */ }
}

async function main() {
  let raw = '';
  for await (const c of process.stdin) raw += c;
  const skills = matchHints(JSON.parse(raw).prompt);
  const line = hintLine(skills);
  if (line) { process.stdout.write(line + '\n'); logHint(skills); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch(() => {}).finally(() => process.exit(0));
