// Shared definitions for the completion check (Claude Code / Codex transcript hook and the Pi extension).
export const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
export const NON_CODE = /(\.(md|txt|rst)$)|(^|\/)(docs|\.agent-work)\//;
export const VERIFY = /\b(test|tests|pytest|unittest|tox|nox|jest|vitest|mocha|go test|cargo test|cargo check|tsc|mypy|pyright|ruff|eslint|lint|typecheck|build|make|gradle|mvn|dotnet test|rspec|phpunit|playwright|cypress|verify)\b|verify-[\w-]+\//;
export const REASON = 'Files changed since the last test/build/lint run. Run the relevant checks and report a verdict, or state in one line why verification does not apply.';

export const isCodeFile = (p) => typeof p === 'string' && p !== '' && !NON_CODE.test(p);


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
