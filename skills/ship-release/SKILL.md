---
name: ship-release
description: Commit, branch, open PRs and handle CI. Use when work is ready to leave the working tree, or when CI changes. Not for deploys, rollouts or post-launch watching (`deploy-release`).
---
# Ship a change

Prevents:
- commits that mix unrelated changes;
- PRs without evidence;
- weakened CI gates;
- a PR with no rollback note.

## When
- Committing, branching or opening a PR.
- Touching CI configuration.

## Process
1. **Work location.** One branch per task. Risky, long or parallel work gets its own git worktree (`git worktree add ../<repo>-<slug> -b <branch>`); run the tests there first so you know the baseline is green. Check existing locations with `node ~/.engineering-system/bin/workspace status`. Remove the worktree after the branch lands; `workspace sweep` is a dry run that removes only clean merged worktrees and merged branches (stashes are never dropped).
2. **Commits** are atomic: one logical change each, and a refactor never shares a commit with a behavior change. The message says what changed, why and how it was verified. Commit at green points (`build-in-slices`). Stage named paths: `git add -A` sweeps in files that tests or tools rewrite.
3. **PR body:** what changed, why, verification evidence (`verify-work`), risks, and the rollback (for a deploy, the plan from `deploy-release`).
4. **CI is the source of truth.** A local VERIFIED is a claim. The PR is ready only when CI is green. Read the skip count too: a green run can hide tests that never ran. If CI fails, fix the cause; never weaken the gate. When CI is unavailable (billing, outage), run the repo's local equivalent (its one-command wrapper, or the same commands its CI files run) and report CI as `INCONCLUSIVE` with the local evidence.
5. **Security gates in CI** for every repo: secret scanning, dependency audit, static analysis (SAST), and an SBOM for released artifacts. Use the repo's existing tools. When one is missing, propose it as an act-then-report change.

## Rules
- CI changes are act-then-report. Weakening a gate follows "Never weaken a check" in `verify-work`; weakening a security control is ask-first.
- Merge your own pull request when the rules page's conditions hold, pinned to the checked commit (`gh pr merge --match-head-commit <sha>`). Any other merge is ask-first. Deploys go through `deploy-release`.
- **Finishing a branch:** when the work is done and verified, pick one and say why: open a PR and merge it under the rule above, merge locally (ask-first on the default branch), keep the branch for later, or discard it (ask-first; name what is lost). Do not leave finished work on an unnamed branch.

## Done when
- Every commit is one logical change with a message that says what, why and how verified.
- The PR body has evidence and a rollback, and CI is green.
- `workspace status` shows no safe-to-remove worktree or merged branch left by this task; anything kept (dirty, unmerged, stash, `.agent-work`) is named and left for the owner.

## Next
`deploy-release` when the change must reach an environment; otherwise `write-spec` for the next task.
