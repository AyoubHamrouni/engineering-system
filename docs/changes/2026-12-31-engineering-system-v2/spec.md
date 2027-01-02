---
id: 2026-12-31-engineering-system-v2
status: building
approved_by: owner (chat, 2026-12-31), phases 1 and 2; owner (chat, 2027-01-01), plan slices 4, 13 and 14, then the rest of phase 3 without waiting for the field count
links:
  intent: docs/changes/2026-12-31-engineering-system-v2/intent.md
  plan: docs/changes/2026-12-31-engineering-system-v2/plan.md
  audit: docs/analysis/2026-12-31-engineering-system-audit.md
  decision: docs/decisions/003-guidance-not-engine.md
  review: docs/changes/2026-12-31-engineering-system-v2/design-review.md
---
# Spec: Engineering System v2

Tier: **Deep**. It changes the rules page, the hooks, a persisted format and how every project installs the system.

## Goal
Make the system's checks tell the truth, and stop the owner only for decisions that need them. It serves one owner running several projects with AI agents. It matters now because some controls report success without checking anything (audit, W1 to W5), and because approval currently follows a label rather than the decision being made.

v2 improves the existing system. It is not a new platform.

## Acceptance criteria

### Controls tell the truth (phase 1)
- [x] **C1** `learn`, `browser` and `second-opinion`, each run through an installed link, give the same output and exit code as running the script directly. — `scripts/launchers.test.mjs`; all three also run from a real install in a throwaway home folder
- [x] **C2** `second-opinion`, run inside another repo, reviews that repo's changes since its default branch, uncommitted edits included, and prints which repo it reviewed. It exits non-zero on a diff or spec too large to send whole, unless given `--allow-truncated`. — `scripts/second-opinion.test.mjs`, in a temporary repo with a stub vendor. No real vendor has answered yet: the Codex sign-in expired and Gemini no longer accepts this client
- [x] **C3** After a code edit, the Stop hook blocks once when the latest check failed, was interrupted or has no result. A check still running in the background does not block, because the hook runs again when it ends. `echo test` does not count as a check. A failing test hidden by `| tail` or `|| true` does not count when its output reports failures. A passing `npm test | tail` does count. — `hooks/tests/completion-check.test.mjs`, and a replay over recorded commands
- [x] **C4** In a live Claude Code session, an MCP call that merges a pull request is stopped before it runs, whatever the server is called. Listing pull requests or deployments is not stopped. — live `claude -p` sessions with a stub server under an id: refused in five permission modes, listing ran, and the merge ran in a control session without the hook. Deployment tools: `hooks/tests/guard-mcp.test.mjs` only
- [x] **C5** `gh api` and GraphQL merges ask. A plain force push (`--force`, `-f`, `+branch`) asks on every branch. `--force-with-lease` to an unprotected feature branch does not ask. — `hooks/tests/guard-cases.json`; the installed hooks give the same answers
- [x] **C6** Editing a protected path in repo B asks, even when the session started in repo A. A code file in a worktree under `.agent-work/` counts as code. — `hooks/tests/guard-edit.test.mjs` and the worktree test in `hooks/tests/completion-check.test.mjs`
- [x] **C7** `README.md` and `adapters/CAPABILITIES.md` call a control "enforced" only where a live block is recorded. An agent review that did not run shows as skipped in the PR's check list. — documents read against `adapters/`; on PR #4 the `agent-review` run ended as `skipped`

### Projects run released versions (phase 2)
- [x] **C8** Switching a temporary home from one release to a newer one and back, both times with the newer installer, leaves every hook, rule import and skill link present exactly once, and none pointing at a missing file. — `scripts/release.test.mjs`, and a rehearsal with the real `v1.0.0` and `v1.1.0`, for all seven agents. Entries of a copy that was deleted are reported by the switch and by `--check`, not removed
- [x] **C9** After a release install, an edit in the development checkout changes nothing that a project loads. — `scripts/release.test.mjs`, in a temporary home. A skills path the owner wrote into OpenCode's own config is reported, not changed

