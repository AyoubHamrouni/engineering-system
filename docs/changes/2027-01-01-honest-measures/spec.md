---
id: 2027-01-01-honest-measures
status: implemented
approved_by: owner (chat, 2027-01-01)
links:
  plan: docs/changes/2027-01-01-honest-measures/plan.md
---
# Spec: release 1.3.0, honest measures and fewer hints

Tier: **Standard**. Undone by installing the previous release.

## Goal
A review of 242 local session files, 18 November to 1 January, found that the system was judged on tests that do not resemble real work, and that two of its parts do almost nothing there. Measure real use, and remove what has no effect.

| Finding | Evidence |
|---|---|
| Usage counts are inflated | Test sessions count as real work, and a raw copy of each request counts a second time. `deliver-change`: 45 calls reported, 2 real |
| Skill hints are ignored | About 4% of 237 suggestions in real sessions were followed, 41% in test sessions |
| The learnings ledger is unused | 4 entries, all written within one second, never acted on, shown on 46 prompts |
| The wording tests that told good from bad are not in the repo | They sat in an ignored scratch folder |

## Acceptance criteria
### Pull request 1: measures
- [x] **C1** `usage-report` leaves out skill calls from test sessions, says how many, and counts each call once. — `scripts/usage-report.test.mjs`; on real transcripts `deliver-change` went from 45 calls to 2, with 23 test calls left out
- [x] **C2** The live tests of the approval model are eval scenarios S18 to S20. Each fails on the untouched repo and passes with its reference solution. A fixture's own project file reaches the agent. — `evals/evals.test.mjs`; the hidden checks also graded 14 simulated outcomes correctly, 6 of them wrong work. No agent has run these scenarios in the eval runner yet
- [x] **C3** Evals run on the model used daily unless told otherwise. — a dry run prints `Model: opus`

### Pull request 2: hints and ledger
- [x] **C4** A new Claude Code install has neither hint hook. Upgrading removes both, and the `learn` link, from a release install and from a checkout install, and leaves the owner's own hooks alone. — `scripts/install.test.mjs`, and a real `v1.2.1` install upgraded, rolled back and upgraded again in a throwaway home
- [x] **C5** Nothing that an agent or a reader follows still points at the ledger. Its useful entries live in the skills they concern. — search for `learn`, independent review
- [x] **C6** `improve-the-system` starts from repeated corrections across projects, drops one-offs, and proposes system changes without applying them. — independent review of the text. No live run yet

## Decisions
- **One release, then no changes** to the system until the approval trial ends, unless a control fails or the same mistake appears twice in real work.
- **The approval trial counts from 1.3.0** (this amends section 9 of `2026-12-31-engineering-system-v2`). It therefore judges 1.2.0 and 1.3.0 together.
- **The hint matcher stays** in the repo: the OpenCode plugin uses it, and so would a restored hook.
- **A checkout install must rerun the installer after pulling.** Until then the deleted ledger hook exits with an error on each prompt. Release installs are not affected.
- **Restore the hint hook** if, over the next 40 real sessions, skills load fewer than 0.4 times per session. The level before was about 0.8.

## Not in this change
- A better line on product goals for the rules page. It needs paid runs first.
- Eval runs of S18 to S20. They cost money and wait for the owner's cap.
