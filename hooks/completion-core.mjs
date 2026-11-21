// Shared definitions for the completion check (Claude Code / Codex transcript hook and the Pi extension).
export const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
export const NON_CODE = /(\.(md|txt|rst)$)|(^|\/)(docs|\.agent-work)\//;
export const VERIFY = /\b(test|tests|pytest|unittest|tox|nox|jest|vitest|mocha|go test|cargo test|cargo check|tsc|mypy|pyright|ruff|eslint|lint|typecheck|build|make|gradle|mvn|dotnet test|rspec|phpunit|playwright|cypress|verify)\b|verify-[\w-]+\//;
export const REASON = 'Files changed since the last test/build/lint run. Run the relevant checks and report a verdict, or state in one line why verification does not apply.';

export const isCodeFile = (p) => typeof p === 'string' && p !== '' && !NON_CODE.test(p);


// Spec acceptance criteria: a spec written or edited this session must not end with unchecked criteria.
export const SPEC_PATH = /(^|\/)(\.agent-work\/[^/]+\/spec\.md|docs\/specs\/[^/]+\.md)$/;
export const isSpecFile = (p) => typeof p === 'string' && SPEC_PATH.test(p);
export function uncheckedCriteria(text) {
  const m = text.match(/^##\s+Acceptance criteria\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/mi);
  return m ? (m[1].match(/^\s*[-*]\s+\[ \]/gm) || []).length : 0;
}
export const specReason = (p, n) => `Spec ${p} has ${n} unchecked acceptance criteria. Check each one and mark it \`- [x] … — <evidence>\`, or move it to Out of scope with a reason.`;
