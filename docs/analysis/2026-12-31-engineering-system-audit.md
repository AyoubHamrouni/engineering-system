# Engineering System audit, 2026-12-31

The evidence behind the v2 specification (`docs/changes/2026-12-31-engineering-system-v2/spec.md`). It covers what the system does today, where it falls short, and which architectures were compared.

**Audited:** `main` at `a796df7`, before any v2 fix. Line numbers refer to that commit. **Labels:** [F] checked in code, a run or GitHub. [A] assumption. [J] judgment. Figures from the owner's private projects are totals only, and those projects are not named.

## 1. Summary

1. **Some controls give false assurance.** They check the wrong repo, accept a failed test, or do nothing and report success. [F]
2. **A workflow engine does not belong here.** A product repo that uses this system built one (task graph, ready queue, merge queue, handoff schemas) and later deleted it. A separate project now owns isolated execution, and has not yet proven it. [F]
3. **More process has no proven benefit.** S15 to S17 pass with and without the system. S11 and S12 hint at a gain, but only against one older baseline run each. S13 shows nothing, because its check changed and the plain baseline was not rerun. [F]

## 2. What exists

| Part | Today [F] |
|---|---|
| Rules page | `core/AGENTS.md`, about 2,400 tokens, always loaded |
| Skills | 24 in `skills/`: 18 the model can start, 6 only the owner can start. More in packs, installed per project |
| Hooks | `guard-command`, `guard-edit`, `completion-check` and three hint hooks |
| Agents | `reviewer`, `investigator` |
| Runtimes | Claude Code, Codex, OpenCode, Pi, Devin, Antigravity, Cursor |
| Evals | 16 fixtures, 52 routing prompts, 247 usable trials |
| In a product repo | `AGENTS.md`, `REVIEW.md`, `.agent-protected-paths`, `verify-<app>`, `docs/changes/`, `docs/decisions/` |

### What each control really does

| Control | Behavior [F] | Seen to block? |
|---|---|---|
| Command guard, `hooks/guard-core.mjs` | Catches direct shell spellings. MCP tools never reach it | Yes, Claude Code |
| Edit guard, `hooks/guard-edit-core.mjs` | Reads protected paths from the session's folder, not the edited file's repo. Shell writes bypass it | Yes, Claude Code |
| Completion check, `hooks/completion-check.mjs` | Looks for a test-like word in a command. Never reads the result | Yes, Claude Code |
| Spec criteria, same hook | Acts only on `status: implemented`, which specs rarely reach | Not since 2026-12-13 |
| Second-vendor review, `scripts/second-opinion.mjs` | Always runs in this repo, whichever repo calls it. Without `--base` it sees only uncommitted changes | Does not block |
| CI agent review | No API key is set, so its steps skip and the check is green | Never |
| Human merge | Branch protection exists in the two active product repos. This repo's `main` has none | Yes, there |
| Codex hooks | Installed, but no trust entry was found, so probably not running [A] | Never |

**Repo health [F]:** 365 tests ran in a scratch copy: 363 passed, 2 skipped, 0 failed. Lint, adapter and playbook checks passed.

### Baseline

From local transcripts and GitHub. Copied session entries were removed; counts are approximate.

| Measure | Value [F] |
|---|---|
| PRs merged in the main product repo, 5 to 31 December | 44, of which 13 are docs. None has a GitHub review |
| Owner prompts per merged PR there | About 8 |
| Guard prompts, all time | 100 to 114, of which 35 are `gh pr merge` |
| Stop-hook blocks, all time | 91 for spec criteria, 5 for missing verification |
| Failed test runs | 83. **57 exited 0**, and 54 of those were piped |
| First CI run green | 29 of 41 ignoring cancelled runs, 20 of 41 counting all |

## 3. Keep

- The three evidence verdicts, "never weaken a check" and the ask-first list.
- The admission bar and rejected ledger in `SCOPE.md`.
- The change folder, `REVIEW.md`, `.agent-protected-paths` and `verify-<app>`. Two product repos use them.
- One reviewer and one investigator, with no cast of roles.
- Zero-dependency Node scripts, a dry-run installer, and adapters generated from one source.

## 4. Weaknesses

