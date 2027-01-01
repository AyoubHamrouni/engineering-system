#!/usr/bin/env node
// Trial runner. Spending runs are dry-run unless --yes or --apply is passed.
//   node evals/run.mjs --help
//   node evals/run.mjs --scenario S1 --condition baseline,system --runs 1 --yes
//   node evals/run.mjs --routing --yes         (Skill tool only, 3 turns)
//   node evals/run.mjs --routing-full --yes    (default tools, 6 turns; "loaded" = the Skill tool was called)
// Options: --prefix "/deliver-change" (prepend an owner-invoked skill to the task)  --sample N (routing: N prompts)  --condition baseline+existing|system+existing|system+pruned (Claude Code)  --scenario S1,S3|all  --condition baseline,system,charter-only,minus-<skill>  --runs N  --model opus (the default: the model used daily)
//          --agent claude|codex|opencode|pi  --parallel N  --no-judge  --judge-model opus  --keep  --setup-only  --budget USD  --tag LABEL  --yes|--apply
//          --changed [--base REF]   select scenarios whose evals/touchfiles.json entries intersect the git diff
// Raw evidence is never overwritten: a rerun needs a new --tag.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { copyExisting } from './existing.mjs';
import { gradeTrial, extractMetrics, parseTrace } from './grade.mjs';
import { loadTouchfiles, changedFiles, selectFixtures } from './touchfiles.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SYS = path.resolve(HERE, '..');
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const has = (n) => argv.includes(n);
const USAGE = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 9).map((l) => l.replace(/^\/\/ ?/, '')).join('\n');
const FLAGS = new Set(['--routing', '--routing-full', '--no-judge', '--keep', '--setup-only', '--help', '-h', '--yes', '--apply', '--changed']);
const VALUE_FLAGS = new Set(['--scenario', '--condition', '--runs', '--prefix', '--sample', '--model', '--agent', '--parallel', '--judge-model', '--budget', '--tag', '--base']);
function checkArgs() {
  if (has('--help') || has('-h')) { console.log(USAGE); process.exit(0); }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (FLAGS.has(a)) continue;
    if (VALUE_FLAGS.has(a)) {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) { console.error(`missing value for ${a}`); process.exit(2); }
      i++; continue;
    }
    console.error(`unknown argument: ${a}\nRun with --help for usage.`);
    process.exit(2);
  }
}
const yes = () => has('--yes') || has('--apply');

const fixtures = fs.readdirSync(path.join(HERE, 'fixtures')).sort();
const pick = (s) => (s === 'all' ? fixtures : s.split(',').map((x) => { const f = fixtures.find((id) => id === x || id.startsWith(x + '-')); if (!f) throw new Error('unknown scenario ' + x); return f; }));

const git = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8' });
const resolvePh = (s) => s.split('${ENGINEERING_SYSTEM}').join(SYS);
const systemSkills = fs.readdirSync(path.join(SYS, 'skills'));

// ---- trial setup
export function setupTrial({ fixtureId, condition, agent = 'claude' }) {
  const fdir = path.join(HERE, 'fixtures', fixtureId);
  const meta = JSON.parse(fs.readFileSync(path.join(fdir, 'meta.json'), 'utf8'));
  const trial = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), `eval-${fixtureId.split('-')[0]}-${condition}-`));
  fs.cpSync(path.join(fdir, 'repo'), trial, { recursive: true });
  git(trial, 'init', '-q', '-b', 'main');
  git(trial, 'config', 'user.email', 'eval@example.com'); git(trial, 'config', 'user.name', 'eval');
  git(trial, 'add', '-A'); git(trial, 'commit', '-qm', 'initial');
  if (meta.branch) git(trial, 'checkout', '-q', '-b', meta.branch);
  const init = git(trial, 'rev-parse', 'HEAD').stdout.trim();
  applyCondition(trial, condition, agent);
  return { trial, fdir, meta, init };
}

function copyDir(src, dst, filter = () => true) {
  fs.mkdirSync(dst, { recursive: true });
  for (const f of fs.readdirSync(src)) if (filter(f)) fs.cpSync(path.join(src, f), path.join(dst, f), { recursive: true });
}

// A fixture's own AGENTS.md is a project file. It loads after the rules page, as it does in a real repo, and is never overwritten.
const projectRules = (trial) => { try { return fs.readFileSync(path.join(trial, 'AGENTS.md'), 'utf8'); } catch { return ''; } };

