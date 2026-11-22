---
name: deliver-change
description: Run a task end to end by tier, calling each skill by name. The owner types it with a request, ticket or spec path.
disable-model-invocation: true
---
# Deliver a change

Prevents:
- skipped phases on Standard or Deep work;
- depending on skill routing to fire;
- phases run out of order.

## When
- The owner types it with a request, a ticket or a spec path. Add `step` to stop after each phase.

## Not when
- The need is unclear and the owner wants an interview: `clarify-intent` (owner-invoked, so tell the owner to run it).

## Process
1. Pick the tier from Depth in the rules page. Light: build, run the narrowest check, report, stop.
2. Call the Skill tool with each skill below, by name, at its step. Do not work from memory of a skill.
3. Standard or Deep: `write-spec`. A boundary, schema, public API or one-way door: `design-architecture` before building.
4. Build with `build-in-slices`, plus the skill for the kind of work: `build-ui`, `build-ai-feature`, `build-security-tooling`. Auth, input, secrets, file or network access, payments, personal data or a new dependency: `secure-change`. Callers or stored data affected: `migrate-and-refactor`.
5. `verify-work` before reporting. A failing check: `debug-root-cause`.
6. Deep, security-sensitive or one-way-door work: `review-change`.
7. Commit, PR, CI: `ship-release`.
8. At each boundary between phases, call `checkpoint-and-resume` for its phase-boundary guide: continue, subagent, clear, handoff or compact.

## Rules
- Default: run every phase through, stopping only where the ask-first list says. `step`: after each phase give a two-line status and wait for the owner to say continue.
- Skip a step only with a one-line reason under Decisions.
- The ask-first list in the rules page still applies at every step.

## Done when
- Each step for the tier has a skill call or a logged skip, and the report follows the rules page.

## Next
Report to the owner.
