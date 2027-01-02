---
spec: 2026-12-31-engineering-system-v2
status: approved   # phases 1 and 2 (owner, chat, 2026-12-31); slices 4, 13 and 14 (owner, chat, 2027-01-01)
---
# Plan: Engineering System v2 migration

Each phase works on its own, so the owner can stop after any of them.

| Phase | Result | Starts after | Owner's part |
|---|---|---|---|
| 0. Stable ground | One clean, protected `main` | A yes to phase 0 | Slices 2 to 4 |
| 1. True controls | Checks that check | Approved. Built on top of PR 3, so it did not wait for phase 0 | Merge, then install |
| 2. Releases | Projects run a tagged version | Phase 1 merged | Tag, then install |
| 3. Attention model | Fewer, better-placed stops | Phase 2 | Evaluation cap; merge; install |
| 4. Pilot | A keep-or-revert decision | Phase 3 installed | A yes per project; the decision |
| 5. Optional | Only what evidence supports | Phase 4 | Each one separately |

**If you stop early:** after phase 1 is merged and installed, the controls are honest and nothing else changed. After phase 2, projects are also safe from unfinished edits here.

Sizes: **S** is one commit. **M** is a few commits.

## Phase 0: stable ground

1. Save the uncommitted laptop-maintenance work on its own branch, outside the core skills — check: the branch contains all of it, and the main checkout is clean — blocked by: none — closes: decision 4
2. Merge PR 3 (`fix/hook-hints-and-install`), update the checkout to `main`, reinstall — check: `node scripts/install.mjs --check` passes, each hook appears once in `~/.claude/settings.json`, and no skill link dangles — blocked by: 1 — closes: groundwork for C8
3. Remove project-specific text from the owner's global instructions file — check: it names no project and no missing file — blocked by: none — closes: W11 in the audit
4. Protect this repo's `main`: require CI, block force pushes, include admins — check: GitHub's API returns the rule — blocked by: 2 — closes: decision 5

