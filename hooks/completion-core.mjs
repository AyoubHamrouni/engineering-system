// Shared definitions for the completion check (Claude Code / Codex transcript hook and the Pi extension).
import fs from 'node:fs';
import path from 'node:path';
import { shellParts } from './guard-core.mjs';

export const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
export const NON_CODE = /(\.(md|txt|rst)$)|(^|\/)(docs|\.agent-work)\//;
export const VERIFY = /\b(test|tests|pytest|unittest|tox|nox|jest|vitest|mocha|go test|cargo test|cargo check|tsc|mypy|pyright|ruff|eslint|lint|typecheck|build|make|gradle|mvn|dotnet test|rspec|phpunit|playwright|cypress|verify)\b|verify-[\w-]+\//;
export const REASON = 'Files changed and no test/build/lint run has passed since: none ran, or the latest one failed, was hidden by a pipe, or has no result yet. Run the relevant checks and report a verdict, or state in one line why verification does not apply.';

// Judged from the repo that holds the file, so code in a worktree under `.agent-work/` is code.
export function isCodeFile(p) {
  if (typeof p !== 'string' || p === '') return false;
  if (path.isAbsolute(p) && NON_CODE.test(p)) {
    for (let d = path.dirname(p); d !== path.dirname(d); d = path.dirname(d)) {
      if (fs.existsSync(path.join(d, '.git'))) return !NON_CODE.test(path.relative(d, p));
    }
  }
  return !NON_CODE.test(p);
}

