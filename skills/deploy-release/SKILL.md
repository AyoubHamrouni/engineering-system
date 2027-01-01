---
name: deploy-release
description: Deploy, promote, roll back or watch a release. Use when a merged change must reach an environment, or a rollout needs signals and a rollback path. Not for commits and PRs (`ship-release`) or a live problem (`triage-incident`).
---
# Deploy and watch a release

Prevents:
- deploying without a rollback path;
- a risky change that goes everywhere at once;
- nobody watching after launch;
- an agent that holds production credentials.

## When
- A merged change must reach an environment.
- A release needs a rollout plan, a rollback, or a watch window.
- New code needs logs, metrics or traces (`observability.md` in this folder).

## Not when
- Commits, branches, PRs and CI: `ship-release`.
- A live error or alert with an unknown cause: `triage-incident`.

## Process
1. **Read the operate commands** in the repo's AGENTS.md: deploy, promote, roll back, list deploys, read runtime errors and logs. If they are missing, do not guess provider commands: find them in the repo's deploy config and CI, or report the gap and ask the owner to type `setup-repo`.
2. **Pick the environment tier** by what the target is:
   - dev or preview: act freely;
   - staging: act, then report;
   - production: ask-first, per the rules page. The agent holds no production credentials; prepare everything and end with the decision brief.
3. **Write the rollback** before the deploy: the exact command or promotion that restores the last good release, and what it does to data. A rollback you have not found a way to run is not a plan; for a schema or data change use the expand, migrate, contract order (`migrate-and-refactor`).
4. **Stage the rollout** where the platform supports it (preview, then a canary or rolling release, then all). Put a risky change behind the repo's existing feature flag, if it has one.
5. **Name the signals** to watch (error rate, latency, failed jobs, the one user flow the change touches), a watch window, and the threshold that triggers rollback. Instrument new code with `observability.md`.
6. **Deploy to the tiers you may act on.** Run the repo's health check and read the signals. Record what you saw in the PR as a deploy note: environment, deploy id, signals, window, result.
7. **Watch the window.** Read runtime errors and logs through the repo's commands. A signal over its threshold: roll back first where the tier allows, then `triage-incident`.

## Rules
- Production deploys, promotions and rollbacks are ask-first. A staging or preview rollback is act-then-report.
- Never read or paste secrets while deploying. A missing credential goes to the owner as a decision brief.
- No new deploy mechanism, script or pipeline unless the owner asked.

## Done when
- A rollback, signals and a watch window exist before any ask-first deploy is requested.
- The deploy note names the environment, the deploy id and what the signals showed.

## Next
`triage-incident` if a signal broke; otherwise report to the owner.
