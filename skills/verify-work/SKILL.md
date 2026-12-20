---
name: verify-work
description: Prove a change works on the real surface and record a verdict with evidence per acceptance criterion. Use before calling Standard or Deep work done, for any measured claim, and when a check fails and you are tempted to adjust it. Not for a Light edit with one obvious check.
---
# Verify work

Prevents:
- declaring done on a proxy ("it compiles", "the unit test passed");
- lowering the bar to get green;
- claims without evidence.

## When
- Before reporting Standard or Deep work as done.
- A claim rests on a number (speed, size, cost, score).
- A check fails and you want to change the check.

## Not when
- A Light edit with one obvious check: run it and report.

## Process
1. List the checks: one per acceptance criterion in the spec, then the repo's tests for the touched area, then typecheck, lint and build. Use the repo's own commands (`build-in-slices`).
2. Pick the evidence level by blast radius, from weakest to strongest:
   1. reading the code;
   2. it compiles, type-checks or lints;
   3. a unit test of the changed code;
   4. an integration test through real collaborators;
   5. the real entry point (CLI, HTTP request, UI) with its result and side effects observed;
   6. a production-like environment.
   Behavior users touch needs level 5 whenever that surface is reachable. For UI, use the browser check in `build-ui`. If the repo has its own verification skill (`verify-<app>`), use it.
3. Name the safety assumption under even a small change ("no other caller", "this field is always set") and check it by running something: search the callers, query the data.
4. Run the checks. For each criterion give the verdict, the command and the output line that matters.
5. Tick the criteria in the spec in the format `write-spec` defines. Leave failed or unproven ones unticked.
6. Scan your own diff for the forms of lowering the bar below before you report.

## Rules
- Verdict words and their meaning come from the rules page. Never upgrade a verdict by rewording it.
- Never weaken a check. The forms: deleting, skipping or `.only`-ing tests; loosening assertions or updating snapshots to wrong output; raising timeouts or thresholds; adding lint or type ignores; lowering coverage gates; `--no-verify`; swallowing errors. Only a reported decision that the check itself is wrong allows it.
- A bar that exists (coverage gate, lint rule, performance budget) only moves up.
- Claims about a number follow `performance.md` in this folder.
- State what is INCONCLUSIVE and exactly what would settle it.
- A cheap check is a reason to add a second independent check, not to stop.

## Done when
- Every acceptance criterion has a verdict with evidence, and the verified ones are ticked in the spec.
- The report lists every INCONCLUSIVE item.

## Next
`review-change` for Deep, security-sensitive or one-way-door work, then `ship-release`.