| # | Weakness [F] | Evidence |
|---|---|---|
| W1 | **Installed commands do nothing.** `learn` and `browser`, run from `~/.engineering-system/bin/`, print nothing and exit 0. `second-opinion` has the same defect but is not installed as a launcher | Each compares its link path with its real path: `scripts/learn.mjs:145`, `scripts/browser.mjs:601`, `scripts/second-opinion.mjs:127` |
| W2 | **Second opinion reviews the wrong repo.** The rules page requires it for one-way doors and security work | `ROOT` is this repo: `scripts/second-opinion.mjs:19,99,103,108` |
| W3 | **"Verified" accepts a failed test.** `echo test`, `npm test \|\| true` and a failing `npm test \| tail` all count | `VERIFY` in `hooks/completion-core.mjs` |
| W4 | **Ask-first has a side door.** MCP merges and deploys never reach the guard. `gh api -X PUT …/merge` is allowed | `adapters/claude-code/settings.hooks.json`; offline probes of `classify()` |
| W5 | **Path checks depend on where the session sits.** A protected path in another repo is not protected. Code in a worktree under `.agent-work/` counts as "not code" | `loadProtected(input.cwd)`; `NON_CODE` |
| W6 | **The spec gate went from noisy to silent.** 91 blocks up to 12 December, none since | `awaitsApproval` in `hooks/completion-core.mjs` |
| W7 | **Every project runs the live working tree.** An uncommitted edit here changes all of them | `scripts/install.mjs:12` |
| W8 | **The rules route agents to skills they cannot start** | Phase map in `core/AGENTS.md`; six skills set `disable-model-invocation` |
| W9 | **Project rules have no stated rank.** One product repo never edits a decision record; the global skill says to rewrite it in place | `core/AGENTS.md`; `skills/design-architecture/SKILL.md` |
| W10 | **Evals are old and small.** Last trial on 22 November, on a different model from the one used daily. No scenario spans sessions | `evals/results/trials.jsonl` |
| W11 | **Project content sits in global files,** including an instruction to read a file that no longer exists | The owner's global instructions file |
| W12 | **Docs overstate support.** README says Codex has "full hooks". `CAPABILITIES.md` says its Stop hook is not installed, but it is. The "read-only" Codex reviewer can write | `README.md:133`; `adapters/codex/`; `scripts/build-adapters.mjs:55` |

### Root causes [J]

1. **A control counts as done when it exists, not when it was seen to block.** (W1 to W4, W12)
2. **Gates live inside the session they judge.** They depend on one runtime, its transcript and its folder. (W3 to W6)
3. **One label carries three decisions.** Light, Standard and Deep set paperwork, checking and approval together.
4. **The line between global, project and personal is not drawn.** (W9, W11)
5. **Projects do not run released versions.** (W7)

## 5. Architectures compared

- **0. Fixes only.** Correct the broken controls, then stop.
- **A. Lean evolution.** The fixes, then a clearer risk and approval model, and a contract over files projects already have.
- **B. Workflow hybrid.** A, plus a profile file, workflow definitions and a work-state tool.
- **C. Agentic platform.** A state store, scheduler, agent roles, sandbox and automatic stages.

Scores run from 1 to 5, higher is better. They are judgment, not measurement.

| Criterion (weight) | 0 | A | B | C |
|---|---|---|---|---|
| Capability and reliability (5) | 3 | 4 | 4 | 3 |
| Low human attention (5) | 2 | 4 | 4 | 3 |
| Low build and upkeep cost (4) | 5 | 4 | 2 | 1 |
| Flexibility and portability (3) | 4 | 4 | 3 | 2 |
| Testable, safe migration (3) | 5 | 4 | 3 | 1 |
| **Total of 100** | **72** | **80** | **66** | **43** |

**A is recommended.** Option 0 is its first phase, and a valid place to stop.

- **B loses** because its files would repeat what `AGENTS.md`, `REVIEW.md` and the skills already say, and then drift.
- **C loses here** because the separate execution project can prove that idea on real work without putting this system at risk.
- **A's own risk** is an approval rule that is too loose. The spec keeps every one-way door gated and sets a date to keep or revert the change.

### Methods considered

| Method | Taken | Left out |
|---|---|---|
| Spec-driven development, RFCs | Criteria as checks; review before one-way doors | A spec for every change |
| Decision records | Short records for one-way doors | One global record lifecycle |
| Shape Up, Lean, Kanban | Size the bet; limit work in progress | Cycles and boards |
| XP, TDD, continuous delivery | Test first, small slices, CI as truth | Rituals |
| Harness engineering, separation of duties | Capability limits first, then checks, then prose; the author is not the reviewer | A harness or role cast of our own |
| Event-driven systems | A PR as a durable waiting state | Event store, scheduler |

## 6. Not checked

- Live hooks in Codex, OpenCode or Pi.
- A hook's "ask" in every permission mode. `CAPABILITIES.md` records that it becomes a denial when permissions are bypassed.
- No paid evaluation and no second-vendor review was run.