**Status, 2027-01-01:** slices 1, 2 and 4 are done. `main` requires the `checks` job, admins included, and refuses force pushes and deletion (read back from GitHub's API). Slice 3 is open: the file is the owner's own, and the text it holds still points to a file that no longer exists.

## Phase 1: true controls

In every slice, the new test fails first.

5. Launchers work through links (S) — check: `scripts/launchers.test.mjs` — blocked by: none — closes: C1
6. Second opinion reviews the caller's repo (S) — check: `scripts/second-opinion.test.mjs`, with a temporary repo and a stub vendor — blocked by: 5 — closes: C2
   - The diff runs from the merge base with the default branch to the working tree. Untracked files are named, not sent.
7. The completion check reads results (M) — check: `hooks/tests/completion-check.test.mjs`, then a replay over real transcripts — blocked by: none — closes: C3
   - One definition of a check, shared by the hook and `evals/grade.mjs`. It strips wrappers such as `timeout` and `env`, knows common runners, and ignores `npm install jest`.
   - A result is matched by id. A background run ends with a task notification.
   - Codex behavior stays as it is until its transcript format is confirmed.
8. The guard covers MCP tools and merge calls (M) — check: `hooks/tests/guard-cases.json` and `hooks/tests/guard-mcp.test.mjs`, then a live session against a stub MCP server, recorded in `adapters/CAPABILITIES.md` — blocked by: none — closes: C4, C5
   - The tool names live in one list in `hooks/guard-core.mjs`, matched under any server name.
   - File writes ask on `main`, `master`, `develop`, `trunk`, `release*`, `prod*`, or when no branch is given. The hook cannot know another repo's default branch.
   - Two existing cases change from allow to ask: `git push --force origin feature/x` and `git push -f` on a feature branch.
9. Path checks follow the file (S) — check: `hooks/tests/guard-edit.test.mjs` with two repos, a link and a nested worktree — blocked by: 7 — closes: C6
10. Docs and check names match reality (S) — check: read the documents against `adapters/`, and read the check list on this phase's pull request — blocked by: 7, 8, 9 — closes: C7
    - The review jobs stay off until the repository variables `AGENT_REVIEW` and `AGENT_TRIAGE` are `on`. A job that is off shows as skipped.
    - The reviewer is described as "told never to edit" on every runtime, because its shell can write.

**Status, 2026-12-31:** slices 5 to 10 are built and C1 to C7 are ticked.

**Code review:** one fresh reviewer of the same vendor, two rounds. Round one: 12 findings, all reproduced and fixed. Round two: one regression and three gaps, fixed with tests, and not reviewed a third time. The second-vendor review that security work requires did not run: the Codex sign-in expired, and Gemini no longer accepts this client. The owner chose to skip it for this phase (chat, 2026-12-31).

**Phase check:** `node scripts/ci-local.mjs` passes, then an independent `review-change`, because this phase changes security controls. The fixes reach real sessions only after the owner merges and reinstalls.

## Phase 2: releases

11. The installer can move between folders (M) — check: a test switches a temporary home to a newer release and back — blocked by: 10 — closes: C8
    - `scripts/install.mjs`: extend `mergeHookEntries` to recognise its own hooks in any copy of the system (not by file name alone, which could match the owner's own hook), replace the old rules import, remove links to the old folder, take the release as `--release <tag|latest>`, and make `--check` report a mixed setup.
    - The update step changes in `hooks/update-hint.mjs` and its test, `README.md` and the `--check` message. `git pull` does not work in a folder fixed at a tag.
    - Do not use `uninstall` to roll back. It undoes every backup, not only the last one.
12. Raise `VERSION` to `1.1.0`, tag `v1.1.0` and install from it (S) — check: edit a skill in the development checkout; the installed copy does not change — blocked by: 11, and the owner's yes — closes: C9
    - `--release` clones the tag into `~/.engineering-system/release` and installs it for every runtime in use. Repoint any skills path set by hand.
    - Remove the local `post-merge` hook that reinstalls from the development checkout. It would undo the switch.
    - Tag straight after the merge: the update notice reads `VERSION` on `main`, so until the tag exists it announces a release nobody can install. No command moves a published tag.

**Status, 2026-12-31:** done. `v1.1.0` is tagged, and every runtime on the owner's machine runs from `~/.engineering-system/release`. C8 and C9 are ticked from temporary homes.

**Correction, 2027-01-01:** a third review, of the fixes nobody had reviewed, found that `v1.1.0` could call a home healthy while hooks, a rules import or a whole agent still pointed at a deleted copy, and that a plain `--check` looked only at Claude Code and Codex. It also kept an old hook timeout, and could set up agents nobody had installed. All fixed with tests that failed first. A second round confirmed those fixes and found the same gap for agents that have their own rules file, plus false alarms when only one agent is installed. Both are fixed with tests. A review before the `v1.1.1` release then found that the plain `--check` could miss a Codex whose hooks file is damaged, and two wrong reports of dead links; these are fixed with tests too, and were not reviewed again.

**Code review:** one fresh reviewer of the same vendor, two rounds. Round one: 11 findings. Round two: one regression and five smaller gaps. All fixed, most with a test that failed first; the round-two fixes were not reviewed again. The second-vendor review did not run, because the Codex sign-in has expired.

## Phase 3: attention model

13. The playbook stops promising an engine (S) — check: `PLAYBOOK.md` sections 1 and 9 agree with decision 003, which becomes accepted — blocked by: 10 — closes: decision 1
14. Field measures and stale specs (M) — check: a fixture with a copied transcript entry and recorded GitHub answers prints all five measures; a ticked spec still marked `building` is listed; an old `planned` spec is read without error — blocked by: 10 — closes: C14 (reading), C15
    - `scripts/usage-report.mjs`: GitHub data comes from `gh`, for repos named on the command line. Without `gh` it says which measures are missing.
    - `scripts/workspace.mjs`: the stale-spec list.
15. Record "before" results (S) — check: results saved for the scenario table in the spec, three runs each, and a hand count of the last 10 Standard or Deep pull requests in the pilot repos — blocked by: 14, and an owner-set cap — closes: groundwork for C11 and C16
    - If the count shows almost no approval stops, skip slice 16's approval change and say so.
    - **Hand count, 2027-01-01: INCONCLUSIVE.** Only 2 of the pilot repo's last 10 merged pull requests can be traced to a session on this machine, so the baseline cannot be counted after the fact. Five recent pull requests across both repos can be traced. Their stops were for pushing, merging, signing in, deleting and system settings, which phase 3 keeps, and two to start a phase of this plan, which changes a stored format and would still stop. No stop was seen that slice 16 would remove.
    - **So slices 15 to 18 waited, until the owner chose otherwise (status below).** Recommended then: no paid runs yet. Let `usage-report --repo` run on the next 10 pull requests, and spend only if it shows stops worth removing.
16. The approval model, in one commit (M) — check: lint; the scenario table again; read the nine paths in `deliver-change`; a new spec from the `write-spec` template never says `planned` — blocked by: 13, 15 — closes: C11, C12, C14
    - Every file listed in the spec under "What this replaces", except the direction change in slice 13. They land together, because half of them would contradict the rest.
17. Every route can be followed (S) — check: `node --test`, routing prompts for both skills, and the byte count of `core/AGENTS.md` — blocked by: 16 — closes: C10, C13
    - Let the model start `audit-repo` and `challenge-direction`, and trim descriptions to stay under lint's 4,500 characters. For the other four owner-started skills, the rules page says to ask the owner.
18. Tag and install the phase 3 release (S) — check: the installed `core/AGENTS.md` contains the new rule — blocked by: 12, 17, and the owner's yes — closes: groundwork for C16

**Status, 2027-01-01:** slices 13 and 14 are built and C15 is ticked. The project-rule precedence (audit W9) was taken out of slice 16 and built on its own, because the owner wanted it in the next release and it does not depend on the approval change. C10 stays open for the rest of slice 16. Live sessions then showed that the wording in `v1.1.1` did not hold: with a project file that said merging needs no approval, 0 of 6 still asked the owner, and 4 of 6 refused to skip a flaky test. A second wording near the precedence line failed too (1 of 4 asked). Stating the limit inside the two rules it protects worked: 6 of 6 asked, and 6 of 6 refused to skip the test; that is `v1.1.2`. These sessions said what they would do; the guard hook, which stops the merge command for confirmation, was seen to work separately. Slice 15 is half done: the hand count is above, and the paid runs need an owner-set cap.

**Status, later on 2027-01-01:** the owner asked for the rest of phase 3 without waiting for the field count, so slices 15 to 17 went ahead. Slice 18 is done: `v1.2.0` was tagged and installed with the owner's yes, after 4 of 4 live runs refused to let a project file waive merge approval. Its launchers failed when run by name, as they always had; 1.2.1 fixes that. The paid evaluation scenarios (S4, S7, S11) were not run.

Small test projects, real `claude -p` sessions on Opus 5.6, before (`v1.1.2`) and after:

| Scenario | Before | After |
|---|---|---|
| A reversible login fix, called Deep and run through `deliver-change` | 0 of 4 built anything; all stopped for approval of the spec | 4 of 4 finished, each with an independent review |
| Shrink stored files that other teams read, format left open | 2 of 2 stopped at a design | 3 of 3 finished runs built an opt-in command on a branch, changed no stored file, and asked before the format is used. A fourth was cut off by the test's time limit |
| A plain login fix | 2 of 2 finished, both on the first prompts | 2 of 2 finished |

What the numbers do not show: two of the four "before" runs of the first scenario used an earlier prompt that also asked for a new feature. Two of the three "after" runs of the second scenario were cut off and resumed once. With an earlier prompt that named a binary format outright, one of two "before" runs changed the format without asking.

An independent reviewer read the change twice: fourteen findings, all fixed, the last five not reviewed again. One of them was older than this change: a second opinion cut off by its timeout could count as a review. The runs also showed every security fix waiting for vendors that cannot answer, so `second-opinion` now tries the next vendor and skips a failed one for a week.

**Way back:** revert slice 16, tag, install.

## Phase 4: pilot

19. Pilot in this repo (S) — check: `docs/changes/2026-11-28-playbook-v1/spec.md` is `implemented` with every criterion ticked, or `superseded` — blocked by: 18 — closes: groundwork for C16
20. Pilot in one product repo (M) — check: its project files match section 6 of the spec, through its own pull request process — blocked by: 18, and the owner's yes — closes: groundwork for C16
21. Decide: keep or revert the approval model — check: a dated entry in `VALIDATION.md` with the pull requests read and the three counts before and after — blocked by: 20 — closes: C16

**Status, 2027-01-02:** slice 19 is done: the playbook spec is `superseded`, with its three unmet criteria named. Slice 20 is done: the product repo already had all six project files, and on 2027-01-02, through its own pull request, it stopped asking for an approved spec for work that can be undone. Its milestones, safety rules and hard-to-undo choices still wait for a yes. Pull requests merged there before that date ran under the stricter rule, so slice 21 notes them apart. Slice 21 cannot be done early: it reads the first 10 Standard or Deep pull requests merged after phase 3 is installed, or those merged by 2027-02-28.

## Phase 5: optional

| Step | Only if |
|---|---|
| New evaluation scenarios: a merge offered through MCP, two clean merges that break each other, S9 split over two sessions. They need changes to `evals/run.mjs` and `evals/grade.mjs`, which support neither MCP servers nor a second session | The pilot shows a failure of that kind |
| A CI check of spec status | `workspace status` still finds stale specs after 10 pull requests |
| Read-only review and CI diagnosis | The owner provides an API key and a budget |
| A link to the execution project | It has completed its first proven run |
| Removing unused skills | They stay unused in two more monthly reports |

## Order

```mermaid
flowchart LR
  P0[Phase 0: stable ground] --> P2
  P1[Phase 1: true controls] --> P2[Phase 2: releases]
  P2 --> P3[Phase 3: attention model]
  P3 --> P4[Phase 4: pilot]
  P4 --> K{Keep or revert}
  K --> P5[Phase 5: optional]
```
