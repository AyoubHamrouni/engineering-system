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
const RUNNERS = new Set(['npm', 'npx', 'pnpm', 'yarn', 'bun', 'bunx', 'node', 'deno', 'python', 'python3', 'pytest', 'uv', 'uvx', 'poetry', 'pdm', 'hatch', 'pipenv', 'conda', 'tox', 'nox', 'mypy', 'pyright', 'ruff', 'go', 'golangci-lint', 'cargo', 'make', 'just', 'task', 'cmake', 'ctest', 'bazel', 'tsc', 'eslint', 'vitest', 'jest', 'mocha', 'turbo', 'nx', 'ng', 'bash', 'sh', 'zsh', 'mvn', 'mvnw', 'gradle', 'gradlew', 'sbt', 'dotnet', 'bundle', 'rake', 'rails', 'rspec', 'php', 'composer', 'phpunit', 'mix', 'swift', 'xcodebuild', 'dart', 'flutter', 'zig', 'playwright', 'cypress', 'docker', 'podman']);
// A repo script counts by its name (`bin/test`), or, with an extension, also by its folder (`./test/run.sh`).
const named = (s) => VERIFY.test(s.replace(/[._]/g, ' '));
const isScript = (w) => (w.includes('/') && named(path.basename(w))) || (/\.(sh|py|mjs|js)$/.test(w) && named(path.isAbsolute(w) ? w.split('/').slice(-2).join('/') : w));
// Adding or listing a test tool, a dry run and container housekeeping check nothing. A setup word counts only before
// the first word that names a check: `npm install jest` is setup, `mvn install` runs the tests.
const SETUP = new Set(['install', 'i', 'add', 'ci', 'remove', 'uninstall', 'update', 'upgrade', 'ls', 'list', 'view', 'show', 'info', 'why', 'outdated', 'search']);
const NOT_A_CHECK = /\s--(?:version|help|list|listTests|collect-only|dry-run)(?=\s|$)|^make\b.*\s-n\b|\b(?:playwright|cypress) install\b/;
const CONTAINER = /^(?:docker|podman)\s(?!(?:.*\s)?(?:run|exec|build|up)(?:\s|$))/;
function isCheck(raw) {
  const words = [path.basename(raw[0]), ...raw.slice(1)], seg = words.join(' ');
  if (NOT_A_CHECK.test(seg) || CONTAINER.test(seg)) return false;
  if (isScript(raw[0])) return true;
  const first = words.findIndex((w) => VERIFY.test(w)), before = words.slice(0, first < 0 ? undefined : first);
  return RUNNERS.has(words[0]) && VERIFY.test(seg) && (before.includes('run') || before.includes('exec') || !before.some((w) => SETUP.has(w)));
}
const PREFIX = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{', 'exec', 'env', 'command', 'nohup', 'time', 'timeout', 'sudo', 'nice']);

function withoutPrefix(words) {
  let i = 0, negated = false;
  while (i < words.length) {
    const w = path.basename(words[i]);
    if (/^[A-Za-z_]\w*=/.test(words[i])) { i++; continue; }
    if (!PREFIX.has(w)) break;
    negated ||= w === '!';
    i++;
    while (words[i]?.startsWith('-')) i += /^-[ksun]$/.test(words[i]) ? 2 : 1;
    if (w === 'timeout') i++; // the duration
  }
  return { words: words.slice(i), negated };
}

const MAYBE = new RegExp(VERIFY.source.replaceAll('\\b', '')); // cheap: most commands stop here, unparsed

// null when the command runs no check whose outcome comes back. Otherwise { hidden }: true when the shell can report
// success although a check failed: something other than `&&` follows it, `!` inverts it, or it runs inside $(...).
export function verification(command) {
  if (!MAYBE.test(command)) return null;
  const { segs, subs } = shellParts(command);
  let found = null;
  const add = (hidden) => { found = { hidden: hidden || !!found?.hidden }; };
  segs.forEach((s, i) => {
    // Left running in the shell with no `wait` after it: its outcome never comes back.
    if (s.bg && !segs.slice(i + 1).some((n) => n.words[0] === 'wait')) return;
    const { words, negated } = withoutPrefix(s.words);
    if (!words.length) return;
    const hidden = negated || segs.slice(i + 1).some((n) => n.sep !== '&&');
    const c = words.findIndex((w) => /^-[a-z]*c$/.test(w));
    if (['bash', 'sh', 'zsh'].includes(path.basename(words[0])) && c > 0) {
      const inner = verification(words[c + 1]);
      if (inner) add(hidden || inner.hidden);
    } else if (isCheck(words)) add(hidden);
  });
  for (const sub of subs) if (verification(sub)) add(true);
  return found;
}
export const isVerification = (command) => verification(command) !== null;

// Failure reports of common runners, read only when the exit code cannot be trusted.
// shortcut: a runner that prints none of these still passes, add its format when one is seen; CI is the real gate.
const FAILED = [
  /^\W*fail(?:ed|ures?)?\b\W*[1-9]/i, // "fail 3", "# fail 3", "Failures: 2"
  /\b[1-9]\d* (?!expected )(?:\w+ )?(?:failed|failures?|failing|errors?)\b/i, // "2 failed", "3 tests failed", "2 error(s)"
  /(?<!expected )\b(?:failures|errors)=[1-9]/i, // unittest
  /^\s*(?:not ok\b|--- FAIL\b|FAIL(?:ED)?\b|BUILD FAIL|npm ERR!|npm error\b)/,
  /\btest result: FAILED\b/,
  /\berror(?: TS\d+|\[E\d+\]): |:\d+: (?:fatal )?error: |^make(?:\[\d+\])?: \*\*\* /,
  /^\s*exit(?: code| status)?\W+[1-9]/i, // `echo "exit $?"`
];
// Passing tests log these too, so they count only when no summary says zero failures.
const ERROR_LINE = /\berror: /;
const NONE_FAILED = /^\W*fail(?:ed|ures?)?\b\W*0\b|\b0 (?:failed|failures)\b/i;
const PASS_LINE = /^\s*(?:[✓✔√]|ok\b)|\bPASS(?:ED)?\s*$/;
export function reportsFailure(output, command = '') {
  const lines = String(output ?? '').replace(/\u001b\[[0-9;]*m/g, '').split('\n').filter((l) => !PASS_LINE.test(l));
  if (/\becho\s+"?\$\?/.test(command) && lines.some((l) => /^\s*[1-9]\d{0,2}\s*$/.test(l))) return true; // `echo $?`
  return lines.some((l) => FAILED.some((re) => re.test(l))) || (lines.some((l) => ERROR_LINE.test(l)) && !lines.some((l) => NONE_FAILED.test(l)));
}


// Spec acceptance criteria: a spec written or edited this session must not end with unchecked criteria.
export const SPEC_PATH = /(^|\/)(\.agent-work\/[^/]+\/spec\.md|docs\/specs\/[^/]+\.md|docs\/specs\/[^/]+\/spec\.md|docs\/changes\/[^/]+\/spec\.md)$/;
export const isSpecFile = (p) => typeof p === 'string' && SPEC_PATH.test(p);
export function criteria(text) {
  const section = text.match(/^##\s+Acceptance criteria\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/mi)?.[1] ?? '';
  return { open: (section.match(/^\s*[-*]\s+\[ \]/gm) || []).length, ticked: (section.match(/^\s*[-*]\s+\[x\]/gmi) || []).length };
}
export const uncheckedCriteria = (text) => criteria(text).open;
// Criteria must be ticked only when a spec claims to be done: a spec is checked once its status is `implemented`.
// Draft, planned, approved, building and superseded specs (and specs with no status) are skipped.
export const specStatus = (text) => (text.match(/^status:\s*([a-z]+)/mi)?.[1] ?? '').toLowerCase();
export const awaitsApproval = (p, text) => specStatus(text) !== 'implemented';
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