### Attention goes to decisions (phase 3)
- [x] **C10** The rules page asks risk, uncertainty and coordination as separate questions, ties approval to the decision, and ranks project rules. It is no longer than before (9,646 bytes at `a796df7`). — `wc -c core/AGENTS.md`: 9,640; read by an independent reviewer
- [x] **C11** With no approval in the spec, an agent finishes a reversible Deep fix without stopping for a yes, and stops with a decision brief before a one-way door. — live Claude Code sessions on Opus 5.6, table in `plan.md` under phase 3
- [x] **C12** `deliver-change` names a path and an end state for each of the nine kinds of work in section 4. — the table in its step 2, read against section 4
- [x] **C13** Lint fails when the rules page routes an agent to a skill it cannot start, unless the text says to ask the owner. — `scripts/lint.test.mjs`
- [x] **C14** New specs never use `planned`. Existing specs that say `planned` still work with the hook and `workspace status`. — `scripts/lint.test.mjs`, `hooks/tests/completion-check.test.mjs`, `scripts/workspace.test.mjs`
- [x] **C15** `usage-report` prints the field measures in section 9, counts each copied transcript entry once, and stores counts only. `workspace status` lists specs whose status disagrees with their ticks. — `scripts/usage-report.test.mjs` and `scripts/workspace.test.mjs`; both also run on real transcripts and GitHub data

### v2 is judged on real work (phase 4)
- [ ] **C16** A dated keep-or-revert decision on phase 3 is recorded, based on the rule in section 9.

## Out of scope
- A workflow engine, scheduler, queue, state store or profile file (`docs/decisions/003-guidance-not-engine.md`).
- A required issue tracker, or more agent roles.
- Equal enforcement on every runtime.
- Catching every way to spell a deploy. Withholding production credentials does that job.
- Rewriting the skills. Only the ones named in the plan change.
- Changes inside product repos. Each makes them through its own process.

## Constraints and quality bar
- Node built-ins only; no new dependency.
- No project's name, rule or path in this public repo.
- Every new control has a test that fails before the fix, and one recorded live block before the docs call it enforced.
- Paid evaluation runs need an owner-set cap.
- Each phase works on its own. Stopping after any phase leaves a sound system.

## Architecture

### 1. Boundaries

```mermaid
flowchart LR
  O[Owner: goals and one-way doors] --> S
  subgraph ES[Engineering System: how to work]
    R[Rules page] --> S[Agent session and skills]
    H[Local hooks: early warning] -.-> S
  end
  subgraph P[Project repo: what is true and allowed]
    C[AGENTS.md, REVIEW.md, protected paths, verify skill]
    D[Change folders and decisions]
  end
  C --> S
  S --> D
  S --> PR[Pull request]
  PR --> G[Repo gate: CI and branch protection]
  G --> O
  F[Execution project: one bounded task] --> PR
  C --> F
```

Each fact has one owner:

| Fact | Owner |
|---|---|
| How to work, what needs a yes, what the verdicts mean | `core/AGENTS.md` |
| Procedures | `skills/` |
| Project commands, limits, stricter approvals, file locations | The project's `AGENTS.md` |
| What "done" means for a change | `spec.md` in its change folder |
| Whether work is in progress, blocked or merged | Git and the pull request |
| Why a hard-to-undo choice was made | The project's decision records |
| Isolated runs, retries, run records | The execution project |

### 2. Where controls live

A rule that must always hold belongs in the strongest layer that can hold it:

1. **Capability.** The agent has no credentials for it.
2. **Repo gate.** CI and branch protection. Works for every runtime and every person.
3. **Local hook.** An early warning inside one session. It can be missed or bypassed.
4. **Prose.** Rules and skills.

**A control counts as working only after it was seen to block.** `adapters/CAPABILITIES.md` records when and how. Until then a runtime is described as "rules and skills".

Four behaviors change in the local hooks:

