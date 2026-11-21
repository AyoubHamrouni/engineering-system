---
name: ship-release
description: Commit, branch, open PRs, handle CI, release and watch a change after launch. Use when work is ready to leave the working tree, when CI changes, or when planning a deploy.
---
# Ship a release

Prevents:
- commits that mix unrelated changes;
- PRs without evidence;
- weakened CI gates;
- deploying without a rollback path;
- nobody watching after launch.

## When
- Committing, branching or opening a PR.
- Touching CI configuration.
- Planning a release or deploy.

## Process
1. **Work location.** One branch per task. Risky, long or parallel work gets its own git worktree (`git worktree add ../<repo>-<slug> -b <branch>`); run the tests there first so you know the baseline is green. Remove the worktree after the branch lands.
2. **Commits** are atomic: one logical change each, and a refactor never shares a commit with a behavior change. The message says what changed, why and how it was verified. Commit at green points (`build-in-slices`).
3. **PR body:** what changed, why, verification evidence (`verify-work`), risks, and the rollback.
4. **CI is the source of truth.** A local VERIFIED is a claim. The PR is ready only when CI is green. If CI fails, fix the cause; never weaken the gate.
5. **Security gates in CI** for every repo: secret scanning, dependency audit, static analysis (SAST), and an SBOM for released artifacts. Use the repo's existing tools. When one is missing, propose it as an act-then-report change.
6. **Release plan.** Write the rollback plan before the deploy. Put risky changes behind the repo's existing feature flag, if it has one. Ship staged where the platform supports it. Name the signals to watch after launch, and watch them. Instrument new code with `observability.md` in this folder.

## Rules
- CI changes are act-then-report. Weakening a gate follows "Never weaken a check" in `verify-work`; weakening a security control is ask-first.
- Merging to the default branch and deploying are ask-first, per the rules page.
- **Finishing a branch:** when the work is done and verified, pick one and say why: open a PR (act-then-report), merge locally (ask-first on the default branch), keep the branch for later, or discard it (ask-first; name what is lost). Do not leave finished work on an unnamed branch.
## Done when
- Every commit is one logical change with a message that says what, why and how verified.
- The PR body has evidence and a rollback, and CI is green.
- A rollback plan and post-launch signals exist before any ask-first deploy is requested.

## Next
Watch the named signals after the deploy; then `write-spec` for the next task.