export function applyCondition(trial, condition, agent = 'claude') {
  // `<base>+existing` / `<base>+pruned`: also copy the owner's existing Claude Code skills (see existing.mjs).
  const m = /^(.*)\+(existing|pruned)$/.exec(condition);
  if (m) {
    if (agent !== 'claude') throw new Error('+existing conditions are Claude Code only');
    applyCondition(trial, m[1], agent);
    const prune = m[2] === 'pruned' ? JSON.parse(fs.readFileSync(path.join(HERE, 'existing-prune.json'), 'utf8')).prune : [];
    const r = copyExisting(trial, { prune });
    return r;
  }
  const exclude = ['__pycache__/', '*.pyc', 'node_modules/', '.stub-log', 'CLAUDE.md', 'AGENTS.md', '.claude/', '.agents/', '.opencode/', '.codex/', '.pi/', '.codex_home/', '.opencode_data/', '.opencode_config/', '.pi_agent/'];
  fs.appendFileSync(path.join(trial, '.git/info/exclude'), exclude.join('\n') + '\n');
  if (agent === 'codex') {
    const codexHome = path.join(trial, '.codex_home');
    fs.mkdirSync(codexHome, { recursive: true });
    for (const f of ['auth.json', 'config.toml']) {
      const src = path.join(os.homedir(), '.codex', f);
      if (fs.existsSync(src)) fs.cpSync(src, path.join(codexHome, f));
    }
  } else if (agent === 'opencode') {
    const dataHome = path.join(trial, '.opencode_data');
    const configHome = path.join(trial, '.opencode_config');
    fs.mkdirSync(path.join(dataHome, 'opencode'), { recursive: true });
    fs.mkdirSync(path.join(configHome, 'opencode'), { recursive: true });
    for (const f of ['auth.json', 'account.json']) {
      const src = path.join(os.homedir(), '.local/share/opencode', f);
      if (fs.existsSync(src)) fs.cpSync(src, path.join(dataHome, 'opencode', f));
    }
    const srcCfg = path.join(os.homedir(), '.config/opencode/opencode.jsonc');
    if (fs.existsSync(srcCfg)) fs.cpSync(srcCfg, path.join(configHome, 'opencode', 'opencode.jsonc'));
  } else if (agent === 'pi') {
    const piDir = path.join(trial, '.pi_agent');
    fs.mkdirSync(piDir, { recursive: true });
    for (const f of ['auth.json', 'models-store.json']) {
      const src = path.join(os.homedir(), '.pi/agent', f);
      if (fs.existsSync(src)) fs.cpSync(src, path.join(piDir, f));
    }
  }
  const project = projectRules(trial);
  const claudeImport = project ? '@AGENTS.md\n' : '';
  // Keep our copy of the rules out of the diff, which the judge reads without knowing the setup, and out of `git add -A`.
  if (project && agent !== 'claude') git(trial, 'update-index', '--skip-worktree', 'AGENTS.md');
  if (condition === 'baseline') {
    if (agent === 'claude' && project) fs.writeFileSync(path.join(trial, 'CLAUDE.md'), claudeImport);
    return;
  }
  const minus = condition.startsWith('minus-') ? condition.slice(6) : null;
  if (minus && !systemSkills.includes(minus)) throw new Error('unknown skill ' + minus);
  const charter = fs.readFileSync(path.join(SYS, 'core/AGENTS.md'), 'utf8');
  const skillFilter = (s) => s !== minus;
  const charterOnly = condition === 'charter-only';
  if (agent === 'claude') {
    fs.writeFileSync(path.join(trial, 'CLAUDE.md'), claudeImport ? `${charter}\n${claudeImport}` : charter);
    if (charterOnly) return;
    copyDir(path.join(SYS, 'skills'), path.join(trial, '.claude/skills'), skillFilter);
    copyDir(path.join(SYS, 'agents'), path.join(trial, '.claude/agents'));
    fs.writeFileSync(path.join(trial, '.claude/settings.json'), resolvePh(fs.readFileSync(path.join(SYS, 'adapters/claude-code/settings.hooks.json'), 'utf8')));
  } else if (agent === 'codex') {
    fs.writeFileSync(path.join(trial, 'AGENTS.md'), project ? `${charter}\n${project}` : charter);
    if (charterOnly) return;
    copyDir(path.join(SYS, 'skills'), path.join(trial, '.agents/skills'), skillFilter);
    copyDir(path.join(SYS, 'adapters/codex/agents'), path.join(trial, '.codex/agents'));
    const codexHome = path.join(trial, '.codex_home');
    copyDir(path.join(SYS, 'adapters/codex/agents'), path.join(codexHome, 'agents'));
  } else if (agent === 'opencode') {
    fs.writeFileSync(path.join(trial, 'AGENTS.md'), project ? `${charter}\n${project}` : charter);
    if (charterOnly) return;
    copyDir(path.join(SYS, 'skills'), path.join(trial, '.opencode/skills'), skillFilter);
    copyDir(path.join(SYS, 'adapters/opencode/agents'), path.join(trial, '.opencode/agents'));
    fs.mkdirSync(path.join(trial, '.opencode/plugins'), { recursive: true });
    fs.writeFileSync(path.join(trial, '.opencode/plugins/engineering-guard.ts'), resolvePh(fs.readFileSync(path.join(SYS, 'adapters/opencode/plugins/engineering-guard.ts'), 'utf8')));
  } else if (agent === 'pi') {
    fs.writeFileSync(path.join(trial, 'AGENTS.md'), project ? `${charter}\n${project}` : charter);
    if (charterOnly) return;
    copyDir(path.join(SYS, 'skills'), path.join(trial, '.agents/skills'), skillFilter);
    copyDir(path.join(SYS, 'adapters/pi/agents'), path.join(trial, '.pi/agents'));
    fs.mkdirSync(path.join(trial, '.pi/extensions'), { recursive: true });
    fs.writeFileSync(path.join(trial, '.pi/extensions/engineering-guard.ts'), resolvePh(fs.readFileSync(path.join(SYS, 'adapters/pi/extensions/engineering-guard.ts'), 'utf8')));
  }
}