// A verification is a command segment run by a known test, build or lint runner that matches VERIFY.
// Repo scripts such as `./test.sh` or `scripts/verify.sh` count when their name matches.
const RUNNERS = new Set(['npm', 'npx', 'pnpm', 'yarn', 'bun', 'bunx', 'node', 'deno', 'python', 'python3', 'pytest', 'uv', 'uvx', 'poetry', 'pdm', 'hatch', 'pipenv', 'tox', 'nox', 'mypy', 'pyright', 'ruff', 'go', 'cargo', 'make', 'just', 'cmake', 'ctest', 'bazel', 'tsc', 'eslint', 'vitest', 'jest', 'mocha', 'turbo', 'nx', 'bash', 'sh', 'zsh', 'mvn', 'mvnw', 'gradle', 'gradlew', 'dotnet', 'bundle', 'rake', 'rspec', 'php', 'composer', 'phpunit', 'mix', 'swift', 'playwright', 'cypress', 'docker', 'podman']);
const isRunner = (w) => RUNNERS.has(w) || (/\.(sh|py|mjs|js)$/.test(w) && VERIFY.test(w.replace(/[._-]/g, ' ')));
// Adding a test tool, or asking for its version, checks nothing.
const NOT_A_CHECK = /^\S+\s+(?:pip\s+)?(?:install|i|add|ci|remove|uninstall|update|upgrade)\b|\s--(?:version|help)\b/;
const PREFIX = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{', 'exec', 'env', 'command', 'nohup', 'time', 'timeout', 'sudo', 'nice']);

function withoutPrefix(words) {
  let i = 0;
  while (i < words.length) {
    const w = path.basename(words[i]);
    if (/^[A-Za-z_]\w*=/.test(words[i])) { i++; continue; }
    if (!PREFIX.has(w)) break;
    i++;
    while (words[i]?.startsWith('-')) i += /^-[ksun]$/.test(words[i]) ? 2 : 1;
    if (w === 'timeout') i++; // the duration
  }
  return words.slice(i);
}

// null when the command runs no check. Otherwise { hidden }: true when the shell can report success although
// the check failed, because something other than `&&` follows it.
export function verification(command) {
  const { segs, tail } = shellParts(command);
  if (tail === '&') return null; // left running in the shell: its outcome never comes back
  for (let i = segs.length - 1; i >= 0; i--) {
    const words = withoutPrefix(segs[i].words);
    if (!words.length) continue;
    const hidden = segs.slice(i + 1).some((s) => s.sep !== '&&');
    const prog = path.basename(words[0]), c = words.findIndex((w) => /^-[a-z]*c$/.test(w));
    if (['bash', 'sh', 'zsh'].includes(prog) && c > 0) {
      const inner = verification(words[c + 1]);
      if (inner) return { hidden: hidden || inner.hidden };
      continue;
    }
    const seg = [prog, ...words.slice(1)].join(' ');
    if (isRunner(prog) && VERIFY.test(seg) && !NOT_A_CHECK.test(seg)) return { hidden };
  }
  return null;
}
export const isVerification = (command) => verification(command) !== null;

// Failure reports of common runners, read only when the exit code cannot be trusted.
// shortcut: a runner that prints none of these still passes, add its format when one is seen; CI is the real gate.
const FAILED = [
  /^\W*fail(?:ed|ures?)?\b\W*[1-9]/i, // "fail 3", "# fail 3", "Failures: 2"
  /\b[1-9]\d* (?:\w+ )?(?:failed|failures?|failing|errors?)\b/i, // "2 failed", "3 tests failed", "2 error(s)"
  /\b(?:failures|errors)=[1-9]/i, // unittest
  /^\s*(?:not ok\b|--- FAIL\b|FAIL(?:ED)?\b|BUILD FAIL|npm ERR!|npm error\b)/,
  /\btest result: FAILED\b/,
  /\berror(?: TS\d+|\[E\d+\])?: /,
  /^\s*exit(?: code| status)?\W+[1-9]/i, // `echo "exit $?"`
];
const PASS_LINE = /^\s*(?:[✓✔√]|ok\b)|\bPASS(?:ED)?\s*$/;
export function reportsFailure(output, command = '') {
  const lines = String(output ?? '').replace(/\u001b\[[0-9;]*m/g, '').split('\n').filter((l) => !PASS_LINE.test(l));
  if (/\becho\s+"?\$\?/.test(command) && lines.some((l) => /^\s*[1-9]\d{0,2}\s*$/.test(l))) return true; // `echo $?`
  return lines.some((l) => FAILED.some((re) => re.test(l)));
}


// Spec acceptance criteria: a spec written or edited this session must not end with unchecked criteria.
export const SPEC_PATH = /(^|\/)(\.agent-work\/[^/]+\/spec\.md|docs\/specs\/[^/]+\.md|docs\/specs\/[^/]+\/spec\.md|docs\/changes\/[^/]+\/spec\.md)$/;
export const isSpecFile = (p) => typeof p === 'string' && SPEC_PATH.test(p);
export function uncheckedCriteria(text) {
  const m = text.match(/^##\s+Acceptance criteria\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/mi);
  return m ? (m[1].match(/^\s*[-*]\s+\[ \]/gm) || []).length : 0;
}
// Criteria must be ticked only when a spec claims to be done: a spec is checked once its status is `implemented`.
// Draft, planned, approved, building and superseded specs (and specs with no status) are skipped.
export const awaitsApproval = (p, text) => !/^implemented\b/i.test(text.match(/^status:\s*(.*)$/mi)?.[1] ?? '');
export const specReason = (p, n) => `Spec ${p} has ${n} unchecked acceptance criteria. Check each one and mark it \`- [x] … — <evidence>\`, or move it to Out of scope with a reason.`;

// Check suppressions: an Edit/MultiEdit that adds one (or a Write whose content carries one)
// is a weakened bar unless it carries the charter's `shortcut:` comment.
// shortcut: Write over an existing file cannot be diffed, so pre-existing suppressions also trigger.
export const SUPPRESS = /@ts-ignore|@ts-expect-error|eslint-disable|#\s*noqa|#\s*type:\s*ignore|@pytest\.mark\.(skip|xfail)|\b(it|test|describe)\.skip\(|\bxit\(|\bt\.Skip\(|#\[allow\(/;
export function addsSuppression(input) {
  if (typeof input?.content === 'string' && input.old_string === undefined && !Array.isArray(input?.edits)) {
    return input.content.split('\n').some((l) => SUPPRESS.test(l) && !/shortcut:/.test(l));
  }
  const pairs = Array.isArray(input?.edits) ? input.edits : [input ?? {}];
  return pairs.some((e) => {
    const added = String(e.new_string ?? '');
    return SUPPRESS.test(added) && !SUPPRESS.test(String(e.old_string ?? '')) && !/shortcut:/.test(added);
  });
}
export const suppressReason = (files) => `This turn added a check suppression (${files.join(', ')}). Fix the cause, or add a \`shortcut: <limit>, <when to upgrade>\` comment and log it under Decisions.`;
