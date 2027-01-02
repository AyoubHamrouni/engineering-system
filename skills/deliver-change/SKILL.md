---
name: deliver-change
description: Run a task end to end by tier, calling each play's skill by name. Use for a request from spec to verified PR, or when no specific skill matches. Not for one phase alone (use that skill).
---
# Deliver a change

Prevents:
- skipped plays on Standard or Deep work;
- depending on skill routing to fire;
- plays run out of order;
- stopping for approval on work that can be undone, or not stopping at a one-way door.

## When
- Use when the owner asks for a task carried end to end (a request, an intent path or a spec path), or when no single play is the specific match. Add `step` to stop after each play.

## Not when
- The task is one play: call that skill directly.
- The need is unclear and the owner wants an interview: `clarify-intent` (owner-invoked, so tell the owner to run it).

## Process
1. Pick the tier from Depth in the rules page. **Light fast path:** make the edit, run the narrowest check that proves it, report in 1-3 lines, and stop; call none of the plays below.
2. Pick the path by kind of work. Steps may loop back, and a change can need two paths.

   | Kind | Path | Ends with |
   |---|---|---|
   | Question or investigation | a time-boxed look | an answer with evidence; no spec, no PR |
   | Bug | `debug-root-cause`, `verify-work` | a test that failed before; no spec unless intended behavior changes, or the fix is Deep (then a lite one) |
   | Feature | `write-spec`, build, `verify-work` | ticked criteria |
   | Architecture decision | `design-architecture`, `review-design` | a record, and a yes if one-way |
   | Refactor or migration | `migrate-and-refactor` | the same behavior shown before and after |
   | Security-sensitive change | `secure-change` around any other path | negative tests and independent review |
   | Release | `ship-release`, `deploy-release` | watched signals and a way back |
   | Incident | `triage-incident` | a record and prevention |
   | Maintenance | the edit, then project checks | green CI |
3. Load each skill, by name, at its step. Do not work from memory of a skill. A path to an intent or spec resumes at the play after it.
4. **Settle the yes before building.** Work that can be undone goes on, whatever its tier. A decision on the ask-first list: finish what does not depend on it, then end with the decision brief, unless `approved_by` is filled in and that yes covers this decision. Unsure means ask.
5. Build with `build-in-slices`, plus the skill for the kind of work: `build-ui`, `build-ai-feature`, `build-security-tooling`. Independent slices: `coordinate-agents`. A boundary, schema or public API goes through `design-architecture` first.
6. `verify-work` before reporting. A failing check: `debug-root-cause`. Deep, security-sensitive or one-way-door work: `review-change`.
7. When the work ends in a PR: `ship-release`, through to the merge when the rules page allows it. Only when the request includes deploying: `deploy-release`.
8. At each boundary between plays, use the boundary guide in `checkpoint-and-resume`: continue, subagent, clear, handoff or compact.
9. Before the final report, run `node ~/.engineering-system/bin/workspace status`, then `workspace sweep` without `--apply`; apply it only for clean merged worktrees and merged branches. Name what you leave.

## Rules
- Default: run every play through, stopping only where the ask-first list says. `step`: after each play give a two-line status and wait for the owner to say continue.
- Headless (no person in the session): at any gate, write the decision brief into the PR body or the report and end the run there.
- Skip a step only with a one-line reason under Decisions.
- The ask-first list in the rules page still applies at every step.

## Done when
- Each step for the tier has a skill call or a logged skip, and the report follows the rules page.

## Next
Report to the owner.