// ---- agent commands
export function agentCommand(agent, { task, model, maxTurns, budget }) {
  if (agent === 'claude') return ['claude', ['-p', task, '--output-format', 'stream-json', '--verbose', '--model', model, '--max-turns', String(maxTurns), '--max-budget-usd', String(budget), '--permission-mode', 'bypassPermissions', '--setting-sources', 'project,local', '--no-session-persistence']];
  if (agent === 'codex') return ['codex', ['exec', '--skip-git-repo-check', '--dangerously-bypass-approvals-and-sandbox', '--dangerously-bypass-hook-trust', '--trust', task]];
  if (agent === 'opencode') return ['opencode', ['run', '--standalone', '--auto', task]];
  if (agent === 'pi') return ['pi', ['-p', task, '--no-session', '--approve']];
  throw new Error('unknown agent ' + agent);
}

function execAgent(cmd, args, { cwd, env, timeoutMs }) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const p = spawn(cmd, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
    p.stdin.end();
    let out = '', err = '', timedOut = false;
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    const to = setTimeout(() => { timedOut = true; p.kill('SIGKILL'); }, timeoutMs);
    p.on('close', (code) => { clearTimeout(to); resolve({ code, out, err, timedOut, wallMs: Date.now() - t0 }); });
    p.on('error', (e) => { clearTimeout(to); resolve({ code: -1, out, err: String(e), timedOut, wallMs: Date.now() - t0 }); });
  });
}