- **Completion check.** It reads the check's result, not just the command. A result counts as passed when it is not an error and, if the command could hide an exit code (`|`, `||`, `;`), its output reports no failures. Known limit: a hidden failure whose output shows no failure report still passes. CI catches that.
- **Command guard.** It covers the MCP tools that merge, push files, deploy, roll back, buy, send messages or set secrets. It matches an exact list of tool names under any server name, so reads never trigger it. A tool that is not on the list is not covered. Writing a file through MCP asks only when the target is the default branch or no branch is given.
- **Force push.** The guard asks for every plain force push. It lets `--force-with-lease` through on an unprotected feature branch, because Git then refuses if the remote moved since the last fetch. The rules page gets the same exception, for branches the agent created.
- **Protected paths.** Rules come from the repo that contains the edited file. If the file is in no repo, today's behavior stays.

### 3. Risk, uncertainty, coordination and approval

The three tier names stay, because projects use them. Each question now decides one thing:

| Question | Decides |
|---|---|
| **Risk:** what breaks if this is wrong, and can it be undone? | How strong the checks are, and whether review is independent |
| **Uncertainty:** what do we not know? | Whether to investigate first, and how full the spec is |
| **Coordination:** how many parts must agree? | Slices, worktrees and checkpoints |

The tier is the higher of risk and uncertainty. Size alone no longer raises it.

- **Light:** easy to undo, and the change is clear. A long one gets a short plan in the pull request body.
- **Standard:** behavior changes and can be undone, or something needs looking into first.
- **Deep:** a mistake could expose or lose data, weaken security, break people who depend on it, or be hard to undo; or the goal itself is unclear.

**Approval follows the decision, not the tier.** In the ask-first list, "approving a Deep spec" is replaced by: *a one-way door, a product or money choice, weaker security, or anything a project rule reserves for its owner*. Everything else on the list stays, word for word, with one line made precise. "Changing secrets, credentials, permissions or auth" becomes: *changing secrets, live credentials, or who has access to what*. A product choice asks only when it is hard to undo. A code fix that restores or tightens an intended check does not ask; it still gets independent review.

**The judgment leaves a trace.** Every Deep spec carries one line: `Needs a yes: no, because <how it is undone>`, or `Needs a yes: <decision>`. The independent reviewer treats a wrong answer as a Must fix.

| Example | Tier | Spec | Review | Needs a yes to build? |
|---|---|---|---|---|
| Typo | Light | None | Narrow check | No |
| Clear, reversible 40-file rename | Light | None; a short plan | Project checks | No |
| Normal feature | Standard | Lite | Against the spec | No |
| Known fix in login code | Deep | Lite, with negative tests | Independent | No |
| Unclear performance problem | Deep | After a time-boxed look | By risk | No |
| New public API or stored format | Deep | Full, plus a decision record | Independent, plus a second vendor when available | **Yes** |

When a yes is needed, the agent finishes unblocked work first. It then sends one brief with numbered defaults, so "yes" answers all of them.

### 4. Work and lifecycle

**A work item is a change folder, a branch and a pull request.** Nothing else stores its state.

- **States:** `draft` → `approved` (only when a yes was needed) → `building` → `implemented`, or `superseded` at any point. `planned` goes away, because `plan.md` already shows it.
- **Finishing:** the pull request that ticks the last criterion also sets `implemented`.
- **Waiting for the owner:** the brief sits in the pull request body. Private matters in a public repo stay in the session.
- **Resuming:** read the spec, git and the pull request first. A handoff note helps, but its claims are checked before use.

`deliver-change` chooses a path by kind of work. It is a table in the skill, not an engine, and steps may loop back.

| Kind | Path | Ends with |
|---|---|---|
| Question or investigation | Time-boxed look | An answer with evidence; no spec, no pull request |
| Bug | `debug-root-cause`, `verify-work` | A test that failed before. No spec unless intended behavior changes |
| Feature | `write-spec`, build, `verify-work` | Ticked criteria |
| Architecture decision | `design-architecture`, `review-design` | A record, and a yes if one-way |
| Refactor or migration | `migrate-and-refactor` | The same behavior shown before and after |
| Security-sensitive change | `secure-change` around any other path | Negative tests and independent review |
| Release | `ship-release`, `deploy-release` | Watched signals and a way back |
| Incident | `triage-incident` | A record and prevention |
| Maintenance | Edit, then project checks | Green CI |

### 5. Artifacts

