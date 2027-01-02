# The Playbook

The master design of this engineering system: the stages, the plays in each stage, and for each play its artifact, gate, skill, deterministic control and measure.

## 1. What this is
This page is the design. The skills, the rules page (`core/AGENTS.md`), hooks, CI and the repo kit are how agents carry it out. Agents load the skills and the rules page, never this file. A skill, rule or hook exists because a play needs it (`SCOPE.md`).

Where it is heading: an AI-native SDLC (software development lifecycle) that guides and checks work, and does not run it. It gets no scheduler, queue, state store or workflow engine (`docs/decisions/003-guidance-not-engine.md`). Isolated runs belong to a separate execution project, which reads the same project files. Claude Code is the first-class runtime. Other agents get the rules and skills, best effort (`adapters/CAPABILITIES.md`).

Background: `docs/analysis/2026-11-26-anthropic-sdlc-playbook.md` compares this system with Anthropic's "AI-Native SDLC Playbook". Ideas are adopted only where they hold up (`GAPS.md`), and the rest is logged in `SCOPE.md`.

## 2. Principles
Each principle comes with the reason it is here.

1. **Writing code is cheap, so the work moves to the edges of it.** The slow parts are now deciding what to build, proving it works, and approving it, so that is where the process spends its effort.
2. **Process scales with risk.** A typo gets a fix and one check. A schema change gets a spec, a decision record and an independent review. The same ceremony for every change wastes the speed that agents give.
3. **Every stage leaves an artifact the next stage can read.** Intent, spec, the diff with its tests, the review and the evidence get committed. Together they are the audit trail, and they let a fresh agent with no memory of the conversation pick up the work.
4. **"Done" means verified, with evidence.** Every claim carries VERIFIED, NOT VERIFIED or INCONCLUSIVE, together with the command or observation behind it. Agents report confidently whether or not the work is correct, so the system trusts output, not prose.
5. **Advice is not enforcement.** Skills and rules make good behavior likely. Hooks, permissions, tests and branch protection make bad behavior hard. A rule that must always hold needs a deterministic check behind it.
6. **The strongest boundary is capability.** Command filters can be worked around. An agent that holds no production credentials cannot deploy to production. Guards are a convenience on top of that boundary, not a replacement for it.
7. **Humans own judgment, and agents own execution.** The owner sets goals and makes the decisions that are hard to reverse. Agents do everything local and reversible without asking, and the authority list says exactly where they must stop.
8. **Separation of duties survives automation.** The agent that writes a change does not approve it. Review uses a reviewer with fresh context (and another vendor's model when one is available), and approval stays with a human.
9. **Nothing joins the system without a reason and a check.** A skill exists because a play needs it. Evals then check that its wording works and that it causes no regression. Most additions to agent instructions do nothing, and this system's own evals show it (`VALIDATION.md`).
10. **Fix the environment before adding instructions.** When a mistake repeats, the first choice is a change in structure, then a lint, then a test, and only last a sentence of prose.

## 3. Roles
| Role | Does | Where it is named |
|---|---|---|
| Owner | Sets goals; decides what is hard to reverse | the rules page |
| Intent author | States the need in their own words | `intent.md` |
| Spec approver | Approves a spec that needs a yes (a one-way door or another ask-first decision) | `approved_by` in the spec's front matter |
| Code owner | Merges what the rules page does not let an agent merge | CODEOWNERS and branch protection |
| Release approver | Approves production deploys | the PR, and the deploy note |

When working solo, the owner holds every role. Roles are named in artifacts, so adding a teammate needs no redesign.

## 4. The plays
Seven stages: Plan, Design, Build, Verify, Review, Ship, Maintain closes the loop (what is learned in production becomes the next intent). Setup and Improve sit beside the loop. One table lists the plays. Each play then has a short section with its trigger, deterministic backing and measure.

| # | Play | Stage | Skill(s) | Artifact | Gate |
|---|---|---|---|---|---|
| 1 | Capture intent | Plan | `clarify-intent` | `docs/changes/<id>/intent.md` | Accepted when the intent author is not the builder |
| 2 | Chart large work | Plan | `chart-the-way` | map and tickets (scratch); decisions go into specs and records | none |
| 3 | Define done | Design | `write-spec` | `docs/changes/<id>/spec.md` and `plan.md` | A yes only for a decision on the ask-first list |
| 4 | Choose the shape | Design | `design-architecture`, `challenge-direction`, `review-design` | `docs/decisions/NNN-*.md` for one-way doors | Independent review of one-way doors and Deep specs |
| 5 | Build in slices | Build | `build-in-slices`, `build-ui`, `build-ai-feature`, `build-security-tooling`, `migrate-and-refactor`, `secure-change` | commits at green points | `guard-command`, `guard-mcp`, `guard-edit` |
| 6 | Run work in parallel | Build | `coordinate-agents` | worktrees, branches | one writer per file set |
| 7 | Prove it | Verify | `verify-work`, `debug-root-cause` | ticked criteria with evidence | `completion-check` |
| 8 | Review | Review | `review-change`, `reviewer` agent, `REVIEW.md`, agent-review job | findings | Must-fix resolved |
| 9 | Ship the change | Ship | `ship-release` | PR with evidence and rollback | Required checks (branch protection); the agent merges its own PR when the rules page's conditions hold |
| 10 | Deploy and watch | Ship | `deploy-release` | deploy note in the PR, watch window | Production deploy is ask-first; the agent holds no production credentials |
| 11 | Triage a signal | Maintain | `triage-incident`, agent-triage job | `docs/incidents/<id>.md`, then a fix PR or a new intent, plus a regression test or eval | Production rollback is ask-first |
| 12 | Set up a repo | Setup | `setup-repo` | AGENTS.md, verify skill, `REVIEW.md`, project hooks, CI, policy skills | none |
| 13 | Improve the system | Improve | `improve-the-system`, `audit-repo`, evals | a check or a skill edit, with eval evidence | `SCOPE.md` |

### Running the plays
`deliver-change` picks a path by kind of work, runs plays 3 to 10 by tier, and takes a request, an intent path or a spec path. It is model-invocable as the whole-task fallback when no specific play matches; Light tasks take its fast path instead of the plays. `checkpoint-and-resume` handles each boundary between plays: continue, subagent, clear, or hand off. Headless (no human in the session), a run that meets a gate writes the decision brief into the PR body or the report and ends there.

### Play 1. Capture intent
- **Trigger:** a need that someone other than the builder states.
- **Backing:** the completion hook reads the intent's sibling spec; the template fixes the sections.
- **Measure:** time from intent to a spec ready to build (speed), paired with spec rewrites after building starts (quality).

### Play 2. Chart large work
- **Trigger:** work too big for one session, with several decisions still open.
- **Backing:** none; the map is scratch in `.agent-work/`.
- **Measure:** decisions resolved per session (speed), paired with decisions reopened later (quality).

### Play 3. Define done
- **Trigger:** any Standard or Deep change that ends in a PR.
- **Backing:** `completion-check` blocks the stop while a criterion in the spec is unticked.
- **Measure:** time from intent to a spec ready to build (speed), paired with criteria changed during the build (quality).

### Play 4. Choose the shape
- **Trigger:** a change that crosses modules, adds an API, a schema or a persisted format.
- **Backing:** decision records are committed files; a one-way door gets an independent review, and a Deep spec gets `review-design` — fresh-context personas auditing the spec and plan before building.
- **Measure:** decisions recorded (speed), paired with decisions reversed within a quarter (quality).

### Play 5. Build in slices
- **Trigger:** the build step of any change.
- **Backing:** `guard-command` (risky commands), `guard-mcp` (deploys, purchases, messages and secrets through MCP) and `guard-edit` (protected paths, secrets in content), plus the repo's own tests and lint.
- **Measure:** first-pass CI rate (speed), paired with rework after review (quality).

### Play 6. Run work in parallel
- **Trigger:** independent slices on separate file sets.
- **Backing:** git worktrees and branches; one writer per file set.
- **Measure:** wall-clock time per change (speed), paired with merge conflicts (quality).

### Play 7. Prove it
- **Trigger:** before any "done" claim, and any failing check.
- **Backing:** `completion-check` (a check that passed after the last edit, ticked spec criteria, no new check suppressions).
- **Measure:** time from last edit to verified (speed), paired with defects found after merge (quality).

### Play 8. Review
- **Trigger:** Deep, security-sensitive or one-way-door work, and every PR through the agent-review job.
- **Backing:** `REVIEW.md` in the repo; the CI agent-review job posts comments only and never merges.
- **Measure:** time to first review (speed), paired with defects that escaped review (quality).

### Play 9. Ship the change
- **Trigger:** work ready to leave the working tree.
- **Backing:** CI and branch protection; an agent merges only its own PR, under the rules page's conditions.
- **Measure:** PR cycle time (speed), paired with reverts (quality).

### Play 10. Deploy and watch
- **Trigger:** a merged change that must reach an environment.
- **Backing:** environment tiers (dev free, staging act-then-report, production ask-first); no production credentials for the agent.
- **Measure:** merge-to-production time (speed), paired with rollbacks within the watch window (quality).

### Play 11. Triage a signal
- **Trigger:** production errors, alerts, an error spike after a deploy, a user bug report without a repro, a failing-CI trend.
- **Backing:** the CI agent-triage job posts a read-only diagnosis; production rollback is ask-first.
- **Measure:** time from signal to diagnosis (speed), paired with incidents that recur (quality).

### Play 12. Set up a repo
- **Trigger:** a repo with no verification commands, review policy or CI that agents can rely on.
- **Backing:** the kit it writes: `REVIEW.md`, `.agent-protected-paths`, CI workflows, policy skills.
- **Measure:** time to a green first agent change (speed), paired with checks the kit added that never fire (quality).

### Play 13. Improve the system
- **Trigger:** a failure observed in a real session or an eval trial, or a new play that needs a skill.
- **Backing:** lint, the test suite, the eval harness, and `SCOPE.md`.
- **Measure:** routing accuracy and trial results against the last round (speed of change), paired with regressions on touched scenarios (quality).

Not every measure is collected. `scripts/usage-report.mjs --repo <owner/name>` collects the ones named in section 8.

## 5. Tiers: how much of the loop a change gets
Risk sets the checks and the review. Uncertainty sets how much to investigate and how full the spec is. Coordination sets slices, worktrees and checkpoints. The tier is the higher of risk and uncertainty; size alone does not raise it. No tier needs approval by itself: the ask-first list decides, and every Deep spec states its answer on a `Needs a yes:` line.

| Tier | Typical change | Plays | Artifacts | Review |
|---|---|---|---|---|
| Light | Clear and easy to undo: a typo, a config tweak, a long mechanical rename | 5, 7 | none; a 1 to 3 line report | the narrowest check |
| Standard | Behavior changes but can be undone, or something needs looking into | 3, 5, 7, 9 | lite spec (20 lines or fewer) and a short plan | self-review against the spec |
| Deep | A mistake could lose or expose data, weaken security, break dependents or be hard to undo; or the goal is unclear | 1 (when the author is not the builder), 3, 4, 5, 7, 8, 9, and 10 when deploying | spec, decision records for one-way doors, checkpoints | independent `reviewer`, plus another vendor's model when available |

## 6. Artifacts
The chain: intent, spec and plan, commits, PR, deploy note, incident record, and a new intent. The chain of commits is the audit trail.

| Artifact | Path |
|---|---|
| Intent | `docs/changes/<YYYY-MM-DD>-<slug>/intent.md` |
| Spec and plan | `docs/changes/<YYYY-MM-DD>-<slug>/spec.md` and `plan.md` |
| Decision record | `docs/decisions/NNN-<slug>.md` |
| Incident record | `docs/incidents/<YYYY-MM-DD>-<slug>.md` |
| Scratch (logs, handoffs, maps, evidence captures) | `.agent-work/<task-slug>/`, git-excluded |

Front matter, formats and the reasoning are in `docs/decisions/001-artifact-home.md` and `docs/decisions/002-incident-records.md`. The `write-spec` template owns the front matter. Paths with `<...>` are created in product repos.

## 7. Controls
**Authority** (full list in `core/AGENTS.md`): act on anything local and reversible; act, then report for feature branches, PRs, dependencies, CI config, and merging its own PR when the required checks and review are clean and a revert undoes it; ask first for other merges, deploying, destructive operations on non-local data, secrets and permissions, spending, messaging people, product choices, decisions a project reserves for its owner, and one-way doors. Work that can be undone does not wait, whatever its tier. When an ask-first step blocks the work, the agent finishes everything before it and ends with a decision brief. One yes covers a job to its end.

**Controls, from advisory to capability:**

| Layer | Kind | Here |
|---|---|---|
| Rules page and skills | advisory | `core/AGENTS.md`, `skills/` |
| Hint hook | advisory, makes the right skill load | `skill-hint` (OpenCode V2 plugin only, via `adapters/opencode/plugins/skill-hint.ts`; retired on Claude Code in 1.3.0, where agents followed about 4% of its hints) |
| Command guard | deterministic, string-level | `guard-command`: only what cannot be undone and no other gate catches, whatever mode the agent runs in (Claude Code; Codex variant unverified) |
| Branch protection | deterministic, on the remote | the merge gate for every agent and harness: required checks, no force push, admins included |
| MCP guard | deterministic, listed tools only | `guard-mcp` (Claude Code) |
| Edit guard | deterministic | `guard-edit`: asks before edits to `.agent-protected-paths` of the repo that holds the file, denies content with high-confidence secrets |
| Completion check | deterministic | `completion-check`: a check that passed after the last edit, ticked spec criteria, no new check suppressions |
| Tests, lint, quality floors | deterministic | per repo, via `setup-repo` |
| CI in this repo | deterministic | `.github/workflows/ci.yml`: lint, adapters check, full tests |
| Read-only agent jobs | advisory output, read-only power | `templates/ci/agent-review.yml`, `templates/ci/agent-triage.yml`; they only post comments |
| Branch protection, CODEOWNERS, no production credentials | capability | per repo; owner actions, listed in the PR that introduced them |

## 8. Measures
Each play has a speed measure paired with a quality counter-metric (section 4). Faster review on its own may only mean rubber-stamping. For the system itself, `evals/run.mjs` runs real agents on fixture repos with and without the system, graded by hidden tests plus a blind judge (`VALIDATION.md`). Samples are small (n=1 to 3), so the numbers show direction, not proof. Fixtures saturate: a bare model passes most single-session scenarios. `scripts/usage-report.mjs` shows which skills are actually used. An idle skill is a candidate for removal, not proof that it has no value. With `--repo <owner/name>` it also counts, from real work: owner prompts per merged pull request, guard prompts by kind, first CI run green, reverts, and pull requests followed by a fix within 14 days.

## 9. The loop and automation
Runs headless today: the CI `agent-review` and `agent-triage` jobs. Both are read-only and only post comments, and both show as skipped until a repository variable turns them on. Everything else starts with a person in a session.

Automation grows one level at a time, and only on evidence:

| Level | What runs | Needed to move up |
|---|---|---|
| 0 | Interactive sessions, as today | |
| 1 | Read-only review and CI diagnosis | Useful findings on 10 real pull requests |
| 2 | One bounded task in a sandbox, by the execution project | That project's own acceptance criteria |
| 3 | The execution project opens the pull request | A separate owner decision |

One-way doors, production, money, secrets and outside messages always stay with a person.

## 10. Not adopted, and why
Nine proposals from Anthropic's playbook are deliberately not adopted yet (a verifier subagent, plan-sync hooks, a test-file lock, an intent for every change, a string-matching deploy gate, managed settings, a chat on-call agent, metric bands, stage-to-stage triggers). A separate `plan.md` beside the spec was adopted on 2026-12-12 (`SCOPE.md`). Each has a row in the `SCOPE.md` ledger with the reason and when to revisit.

## 11. How the system changes itself
1. A failure is observed in a real session or an eval trial, or a play lacks a skill.
2. `improve-the-system` picks the strongest fix: structure, then lint, then test, then a repo instruction, then a system instruction.
3. An edit follows `skills/improve-the-system/authoring.md` and the admission rule in `SCOPE.md`.
4. Rejected proposals are logged in `SCOPE.md` with their evidence.

The playbook itself changes only by owner decision.

## Glossary
- **Artifact:** a committed file a later stage reads (intent, spec, evidence, review, incident).
- **Gate:** a point where work stops until a named approval exists, in chat or as a merge.
- **Headless:** an agent run started by a trigger (CI, schedule, webhook) with no person in the session.
- **Owner:** the person who sets goals and holds the gates.
- **Play:** one repeatable piece of the loop, with an artifact, a gate, a skill, a control and a measure.
- **Tier:** Light, Standard or Deep: how much of the loop a change gets.
