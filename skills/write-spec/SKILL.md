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

## When
- Standard or Deep work (see Depth in the rules page).
- The request is vague, or its parts could be read two ways.
- Behavior changes that an existing spec (in `docs/changes/` or `docs/specs/`) describes: edit that spec in the same change.

## Not when
- Light work: no spec.
- A Standard bug fix that restores intended behavior: `debug-root-cause`.
- Choosing between structures or approaches: `design-architecture`.

## Process
1. Read the code, data, existing specs and tests the change touches. Record facts, not guesses.
2. Sort the unknowns. Facts you can find: go and find them. Owner decisions (product intent, business rules, money, risk appetite): pick a recommended default, mark it as a default, and list it under Decisions. Do not wait for an answer.
3. Size the spec. One change folder, `docs/changes/<YYYY-MM-DD>-<slug>/`, holds `spec.md` and `plan.md` side by side, committed with the change when it ends in a PR (the repo's own folder convention wins, keeping the two files side by side; work that never reaches a PR keeps them in `.agent-work/<slug>/`). If `intent.md` exists in the folder, link it.
   - **Standard**: a lite spec of 20 lines or fewer (Goal, Acceptance criteria, Out of scope) and a short `plan.md`.
   - **A Deep fix that restores intended behavior**: a lite spec with its `Needs a yes:` line and negative tests as criteria.
   - **Other Deep work, or anything others depend on** (public API, schema, persisted format, user-facing flow): the full templates below.
4. Write `spec.md`, then `plan.md`, with the templates below. A Deep spec answers `Needs a yes:` against the ask-first list in the rules page, and gets `review-design` before building; fold its findings in.
   - **No yes needed:** set the spec to `building` and go on.
   - **A yes needed** (a one-way door or another listed decision): finish the work that does not depend on it, then end with one decision brief that numbers every default, so "yes" accepts them all. On the yes, set `status: approved` and `approved_by`.
5. Check each acceptance criterion: a fresh agent can decide pass or fail without asking anyone, and it traces to the Goal. Every part of the Goal is covered by some criterion.
6. Build from `plan.md` (`build-in-slices`); the spec moves to `building`. If you deviate, change the spec or plan first and log one line under Decisions.

## Templates
These templates own the front matter format; `clarify-intent` writes the intent file with the same fields.

Status lifecycle of a spec: `draft` → `approved` (only when a yes was needed) → `building` → `implemented`, or `superseded` at any point. The pull request that ticks the last criterion also sets `implemented`. The completion hook checks criteria only on an `implemented` spec.

`spec.md`:
```markdown
---
id: <YYYY-MM-DD>-<slug>   # equals the folder name
status: draft | approved | building | implemented | superseded
approved_by: <name> (<chat|PR review>, <date>)   # only when a yes was needed
links: { intent: <path>, issue: <url>, pr: <url> }
---
# <Title>
Needs a yes: no, because <how it is undone> | <the decision>   # Deep only

## Goal
The outcome, who it serves and why now, in 2-4 sentences.

## Acceptance criteria
- [ ] <observable behavior, including a failure or edge case>

## Out of scope
What a reasonable reader might expect that this does not do.

## Constraints and quality bar
Compatibility, performance budgets, security needs, dependencies, and a number for any
bar that matters (coverage, latency, accessibility). Owner-named future needs go here
as seams to leave, not features to build.

## Design notes
Only decisions that constrain the code: data shapes, interfaces, error semantics.
Each rejected alternative in one line.

## Decisions
| Decision | Default chosen | Why | Reversible? |

## Open questions
Each with the default you are proceeding on.
```

`plan.md`, beside it:
```markdown
---
spec: <id of the spec beside it>
status: draft | approved | building | implemented | superseded   # follows the spec
---
# Plan: <Title>

1. <slice> — check: <named test, command or observation> — blocked by: <slice numbers, or none> — closes: <criteria>
```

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
- Every acceptance criterion is checkable and has a mapped check.
- Every plan slice ends in a named check, and every acceptance criterion is closed by some slice.
- Decisions lists each default the owner may care about, so the report can surface it.
- Later, `verify-work` ticks each criterion with evidence and `review-change` reviews against the spec. Set `status: implemented` when all are ticked.

## Next
`build-in-slices`, or the build skill for the kind of work (phase map in the rules page).
