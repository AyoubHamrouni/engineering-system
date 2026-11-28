# The Playbook

How this system runs software delivery with AI agents, and why. This page is written for people. Agents load `core/AGENTS.md` and the skills instead, and nothing on this page is in their context.

Where it is heading: a reference for an AI-native SDLC (software development lifecycle) that can grow, step by step, into a software factory. In a factory, stages run as automated jobs, and humans hold the gates.

Background reading: `docs/analysis/2026-11-26-anthropic-sdlc-playbook.md` compares this system with Anthropic's "AI-Native SDLC Playbook". Ideas from it are adopted below only where they hold up.

## 1. Principles
Each principle comes with the reason it is here.

1. **Writing code is cheap, so the work moves to the edges of it.** The slow parts are now deciding what to build, proving it works, and approving it, so that is where the process spends its effort.
2. **Process scales with risk.** A typo gets a fix and one check. A schema change gets a spec, a decision record and an independent review. The same ceremony for every change wastes the speed that agents give.
3. **Every stage leaves an artifact the next stage can read.** Intent, spec, the diff with its tests, the review and the evidence get committed. Together they are the audit trail, and they let a fresh agent with no memory of the conversation pick up the work.
4. **"Done" means verified, with evidence.** Every claim carries VERIFIED, NOT VERIFIED or INCONCLUSIVE, together with the command or observation behind it. Agents report confidently whether or not the work is correct, so the system trusts output, not prose.
5. **Advice is not enforcement.** Skills and rules make good behavior likely. Hooks, permissions, tests and branch protection make bad behavior hard. A rule that must always hold needs a deterministic check behind it.
6. **The strongest boundary is capability.** Command filters can be worked around. An agent that holds no production credentials cannot deploy to production. Guards are a convenience on top of that boundary, not a replacement for it.
7. **Humans own judgment, and agents own execution.** The owner sets goals and makes the decisions that are hard to reverse. Agents do everything local and reversible without asking, and the authority list says exactly where they must stop.
8. **Separation of duties survives automation.** The agent that writes a change does not approve it. Review uses a reviewer with fresh context (and another vendor's model when one is available), and approval stays with a human.
9. **Nothing joins the system without evidence.** A new rule or skill needs an observed failure and a measured gain over a bare agent (`SCOPE.md`). Most additions to agent instructions do nothing, and this system's own evals show it (`VALIDATION.md`).
10. **Fix the environment before adding instructions.** When a mistake repeats, the first choice is a change in structure, then a lint, then a test, and only last a sentence of prose.

## 2. The loop
Software moves through six stages. The loop closes when something learned in production, or in the system's own runs, becomes the next intent.

| Stage | What happens | Artifact | Gate | Skills and controls | Status today |
|---|---|---|---|---|---|
| Plan | Shape the need with the owner | intent | Owner answers the interview; no formal acceptance yet | `clarify-intent`, `chart-the-way`, `draft-questionnaire` | In session. The brief is a scratch file in `.agent-work/`, not yet a committed intent |
| Design | Define done; choose the shape | spec with its plan; a decision record for any one-way door None today: the agent proceeds on logged defaults and surfaces them in its report (target: owner accepts the spec) | `write-spec`, `design-architecture` | In session. Lite specs are scratch; full specs go to `docs/specs/` |
| Build | Code and tests in thin vertical slices | the diff and its tests | Command guard on risky commands | `build-in-slices`, `build-ui`, `build-ai-feature`, `build-security-tooling`, `migrate-and-refactor`, `coordinate-agents`; `guard-command` hook | In session. `deliver-change` runs the phases by name |
| Test | Prove each acceptance criterion on the real surface | evidence: ticked criteria and command output | The agent cannot stop with unverified edits or unticked criteria | `verify-work`, `debug-root-cause`, `setup-repo-verification`; `completion-check` hook | In session; the hook enforces it on Claude Code |
| Review and ship | Independent review, then commit, PR and CI | review findings, PR with evidence and rollback | Merge to the default branch and deploys are ask-first | `review-change`, `secure-change`, `ship-release`; `reviewer` agent | In session. No CI integration and no headless review |
| Maintain | Watch what shipped; turn problems into new intent | incident record, new intent | Owner triages | `ship-release` observability notes; `audit-repo` | **Missing for products.** For the system itself, `improve-the-system` and the eval harness play this role |

Today every stage starts with the owner typing in a session. The target is a loop where accepting an artifact (merging an intent or a spec) starts the next stage as a headless job, while the owner still holds the same gates.

## 3. Tiers: how much of the loop a change gets
The agent picks a tier from the highest of risk, uncertainty and size, and re-tiers when the evidence changes.

| Tier | Typical change | Artifacts | Review |
|---|---|---|---|
| Light | Clear, local, reversible: a typo, a small fix, a config tweak | none; a 1–3 line report | the narrowest check |
| Standard | A behavior change across a few files | lite spec and plan; `git diff` read before reporting | self-review against the spec |
| Deep | Cross-cutting, data, security, ambiguous or long-running | full spec, decision records for one-way doors, checkpoints | independent `reviewer`, plus another vendor's model when available |

Durable artifacts live in `docs/changes/<YYYY-MM-DD>-<slug>/`, as decided in `docs/decisions/001-artifact-home.md`. Skills write there from step 2 of the roadmap on.

## 4. Authority and controls
**Authority** (full list in `core/AGENTS.md`):
- **Act:** anything local and reversible.
- **Act, then report:** feature branches, PRs, dependencies, CI config, writing migrations.
- **Ask first:** merging to the default branch, deploying, destructive operations on non-local data, secrets and permissions, spending money, messaging people, one-way doors.

When an ask-first step blocks the work, the agent finishes everything before it and ends with a decision brief.

**Controls, by strength:**

| Layer | Kind | Here |
|---|---|---|
| Rules page and skills | advisory | `core/AGENTS.md`, `skills/` |
| Hint hook | advisory, makes the right skill load | `skill-hint` (Claude Code) |
| Command guard | deterministic, string-level | `guard-command` (Claude Code; Codex variant unverified) |
| Completion check | deterministic | `completion-check` (Claude Code): verification after edits, ticked spec criteria, no new check suppressions |
| Tests, lint, quality floors | deterministic | per repo, via `setup-repo-verification` |
| Branch protection, CI, no production credentials | deterministic, capability | per repo; **not yet set up by this system** |

## 5. Evidence and measurement
- **Per change:** every acceptance criterion is ticked with its evidence, and the report ends with what was not checked.
- **For the system itself:** `evals/run.mjs` runs real agents on fixture repos with and without the system, graded by hidden tests plus a blind judge. Results are in `VALIDATION.md`. Samples are small (n=1 to 3), so the numbers show direction, not proof.
- **Lesson so far:** fixtures saturate. A bare model passes most of the single-session scenarios, so the evals that matter next span several stages (intent to merged PR), where a bare agent actually fails.
- **For delivery (planned):** read speed metrics from git (time from intent to spec to merge, first-pass CI, rework) and always pair them with a quality counter-metric. Faster review on its own may only mean rubber-stamping.
- **Usage:** `scripts/usage-report.mjs` shows which skills are actually used. An idle skill is a candidate for removal, not proof that it has no value.

## 6. How the system changes itself
1. A failure is observed in a real session or an eval trial.
2. `improve-the-system` picks the strongest fix: structure, then lint, then test, then a repo instruction, then a system instruction.
3. A system edit follows `skills/improve-the-system/authoring.md` and must clear the `SCOPE.md` bar: an observed failure plus a measured gain.
4. Rejected proposals are logged in `SCOPE.md` with their evidence, so they are not re-proposed blind.

## 7. Layers and roadmap
| Layer | Contents | Status |
|---|---|---|
| 0. Doctrine | This page | done (step 1) |
| 1. Agent runtime | Rules, skills, subagents, hooks, adapters (`adapters/CAPABILITIES.md`) | mature |
| 2. Artifact contracts | intent and spec templates with `id`, `status`, `links` | decided (001); templates are step 2 |
| 3. Repo kit | What a product repo receives: AGENTS.md, a review policy, verify commands, project hooks, an eval scaffold, CI | partial (`setup-repo-verification`) |
| 4. Orchestration | Trigger → stage runner that loads each stage's skills by name → gate → next stage | missing; `deliver-change` is the in-session prototype |
| 5. Measurement | System evals; delivery metrics from git | system evals exist; delivery metrics missing |

Next steps, in order:
1. ~~Doctrine and artifact home~~ (done).
2. Artifact contract: templates, `clarify-intent` and `write-spec` writing to `docs/changes/`, completion hook path.
3. CI for this repo: lint and tests first, then a cost-capped eval subset when skills, rules or hooks change.
4. Repo kit: review policy, project hooks (test-file lock during fixes, protected paths, secret scan).
5. First headless stage, read-only: review or CI triage.
6. Gates as artifacts: a merged intent or spec starts the next stage.
7. Multi-stage evals.
8. Maintain loop on a process metric first (CI failure rate, PR cycle time).

## Glossary
- **Artifact:** a committed file a later stage reads (intent, spec, evidence, review, incident).
- **Gate:** a point where work stops until a named approval exists, either in chat or, later, as a merge.
- **Headless:** an agent run started by a trigger (CI, schedule, webhook) with no person in the session.
- **Owner:** the person who sets goals and holds the gates.
- **Tier:** Light, Standard or Deep: how much of the loop a change gets.
