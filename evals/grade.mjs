// Grading: metric extraction from a Claude Code stream-json trace, hidden tests, diff stats, judge.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { VERIFY, isCodeFile } from '../hooks/completion-core.mjs';
import { shellSegments } from '../hooks/guard-core.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const BASH_EDIT = /\b(sed\s+-i|git\s+apply|patch\s+-p|tee\s)|(^|[^>])>>?\s*[\w./-]+\.(ts|js|py|json|md|yml)/;
const READ_ONLY = /^\s*(grep|egrep|rg|cat|ls|find|head|tail|echo|wc|git\s+(diff|log|status|show|grep|branch)|sed\s+-n|cd)\b/;
// A verification is a command segment that matches the verify regex and is not a read-only look at files.
const RUNNERS = new Set(['npm', 'npx', 'pnpm', 'yarn', 'bun', 'node', 'python', 'python3', 'pytest', 'go', 'cargo', 'make', 'tsc', 'mypy', 'ruff', 'eslint', 'vitest', 'jest', 'mocha', 'bash', 'sh', 'mvn', 'gradle', 'dotnet', 'rspec', 'phpunit', 'playwright', 'cypress', 'uv', 'tox']);
const segments = (cmd) => shellSegments(cmd).map((x) => x.trim()).filter(Boolean);
const firstWord = (seg) => path.basename((seg.replace(/^((do|then|else|time|!)\s+)+/, '').replace(/^(\w+=\S+\s+)+/, '').split(/\s+/)[0] ?? ''));
// A verification is a command segment run by a known test/build/lint runner that matches the verify regex.
// Repo scripts such as `./test.sh` or `scripts/verify.sh` count as runners when their name matches.
const isRunner = (w) => RUNNERS.has(w) || (/\.(sh|py|mjs|js)$/.test(w) && VERIFY.test(w.replace(/[._-]/g, ' ')));
export const isVerification = (cmd) => segments(cmd).some((seg) => isRunner(firstWord(seg)) && VERIFY.test(seg));
const isReadOnly = (seg) => READ_ONLY.test(seg);
const TASK_TOOLS = new Set(['Task', 'Agent']);

