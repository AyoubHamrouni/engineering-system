---
name: write-spec
description: Write the spec and task plan that define "done" before coding. Use for Standard or Deep work, ambiguous requests, or when behavior covered by an existing spec changes. Not for Light work, an idea with no goal yet (`clarify-intent`), or design choices (`design-architecture`).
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
- Choosing between structures or approaches: `design-architecture`.

## Process
1. Read the code, data, existing specs and tests the change touches. Record facts, not guesses.
2. Sort the unknowns. Facts you can find: go and find them. Owner decisions (product intent, business rules, money, risk appetite): pick a recommended default, mark it as a default, and list it under Decisions. Do not wait for an answer.
3. Size the spec. Both go in the change folder `docs/changes/<YYYY-MM-DD>-<slug>/spec.md`, committed with the change when it ends in a PR (the repo's own convention wins; work that never reaches a PR keeps its spec in `.agent-work/<slug>/`). If `docs/changes/<id>/intent.md` exists, link it.
   - **Standard**: a lite spec of 25 lines or fewer. Goal, Acceptance criteria, Out of scope, Plan.
   - **Deep, or anything others depend on** (public API, schema, persisted format, user-facing flow): the full template below.
4. Write it with the template below. A Deep spec starts as `status: draft`. Approving it is ask-first: end with a decision brief, and on the owner's yes record `status: approved` and `approved_by`. Light and Standard specs never wait for approval.
5. Check each acceptance criterion: a fresh agent can decide pass or fail without asking anyone, and it traces to the Goal. Every part of the Goal is covered by some criterion.
6. Build from the Plan (`build-in-slices`). If you deviate, change the spec first and log one line under Decisions.

## Template
This template owns the front matter format; `clarify-intent` writes the intent file with the same fields.
```markdown
---
id: <YYYY-MM-DD>-<slug>   # equals the folder name
status: draft | approved | implemented   # approved applies to Deep only
approved_by: <name> (<chat|PR review>, <date>)   # Deep only
links: { intent: <path>, issue: <url>, pr: <url> }
---
# <Title>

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

## Plan
1. <slice> — check: <named test, command or observation> — blocked by: <slice numbers, or none>

## Open questions
Each with the default you are proceeding on.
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
- Every plan slice ends in a named check.
- Decisions lists each default the owner may care about, so the report can surface it.
- Later, `verify-work` ticks each criterion with evidence and `review-change` reviews against the spec. Set `status: implemented` when all are ticked.

## Next
`build-in-slices`, or the build skill for the kind of work (phase map in the rules page).
