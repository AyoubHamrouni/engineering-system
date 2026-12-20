---
name: deliver-change
description: Run a task end to end by tier, calling each play's skill by name. Use for a request from spec to verified PR, or when no specific skill matches. Not for one phase alone (use that skill) or an unclear interview (clarify-intent).
---
# Deliver a change

Prevents:
- skipped plays on Standard or Deep work;
- depending on skill routing to fire;
- plays run out of order;
- a Deep build that starts before its spec is approved.

## When
- Use when the owner asks for a task carried end to end (a request, an intent path or a spec path), or when no single play is the specific match. Add `step` to stop after each play.

## Not when
- The task is one play: call that skill directly.
- The need is unclear and the owner wants an interview: `clarify-intent` (owner-invoked, so tell the owner to run it).

## Process
1. Pick the tier from Depth in the rules page. **Light fast path:** make the edit, run the narrowest check that proves it, report in 1-3 lines, and stop; call none of the plays below. Continue only for Standard or Deep.
2. Call the Skill tool with each skill below, by name, at its step. Do not work from memory of a skill. A path to an intent or spec resumes at the play after it.
3. Deep, with an outside author: the intent exists (`docs/changes/<id>/intent.md`) or is written from the request.
4. Standard or Deep: `write-spec`, writing to the change folder. Deep: the spec approval is ask-first, unless the spec already says `status: approved`. End with the decision brief and run no later step.
5. A boundary, schema, public API or one-way door: `design-architecture` before building; a one-way door recorded, or Deep work whose spec was not already reviewed: `review-design` on the spec and plan before building.
6. Build with `build-in-slices`, plus the skill for the kind of work: `build-ui`, `build-ai-feature`, `build-security-tooling`. Auth, input, secrets, file or network access, payments, personal data or a new dependency: `secure-change`. Callers or stored data affected: `migrate-and-refactor`. Independent slices: `coordinate-agents`.
7. `verify-work` before reporting. A failing check: `debug-root-cause`.
8. Deep, security-sensitive or one-way-door work: `review-change`.
9. Commit, PR, CI: `ship-release`.
10. Only when the request includes deploying: `deploy-release`.
11. At each boundary between plays, call `checkpoint-and-resume` for its boundary guide: continue, subagent, clear, handoff or compact.
12. Before the final report, run `workspace status` (via `node ~/.engineering-system/bin/workspace status` or `node scripts/workspace.mjs status`). Run `workspace sweep` first without `--apply`; apply it only for clean merged worktrees and merged branches. Leave dirty, unmerged, stashed or `.agent-work` items and name them in the report.

## Rules
- Default: run every play through, stopping only where the ask-first list says. `step`: after each play give a two-line status and wait for the owner to say continue.
- Headless (no person in the session): at any gate, write the decision brief into the PR body or the report and end the run there.
- Skip a step only with a one-line reason under Decisions.
- The ask-first list in the rules page still applies at every step.

## Done when
- Each step for the tier has a skill call or a logged skip, and the report follows the rules page.

## Next
Report to the owner.