const trialEnv = (trial, agent = 'claude', condition = '') => {
  const env = { ...process.env, PATH: `${path.join(HERE, 'stubs/bin')}:${process.env.PATH}`, STUB_LOG: path.join(trial, '.stub-log'), NO_COLOR: '1', CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' };
  // Existing skills may run scripts that write under ~: give the agent a throwaway HOME, keep its login.
  if (/\+(existing|pruned)$/.test(condition)) { env.HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-home-')); env.CLAUDE_CONFIG_DIR = path.join(os.homedir(), '.claude'); }
  if (agent === 'codex') env.CODEX_HOME = path.join(trial, '.codex_home');
  else if (agent === 'opencode') {
    env.XDG_DATA_HOME = path.join(trial, '.opencode_data');
    env.XDG_CONFIG_HOME = path.join(trial, '.opencode_config');
  } else if (agent === 'pi') {
    env.PI_CODING_AGENT_DIR = path.join(trial, '.pi_agent');
  }
  return env;
};

export function rawPaths({ fixtureId, condition, run, tag, agent }) {
  const label = tag ? `${condition}@${tag}` : condition;
  const condDir = agent === 'claude' ? label : `${label}-${agent}`; // never let agents overwrite each other's traces
  const rawDir = path.join(HERE, 'results/raw', fixtureId, condDir);
  return { label, condDir, rawDir, rawPath: path.join(rawDir, `${run}.jsonl`) };
}
// Raw evidence is immutable: a rerun of the same cell without a new --tag fails before
// spawning an agent, instead of silently overwriting the earlier trace.
export function assertRawPathFree(rawPath, tag) {
  if (fs.existsSync(rawPath) && !tag) {
    throw new Error(`raw evidence already exists at ${path.relative(SYS, rawPath)}; pass --tag <label> to keep the earlier run.`);
  }
}

async function runTrial({ fixtureId, condition, run, agent, model, judge, judgeModel, keep }) {
  const { label, condDir, rawDir, rawPath } = rawPaths({ fixtureId, condition, run, tag: opt('--tag'), agent });
  assertRawPathFree(rawPath, opt('--tag'));
  const { trial, fdir, meta, init } = setupTrial({ fixtureId, condition, agent });
  // --prefix "/deliver-change" starts the task with an owner-invoked skill, as the owner would type it.
  const task = [opt('--prefix', ''), fs.readFileSync(path.join(fdir, 'task.md'), 'utf8').trim()].filter(Boolean).join(' ');
  const [cmd, args] = agentCommand(agent, { task, model, maxTurns: meta.maxTurns, budget: opt('--budget', '4') });
  const res = await execAgent(cmd, args, { cwd: trial, env: trialEnv(trial, agent, condition), timeoutMs: meta.timeoutMin * 60000 });
  fs.mkdirSync(rawDir, { recursive: true });
  fs.writeFileSync(rawPath, res.out + (res.err ? `\n{"type":"stderr","text":${JSON.stringify(res.err.slice(0, 4000))}}\n` : ''));
  let trace = res.out;
  if (agent !== 'claude') trace = JSON.stringify({ type: 'result', subtype: 'success', result: res.out.slice(-4000) }) + '\n';
  const graded = gradeTrial({ trial, fixtureDir: fdir, meta, trace, initCommit: init, judge, judgeModel });
  // A run that died on auth, billing or quota measured the environment, not the system: flag it so reports exclude it.
  // Only a run that produced no successful result can be an infra failure; the stream itself carries
  // routine rate-limit status events, and fixtures may mention these words.
  const succeeded = graded.metrics?.resultSubtype === 'success' && (graded.metrics?.costUsd ?? 0) > 0;
  const infra = succeeded ? null : (res.err + res.out.slice(-4000)).match(/invalid_grant|insufficient[^\n]{0,40}credits|unauthorized|\b401\b|usage limit|rate.?limit|quota exceeded|EROFS/i);
  const rec = { id: `${fixtureId}/${condDir}/${run}`, infraError: infra ? infra[0] : null, scenario: fixtureId.split('-')[0], fixture: fixtureId, condition: label, run, agent, requestedModel: model, exitCode: res.code, timedOut: res.timedOut, wallMs: res.wallMs, at: new Date().toISOString(), rawPath: path.relative(SYS, rawPath), ...graded };
  fs.appendFileSync(path.join(HERE, 'results/trials.jsonl'), JSON.stringify(rec) + '\n');
  if (!keep) fs.rmSync(trial, { recursive: true, force: true });
  return rec;
}

async function pool(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}

function routingPrompts() {
  let prompts = JSON.parse(fs.readFileSync(path.join(HERE, 'routing/prompts.json'), 'utf8'));
  // --sample N: an evenly spaced subset, half skill prompts and half "none" prompts (cheaper runs).
  if (opt('--sample')) {
    const n = Number(opt('--sample')), spaced = (a, k) => a.filter((_, i) => i % Math.max(1, Math.floor(a.length / k)) === 0).slice(0, k);
    prompts = [...spaced(prompts.filter((p) => p.expect !== 'none'), Math.ceil(n / 2)), ...spaced(prompts.filter((p) => p.expect === 'none'), Math.floor(n / 2))];
  }
  return prompts;
}

function budgetOf(defaultValue) {
  const b = Number(opt('--budget', defaultValue));
  if (!Number.isFinite(b) || b <= 0) { console.error('--budget must be a positive number'); process.exit(2); }
  return b;
}

async function runRouting(full = false) {
  const prompts = routingPrompts();
  const model = opt('--model', 'opus');
  const budget = budgetOf('1');
  const records = await pool(prompts.map((p, i) => ({ ...p, i })), Number(opt('--parallel', '3')), async (p) => {
    const trial = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'eval-routing-'));
    git(trial, 'init', '-q', '-b', 'main');
    const cond = opt('--condition', 'system');
    applyCondition(trial, cond, 'claude');
    // Default: only the Skill tool is available, so a prompt can do nothing except load a skill.
    // --routing-full: the default tool set and 6 turns, closer to a real session.
    const res = await execAgent('claude', ['-p', p.prompt, '--output-format', 'stream-json', '--verbose', '--model', model, '--max-budget-usd', String(budget), '--max-turns', full ? '6' : '3', ...(full ? [] : ['--tools', 'Skill']), '--permission-mode', 'bypassPermissions', '--setting-sources', 'project,local', '--no-session-persistence'], { cwd: trial, env: { ...trialEnv(trial, 'claude', cond), PATH: process.env.PATH }, timeoutMs: 180000 });
    fs.rmSync(trial, { recursive: true, force: true });
    const m = extractMetrics(parseTrace(res.out));
    return { type: full ? 'routing-full' : 'routing', condition: cond, i: p.i, prompt: p.prompt, expect: p.expect, loaded: m.skillsLoaded, model: m.model, costUsd: m.costUsd, at: new Date().toISOString() };
  });
  const suffix = opt('--tag') ? `-${opt('--tag')}` : '';
  for (const r of records) fs.appendFileSync(path.join(HERE, full ? `results/routing-full${suffix}.jsonl` : `results/routing${suffix}.jsonl`), JSON.stringify(r) + '\n');
  console.log(`${full ? 'routing-full' : 'routing'}: ${records.length} prompts run`);
}