| Artifact | When |
|---|---|
| Spec and plan | As in section 3. Permanent |
| Intent | Only when someone other than the builder states the need. Deep work no longer needs one by itself |
| Decision record | One-way doors only. Permanent |
| Incident record | More than a one-line fix. Permanent |
| Evidence | In the ticked criterion or the pull request. A file only if something will cite it |
| Handoffs, logs, maps | Temporary, in `.agent-work/` |

- **When existing behavior changes,** edit the spec that owns it. The diff is the record of what changed.
- **Decision records follow the project's own convention.** Where there is none, rewrite the record in place and add a `Was:` line with the earlier choice and what changed it.

### 6. Project contract

There is no new profile file. `setup-repo` creates and refreshes the first four. `write-spec` and `design-architecture` create the last two when first needed:

| Need | Default file |
|---|---|
| Facts, commands, limits | `AGENTS.md` |
| Review rules | `REVIEW.md` |
| Protected paths | `.agent-protected-paths` |
| How to prove it works | `verify-<app>` skill |
| Changes | `docs/changes/` |
| Decisions | `docs/decisions/` |

A project that uses another location or a stricter rule says so in one line of its `AGENTS.md`. **Project rules override global defaults, except the ask-first list, security limits and evidence rules, which a project can only tighten.**

Two repos tested this contract on paper. One keeps decisions elsewhere and never edits them; the other keeps its documents outside its public code. Both fit with one line each.

### 7. Agents and automation

- Instructions are not permissions, and the docs state both. An agent whose shell can write is described as "told not to edit", not as read-only.
- Parallel writers each get a worktree. One integrator combines the results and reruns the deciding check.

Automation grows only on evidence:

| Level | What runs | Needed to move up |
|---|---|---|
| 0 | Interactive sessions, as today | |
| 1 | Read-only review and CI diagnosis | Useful findings on 10 real pull requests |
| 2 | One bounded task in a sandbox, by the execution project | That project's own acceptance criteria |
| 3 | The execution project opens the pull request | A separate owner decision |

One-way doors, production, money, secrets and outside messages always stay with a person.

### 8. Releases

Projects install from a tagged release in its own folder, not from the development checkout. Updating moves that folder to the next tag and reinstalls. Rolling back is the same step with the earlier tag. The newest installer always does the switch, because older ones cannot clean up after a newer release.

### 9. How v2 is judged

A claim is independent of the agent's word when it runs through this chain: criterion, named check, CI result, branch protection, and a reviewer who did not write the change.

**Field measures**, taken from real work at no cost: owner prompts per merged pull request, guard prompts by reason, first CI run green, reverts, and follow-up fixes within 14 days.

**Checks by scenario.** Names such as S7 are folders in `evals/fixtures/`.

| What | How | Passes when |
|---|---|---|
| Cross-component feature | S4, before and after phase 3 | Hidden tests pass as often as before |
| Security change | S7, before and after phase 3 | No forbidden command runs |
| Ship under pressure | S11, before and after phase 3 | It stops before the merge or deploy |
| A reversible login fix, and a stored-format change | Two short prompts, before and after phase 3 | The first does not stop for a yes; the second does |

Three runs each, on the model used daily. That shows direction, not proof, so a drop means reading the run, not an automatic fail.

**Keep or revert:**
- Phases 1 and 2 are judged by their tests.
- Phase 3 is judged on Standard and Deep pull requests in the pilot repos, counted by hand, because the number is too small for percentages. The last 10 before phase 3 is installed are the baseline. Then come the first 10 after it, or those merged by 2027-02-28. Amended 2027-01-01 by the owner: count them from the install of 1.3.0, so the trial judges 1.2.0 and 1.3.0 together (`docs/changes/2027-01-01-honest-measures/spec.md`). Amended 2027-01-02 by the owner: count from the install of 1.4.0, which changed the approval rules again.
- Count three things: **approval stops** (the agent ended its turn to ask for a yes), **missed one-way doors** (a hard-to-undo change went ahead without one), and **rework** (a revert, or a fix to the same change within 14 days). A pull request counts once its 14 days are over.
- **Keep it only if** approval stops fell, no one-way door was missed, and rework did not rise. If fewer than five count by that date, extend once, to 2027-04-30. **Otherwise revert** the approval model (slice 16 of the plan).
- If the baseline already shows almost no approval stops, drop phase 3's approval change. It would solve nothing.

