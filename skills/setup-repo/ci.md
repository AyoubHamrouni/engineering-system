# CI for a product repo

## Deterministic CI
Use the repo's existing tools; add one only when it is missing, as an act-then-report change:
- tests, lint, typecheck on every push and pull request;
- secret scan (for example gitleaks) and dependency audit (`npm audit`, `pip-audit` or the ecosystem's equivalent);
- static analysis where the repo already has a tool;
- a failure, not a skip, when a security suite cannot run.
Never weaken a gate to get green (`verify-work`).

## Read-only agent jobs
Copy from the installed system's templates folder, `"$(dirname "$(readlink -f ~/.engineering-system/bin/workspace)")/../templates/ci"`: agent-review.yml (comments on pull requests) and agent-triage.yml (comments a diagnosis when CI fails). Both only post comments, show as skipped until their repository variable (`AGENT_REVIEW`, `AGENT_TRIAGE`) is `on`, fail when it is on without `ANTHROPIC_API_KEY`, and carry the doc URL and date their flags were checked against. Re-check the flags against the current docs before copying; do not trust the date.

## Owner actions (list them in the PR, do not do them)
1. Add the `ANTHROPIC_API_KEY` repo secret, then set the repository variables `AGENT_REVIEW` and `AGENT_TRIAGE` to `on`.
2. Enable branch protection on the default branch, requiring one code-owner review and the CI checks.
3. Add a CODEOWNERS file.

Done when the workflow files parse, CI is green on the PR, and the three owner actions are in the PR body.