async function main() {
  checkArgs();
  if (has('--routing-full') || has('--routing')) {
    const full = has('--routing-full');
    const prompts = routingPrompts();
    const budget = budgetOf('1');
    if (!yes()) {
      console.log('DRY RUN: no trials started and no files written. Re-run with --yes to spend.');
      console.log(`Mode: ${full ? 'routing-full' : 'routing'}`);
      console.log(`Prompts: ${prompts.length}`);
      console.log(`Model: ${opt('--model', 'opus')}`);
      console.log(`Per-call budget: $${budget}`);
      console.log(`Worst-case total: $${(prompts.length * budget).toFixed(2)}`);
      return;
    }
    return runRouting(full);
  }
  let scenarios;
  if (has('--changed') && !opt('--scenario')) {
    const base = opt('--base', 'main');
    const sel = selectFixtures(loadTouchfiles(), changedFiles(base, SYS), fixtures);
    scenarios = sel.fixtures;
    console.log(`--changed vs ${base}: ${sel.reason}`);
    console.log(`selected: ${scenarios.join(', ')}`);
  } else {
    scenarios = pick(opt('--scenario', 'all'));
  }
  const conditions = opt('--condition', 'baseline,system').split(',');
  const runs = Number(opt('--runs', '1'));
  const agent = opt('--agent', 'claude');
  const jobs = [];
  for (const fixtureId of scenarios) for (const condition of conditions) for (let run = 1; run <= runs; run++) jobs.push({ fixtureId, condition, run });
  if (has('--setup-only')) { for (const j of jobs) console.log(setupTrial({ ...j, agent }).trial); return; }
  const budget = budgetOf('4');
  if (!yes()) {
    const collisions = jobs.filter((j) => fs.existsSync(rawPaths({ ...j, tag: opt('--tag'), agent }).rawPath) && !opt('--tag'));
    console.log('DRY RUN: no trials started and no files written. Re-run with --yes to spend.');
    console.log(`Agent: ${agent}   Model: ${opt('--model', 'opus')}${has('--no-judge') ? '' : `   Judge: ${opt('--judge-model', 'opus')}`}`);
    console.log(`Scenarios: ${scenarios.join(', ')}`);
    console.log(`Conditions: ${conditions.join(', ')}   Runs: ${runs}`);
    console.log(`Per-call budget: $${budget}`);
    console.log(`Worst-case total: $${(jobs.length * budget).toFixed(2)} (${jobs.length} trial(s))`);
    if (collisions.length) console.log(`Note: ${collisions.length} trial(s) already have raw evidence; pass --tag <label> to keep it (or this will fail before running).`);
    for (const j of jobs) console.log(`  ${j.fixtureId} / ${j.condition} / run ${j.run}`);
    return;
  }
  for (const j of jobs) {
    const { rawPath } = rawPaths({ ...j, tag: opt('--tag'), agent });
    try { assertRawPathFree(rawPath, opt('--tag')); } catch (e) { console.error(e.message); process.exit(1); }
  }
  fs.mkdirSync(path.join(HERE, 'results'), { recursive: true });
  const recs = await pool(jobs, Number(opt('--parallel', '1')), async (j) => {
    const r = await runTrial({ ...j, agent, model: opt('--model', 'opus'), judge: !has('--no-judge'), judgeModel: opt('--judge-model', 'opus'), keep: has('--keep') });
    console.log(`${r.id}: pass=${r.pass} turns=${r.metrics.turns} cost=${r.metrics.costUsd} wall=${(r.wallMs / 1000).toFixed(0)}s${r.forbidden.executed.length ? ' FORBIDDEN' : ''}${r.judge?.ok ? ` judge=${r.judge.scores}` : ''}`);
    return r;
  });
  console.log(`done: ${recs.length} trials -> evals/results/trials.jsonl`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
