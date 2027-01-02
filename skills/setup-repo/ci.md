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
2. Enable branch protection on the default branch, admins included, requiring the CI checks, with force pushes and deletion refused. This is the merge gate for every agent. Add a required code-owner review when a second person works in the repo; for an owner working alone it stops every merge.
3. Add a CODEOWNERS file.

Done when the workflow files parse, CI is green on the PR, and the three owner actions are in the PR body.