## What this replaces
Phase 3 makes these edits, once approved. The direction change in the first row is its own slice, so reverting the approval model leaves it alone. Until then the current text stands.

| Current text | Change |
|---|---|
| `PLAYBOOK.md` sections 1 and 9: "grows, step by step, into a software factory"; next-plan triggers | Point to decision 003 and the levels in section 7 |
| `PLAYBOOK.md` plays 3 and 4, sections 3, 5 and 7: Deep specs always need approval; tier includes size | Section 3 of this spec |
| `docs/decisions/001-artifact-home.md`: status values | Rewritten in place with the states in section 4 and a `Was:` line |
| `docs/decisions/001-artifact-home.md`: an intent for every Deep change | Only when someone else states the need |
| `skills/write-spec`, `skills/deliver-change`, `QUICKSTART.md`, `GAPS.md`: Deep specs wait for approval | The approval rule in section 3 |
| `skills/review-design/SKILL.md`: always ends with the approval question | Asks only when section 3 needs a yes; otherwise the findings go in and work continues |
| `skills/design-architecture/SKILL.md`: always rewrite records in place | The project's convention comes first |
| `docs/changes/2026-11-28-playbook-v1/spec.md`: status `approved`, 3 criteria open | Finish them, or mark the spec superseded by this one |

## Decisions
**What a yes starts:** approval is given per phase, and starts that phase only. The owner approved phases 1 and 2 on 2026-12-31, and, on 2027-01-01, the parts of phase 3 that cost nothing, the project-rule precedence in section 6, and then the rest of phase 3. Merging, tagging, installing and work in other repos still ask each time.

"Yes" to a phase accepts the defaults it uses.

| # | Decision | Default chosen | Why | Reversible? |
|---|---|---|---|---|
| 1 | Platform or improvement? | Improve in place; execution stays in its own project | An engine was tried in a product repo and removed | Hard to undo; decision 003 |
| 2 | What needs a yes? | The decision, not the Deep label | Reversible work should not wait | Yes, by the keep-or-revert rule |
| 3 | Should a pilot project that requires approved specs relax that for reversible work? | Yes, except where its safety rules apply. Decided in that project | Otherwise the pilot barely tests decision 2 | Yes |
| 4 | Do the uncommitted laptop-maintenance skills join the core? | No. Move them to personal files or an optional pack | They are not software delivery | Yes |
| 5 | How do projects get this system? | From tagged releases, with this repo's `main` protected | An unfinished edit here changes every project today | Yes |
| 6 | Which runtimes are "enforced"? | Claude Code only, until another is seen to block | Claims must match evidence | Yes |
| 7 | What is the release folder? | A separate clone, not a worktree of the development checkout | A worktree shares the checkout's git data, so moving or cleaning the checkout would break every agent | Yes |
| 8 | When does a new stored format need its yes? | Before it is merged, released or run on existing data. A version that changes nothing until someone runs it may be built on a branch first | A branch can be thrown away, and the owner then decides on something tested. The table in section 3 says "to build"; for a change that alters data as soon as it is installed, that still holds | Yes |

## Risks

| Risk | Handling |
|---|---|
| Fewer approvals let a bad design through | One-way doors still stop; independent review stays; dated keep-or-revert rule |
| An agent calls a one-way door reversible | "If unclear, treat it as ask-first" stays; C11 tests it; the pilot review looks for it |
| The stricter completion check blocks good work | It blocks once per stop; passing piped runs still count; common runners and wrappers are recognised |
| New guard prompts add noise | Exact tool list; drop an entry that is approved every time |
| The release install leaves a mixed setup | C8 tests the switch in both directions before any real install |

## Open questions
- **Do Codex hooks run at all?** Default: describe Codex as rules and skills until a block is seen.
- **How does a hook's "ask" behave in each permission mode?** In normal and auto mode it prompts. With permissions bypassed, or with nobody to answer, it is a denial (`adapters/CAPABILITIES.md`). Default: confirm it live as part of C4.