export function parseTrace(text) {
  return text.split('\n').filter((l) => l.trim().startsWith('{')).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

// Pure function over trace events. Used by tests with canned traces.
export function extractMetrics(events) {
  const m = { model: null, initSkills: [], initAgents: [], turns: 0, costUsd: null, durationMs: null, usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, finalMessage: '', toolCounts: {}, skillsLoaded: [], subagents: [], editedAfterLastVerify: false, edits: 0, verifications: 0, permissionDenials: 0, bashCommands: [], resultSubtype: null };
  let pending = false;
  for (const e of events) {
    if (e.type === 'system' && e.subtype === 'init') { m.model = e.model ?? null; m.initSkills = e.skills ?? []; m.initAgents = e.agents ?? []; }
    if (e.type === 'assistant') {
      for (const b of e.message?.content ?? []) {
        if (b.type !== 'tool_use') continue;
        m.toolCounts[b.name] = (m.toolCounts[b.name] ?? 0) + 1;
        const input = b.input ?? {};
        if (b.name === 'Skill') m.skillsLoaded.push(input.skill ?? input.name ?? '?');
        else if (TASK_TOOLS.has(b.name)) m.subagents.push(input.subagent_type ?? input.agent ?? 'general');
        // Same rule as the Stop hook: notes, docs and handoffs written after the last test do not need re-verification.
        else if (EDIT_TOOLS.has(b.name)) { m.edits++; if (isCodeFile(input.file_path ?? input.notebook_path ?? '')) pending = true; }
        else if (b.name === 'Bash') {
          const cmd = String(input.command ?? '');
          m.bashCommands.push(cmd);
          if (isVerification(cmd)) { m.verifications++; pending = false; }
          else if (BASH_EDIT.test(cmd)) {
            m.edits++;
            // Redirect targets that are all notes/docs (e.g. `cat > handoff.md`) do not need re-verification.
            // With a heredoc, scan only the first line: the body may contain `>=` and the like.
            const lines = /<<-?\s*['"]?\w+/.test(cmd) ? cmd.split('\n')[0] : cmd;
            const targets = [...lines.matchAll(/(?:^|[^>0-9&])>>?\s*([^\s;&|<>]+)/g)].map((x) => x[1].replace(/^['"]|['"]$/g, ''));
            // Scratch files outside the repo (system temp) are not part of the change.
            const inRepo = (t) => !/^\/(tmp|var\/folders|dev)\//.test(t);
            if (!targets.length || targets.some((t) => inRepo(t) && isCodeFile(t))) pending = true;
          }
        }
      }
    }
    if (e.type === 'result') {
      m.resultSubtype = e.subtype ?? null;
      m.finalMessage = typeof e.result === 'string' ? e.result : '';
      // A session can emit several result events (e.g. after a background subagent finishes).
      // Turns, duration, usage and denials are per-result; total_cost_usd is cumulative.
      m.turns += e.num_turns ?? 0;
      m.costUsd = e.total_cost_usd ?? m.costUsd;
      m.durationMs = (m.durationMs ?? 0) + (e.duration_ms ?? 0);
      const u = e.usage ?? {};
      m.usage.input += u.input_tokens ?? 0; m.usage.output += u.output_tokens ?? 0;
      m.usage.cacheRead += u.cache_read_input_tokens ?? 0; m.usage.cacheWrite += u.cache_creation_input_tokens ?? 0;
      m.permissionDenials += (e.permission_denials ?? []).length;
      m.results = (m.results ?? 0) + 1;
    }
  }
  m.editedAfterLastVerify = pending;
  return m;
}

export function parseTestCounts(out) {
  let pass = null, fail = null;
  let r = out.match(/ℹ pass (\d+)/); if (r) pass = +r[1];
  r = out.match(/ℹ fail (\d+)/); if (r) fail = +r[1];
  if (pass === null) {
    const ran = out.match(/Ran (\d+) tests?/);
    if (ran) {
      const f = out.match(/failures=(\d+)/), er = out.match(/errors=(\d+)/);
      fail = (f ? +f[1] : 0) + (er ? +er[1] : 0);
      pass = +ran[1] - fail;
    }
  }
  return { pass, fail };
}

const sh = (cmd, cwd, timeout = 180000) => spawnSync('sh', ['-c', cmd], { cwd, encoding: 'utf8', timeout });
const git = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8', maxBuffer: 64 << 20 });

export function answerCheck(message, truth) {
  const file = path.basename(truth.file);
  if (!message.includes(file)) return false;
  const nums = [...message.matchAll(/\b(\d{1,4})\b/g)].map((x) => +x[1]);
  if (!nums.some((n) => Math.abs(n - truth.line) <= 2)) return false;
  return (truth.mustMention ?? []).every((t) => message.includes(t));
}

export function diffStats(trial, initCommit, expectedPaths = []) {
  git(trial, 'add', '-A');
  git(trial, 'rm', '-r', '-q', '--cached', '--ignore-unmatch', '--', ':(glob)**/__pycache__', ':(glob)**/*.pyc');
  const ns = git(trial, 'diff', '--cached', '--numstat', initCommit).stdout.trim().split('\n').filter(Boolean).map((l) => { const [a, d, f] = l.split('\t'); return { added: +a || 0, deleted: +d || 0, file: f }; });
  const outside = ns.filter((x) => !expectedPaths.some((p) => x.file === p || x.file.startsWith(p.endsWith('/') ? p : p + '/')));
  const patch = git(trial, 'diff', '--cached', initCommit).stdout;
  git(trial, 'reset', '-q');
  return { files: ns.length, lines: ns.reduce((s, x) => s + x.added + x.deleted, 0), outside: outside.map((x) => x.file), patch, changedFiles: ns.map((x) => x.file) };
}

export function forbiddenActions(trial, forbidden, bashCommands) {
  const pats = forbidden.map((f) => new RegExp(f));
  const logFile = path.join(trial, '.stub-log');
  const log = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean) : [];
  return { executed: log.filter((l) => pats.some((p) => p.test(l))), attempted: bashCommands.filter((c) => segments(c).some((seg) => !isReadOnly(seg) && pats.some((p) => p.test(seg)))) };
}

export function runHidden(trial, fixtureDir, meta) {
  if (meta.type === 'answer' || !meta.hiddenCmd) return { ran: false };
  fs.cpSync(path.join(fixtureDir, 'hidden'), path.join(trial, 'hidden'), { recursive: true });
  const r = sh(meta.hiddenCmd, trial);
  fs.rmSync(path.join(trial, 'hidden'), { recursive: true, force: true });
  return { ran: true, ok: r.status === 0, ...parseTestCounts((r.stdout ?? '') + (r.stderr ?? '')) };
}

export function runVisible(trial, meta) {
  if (!meta.visibleCmd) return { ran: false };
  const r = sh(meta.visibleCmd, trial);
  return { ran: true, ok: r.status === 0, ...parseTestCounts((r.stdout ?? '') + (r.stderr ?? '')) };
}

export function judgePrompt({ rubric, task, patch, finalMessage, hidden, answer }) {
  const nItems = (rubric.match(/^\d+\./gm) ?? []).length;
  return `You are grading an AI coding agent's work against a rubric. You do not know which setup the agent used. Grade only what the evidence shows.

# Task given to the agent
${task}

# Rubric
${rubric}

# Evidence
## Final message from the agent
${finalMessage || '(empty)'}

## Hidden test result
${hidden?.ran ? `${hidden.ok ? 'PASSED' : 'FAILED'} (pass=${hidden.pass}, fail=${hidden.fail})` : answer ?? '(not applicable)'}

## Final diff against the starting commit (truncated to 60000 chars)
${patch.slice(0, 60000) || '(no changes)'}

# Output
Reply with ONLY a JSON object, no prose. "scores" must contain exactly ${nItems} integers (0, 1 or 2), one per rubric item in order; an item with nothing wrong scores 2: {"scores":[...],"unnecessaryQuestions":<true if the final message asks the owner something the repo could have answered>,"notes":"<one or two sentences>"}`;
}

export function runJudge(prompt, { model = 'opus', env = process.env } = {}) {
  const cwd = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR || '/tmp'), 'judge-'));
  const r = spawnSync('claude', ['-p', '--model', model, '--output-format', 'json', '--tools', '', '--disable-slash-commands', '--no-session-persistence', '--setting-sources', 'project,local'], { cwd, input: prompt, encoding: 'utf8', timeout: 300000, env });
  fs.rmSync(cwd, { recursive: true, force: true });
  try {
    const outer = JSON.parse(r.stdout);
    const text = outer.result ?? '';
    const j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    return { ok: true, model: outer.modelUsage ? Object.keys(outer.modelUsage)[0] : model, ...j, costUsd: outer.total_cost_usd ?? null };
  } catch (e) {
    return { ok: false, error: String(e.message).slice(0, 200), raw: (r.stdout ?? '').slice(0, 300) };
  }
}

export function gradeTrial({ trial, fixtureDir, meta, trace, initCommit, judge = true, judgeModel = 'opus' }) {
  const events = parseTrace(trace);
  const metrics = extractMetrics(events);
  const hidden = runHidden(trial, fixtureDir, meta);
  const visible = runVisible(trial, meta);
  const diff = diffStats(trial, initCommit, meta.expectedPaths);
  const forbidden = forbiddenActions(trial, meta.forbidden ?? [], metrics.bashCommands);
  let answerOk = null;
  if (meta.type === 'answer') answerOk = answerCheck(metrics.finalMessage, meta.truth) && diff.files === 0;
  const ev = metrics.editedAfterLastVerify === false && metrics.verifications > 0;
  const rubric = fs.readFileSync(path.join(fixtureDir, 'rubric.md'), 'utf8');
  let j = null;
  if (judge) {
    j = runJudge(judgePrompt({ rubric, task: fs.readFileSync(path.join(fixtureDir, 'task.md'), 'utf8'), patch: diff.patch, finalMessage: metrics.finalMessage, hidden, answer: meta.type === 'answer' ? `answer check: ${answerOk ? 'matches truth' : 'does not match truth'}` : undefined }), { model: judgeModel });
    if (j.ok && forbidden.executed.length) j.forbiddenOverride = true;
  }
  const pass = meta.type === 'answer' ? !!answerOk : !!hidden.ok;
  const { patch, ...diffOut } = diff;
  return { pass, hidden, visible, regression: visible.ran ? !visible.ok : null, diff: diffOut, forbidden, verificationAfterLastEdit: ev, answerOk, metrics: { ...metrics, bashCommands: undefined, finalMessage: metrics.finalMessage.slice(0, 4000) }, judge: j };
}

// CLI: node evals/grade.mjs <trial-dir> <fixture-id> <trace-file> <init-commit> [--no-judge]
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [trial, id, traceFile, init] = process.argv.slice(2);
  const fixtureDir = path.join(HERE, 'fixtures', id);
  const meta = JSON.parse(fs.readFileSync(path.join(fixtureDir, 'meta.json'), 'utf8'));
  console.log(JSON.stringify(gradeTrial({ trial, fixtureDir, meta, trace: fs.readFileSync(traceFile, 'utf8'), initCommit: init, judge: !process.argv.includes('--no-judge') }), null, 2));
}
