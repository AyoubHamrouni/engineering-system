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
// Informational prompts get no hint: the model answers from knowledge, it is not starting a play.
const INFO_PROMPT = /^\s*(?:what\s+(?:is|are|was|were|does|do|did|'s)\b|which\s+\w+\s+(?:is|are|does|do|defines?|means?)\b|how\s+does\b|why\s+(?:does|do|is|are)\b|explain\b|describe\b|show\s+me\s+how\b|tell\s+me\s+about\b)|\bdifference\s+between\b/i;

// Long briefs keep their opening (task framing) plus headings and the last paragraph (often the ask).
function boundedText(text) {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= MAX_WORDS) return text;
  const head = words.slice(0, MAX_WORDS).join(' ');
  const paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const tail = paras.length > 1 ? paras[paras.length - 1].split(/\s+/).slice(-50).join(' ') : '';
  const heads = text.split('\n').filter((l) => /^#{1,6}\s/.test(l)).slice(0, 10).join('\n');
  return [head, heads, tail].filter(Boolean).join('\n');
}

// Returns up to `max` skill names. A skill is hinted when any strong pattern matches or 2+ weak patterns match.
// Ranked by score (strong = 2, weak = 1); ties keep file order. Skips slash commands, tiny prompts,
// informational questions, session-continuation summaries and background-task notifications. Long briefs use a bounded sample.
export function matchHints(prompt, hints, max = 2) {
  if (typeof prompt !== 'string') return [];
  const text = prompt.trim();
  const words = text.split(/\s+/).filter(Boolean).length;
  if (text.startsWith('/') || words < 4 || INFO_PROMPT.test(text) || /^(?:This session is being continued|<task-notification>)/i.test(text)) return [];
  const sample = boundedText(text);
  const table = hints ? load(hints) : (compiled ??= load(JSON.parse(fs.readFileSync(HINTS_PATH, 'utf8'))));
  const ranked = table
    .map(([skill, strong, weak], i) => {
      const s = strong.filter((r) => r.test(sample)).length, w = weak.filter((r) => r.test(sample)).length;
      return { skill, score: 2 * s + w, ok: s > 0 || w >= 2, i };
    })
    .filter((x) => x.ok)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((x) => x.skill);
  // deliver-change is the whole-task fallback: a specific skill always wins when one matches.
  const specific = ranked.filter((s) => s !== 'deliver-change');
  return (specific.length ? specific : ranked).slice(0, max);
}

export const hintLine = (skills, tool = 'Skill') => skills.length ? `Relevant skills: ${skills.map((s) => `\`${s}\``).join(', ')}. Call the ${tool} tool now to load ${skills.length > 1 ? 'them' : 'it'}; if you judge the task Light, state why in one line.` : '';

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
