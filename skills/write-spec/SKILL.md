---
name: write-spec
description: Write the spec and task plan that define "done" before coding. Use for Standard or Deep work, ambiguous requests, or when behavior covered by an existing spec changes. Not for Light work or design choices (`design-architecture`).
---
# Write a spec

Prevents:
- coding without a written definition of done;
- unbounded scope;
- acceptance criteria nobody can check;
- big-bang changes;
- plans sliced by layer instead of by vertical slice;
- steps that end without a check.

## Not when
- A Standard bug fix that restores intended behavior: `debug-root-cause`.

## Process
1. Read the code, data, existing specs and tests the change touches. Record facts, not guesses. When an existing spec (in `docs/changes/` or `docs/specs/`) already describes the behavior you are changing, edit that spec instead of writing a second one.
2. Sort the unknowns. Facts you can find: go and find them. Owner decisions (product intent, business rules, money, risk appetite): pick a recommended default, mark it as a default, and list it under Decisions. Do not wait for an answer.
3. Size the spec. One change folder, `docs/changes/<YYYY-MM-DD>-<slug>/`, holds `spec.md` and `plan.md` side by side, committed with the change when it ends in a PR (the repo's own folder convention wins, keeping the two files side by side; work that never reaches a PR keeps them in `.agent-work/<slug>/`). If `intent.md` exists in the folder, link it.
   - **Standard**: a lite spec of 20 lines or fewer (Goal, Acceptance criteria, Out of scope, and Decisions if you made any), like the example below, and a short `plan.md`.
   - **A Deep fix that restores intended behavior**: a lite spec with its `Needs a yes:` line and negative tests as criteria.
   - **Other Deep work, or anything others depend on** (public API, schema, persisted format, user-facing flow): the full template in `full-spec.md` in this folder.
4. Write `spec.md`, then `plan.md`. A Deep spec has the line `Needs a yes: no, because <how it is undone>` or `Needs a yes: <the decision>` under its title, answered against the ask-first list in the rules page, and gets `review-design` before building; fold its findings in.
   - **No yes needed:** set the spec to `building` and go on.
   - **A yes needed** (a one-way door or another listed decision): finish the work that does not depend on it, then end with one decision brief that numbers every default, so "yes" accepts them all. On the yes, set `status: approved` and `approved_by`.
5. Check each acceptance criterion: a fresh agent can decide pass or fail without asking anyone, and it traces to the Goal. Every part of the Goal is covered by some criterion.
6. Build from `plan.md` (`build-in-slices`); the spec moves to `building`. If you deviate, change the spec or plan first and log one line under Decisions.

## Example: a Standard change
Copy the shape, not the content. Start at `draft` if a yes is needed. `spec.md`:
```markdown
---
id: 2026-03-04-import-skips-bad-rows
status: building
---
# The nightly import skips bad rows
## Goal
One malformed row stops the whole stock import, so shops open with yesterday's numbers. Import the good rows and report the bad ones.

## Acceptance criteria
- [ ] A file with 1 bad row in 1,000 imports the other 999, and the log names the bad row's line number and the reason.
- [ ] A file with more than 5% bad rows changes no stock, and the job fails with the count.
- [ ] Importing the same file twice leaves the same stock as importing it once.

## Out of scope
Repairing bad rows; changing the file format.

## Decisions
| Decision | Default chosen | Why | Reversible? |
|---|---|---|---|
| When to refuse a file | Over 5% bad rows | Last month's worst good file had 2% | Yes, one setting |
```

`plan.md`, after its front matter:
```markdown
1. Bad rows are skipped and logged, and a file over the limit is refused — check: `test_one_bad_row`, `test_over_limit_changes_nothing` — blocked by: none — closes: 1, 2
2. A repeated file changes nothing — check: `test_same_file_twice` — blocked by: 1 — closes: 3
```
Each criterion names the input and the result, so anyone can decide pass or fail; "bad rows are handled gracefully" decides nothing. The refusal ships in the same slice as the skipping, because skipping alone would be unsafe.

## Front matter and status
This section owns the format; `clarify-intent` writes the intent file with the same fields. `id` equals the folder name. Add these when they apply:
- `approved_by: <name> (<chat|PR review>, <date>)`, only when a yes was needed;
- `links: { intent: <path>, issue: <url>, pr: <url> }`.

`plan.md` starts with `spec: <id>` and a `status` that follows the spec, then `# Plan: <Title>`.

Status: `draft` → `approved` (only when a yes was needed) → `building` → `implemented`, or `superseded` at any point. The pull request that ticks the last criterion also sets `implemented`. The completion hook checks criteria only on an `implemented` spec.

## Rules
- **Acceptance criteria are checkboxes** in exactly this form: `- [ ] <observable behavior>`. Each must map to a check: a test name, a command or an observation. When it is verified, rewrite it as `- [x] <criterion> — <evidence>`. The completion hook reads this format.
- Name files and functions only when they are real constraints. Specs outlive the code layout.
- **Plan slices are vertical**: each leaves the system working, ends in a named check that can fail, and fits one session or one subagent. "All the schema, then all the API, then all the UI" is wrong; "a user can register" is right.
- Order the plan: remove dead weight first, then the riskiest unknown, then the rest. Put a verification point after every two or three slices.
- Give every slice `blocked by:`. Slices that touch the same files block each other; a slice with no blockers can start now (`coordinate-agents` runs the ready ones in parallel).
- Changes to existing callers or stored data are sequenced expand, then migrate, then contract (`migrate-and-refactor`).
- On a repeated slice-check failure, follow "When things go wrong" in the rules page, then re-plan.
- Never edit a criterion to fit the code. If a criterion is wrong, change it as a logged decision.

## Done when
- Every acceptance criterion is checkable and closed by some plan slice, and every slice ends in a named check.
- Decisions lists each default the owner may care about, so the report can surface it.
- Later, `verify-work` ticks each criterion with evidence and `review-change` reviews against the spec. Set `status: implemented` when all are ticked.

## Next
`build-in-slices`, or the build skill for the kind of work (phase map in the rules page).
