---
name: debug-root-cause
description: Find and fix the root cause of a bug, failing test, crash, flaky behavior, regression or incident. Use for any defect or unexpected behavior, even when the cause looks obvious or the error is pasted inline.
---
# Debug to the root cause

Prevents:
- fixing before reproducing;
- patching the symptom;
- hypothesis churn.

## When
- Any defect, failing test, crash, flaky test, regression or incident.

## Process
1. **Get a failing signal first.** Before forming a theory, get one fast command or procedure that shows the bug and that you can rerun. In order of preference:
   1. an existing failing test;
   2. a new minimal test at the nearest seam;
   3. a script that drives the real entry point;
   4. replayed captured input or logs;
   5. a loop that catches flakiness (report the failure rate over N runs);
   6. an instrumented build.
   Cannot reproduce? Say why, collect the evidence that exists (logs, traces, versions, recent changes), label every theory as a hypothesis, and never report that fix as VERIFIED.
2. **Narrow it down.** List 2 or 3 falsifiable hypotheses that each explain all the evidence, each with the observation that would rule it out. Run the check that eliminates the most first. Prefer observation to reasoning: temporary logs tagged `DBG-<slug>`, assertions on intermediate state, a debugger.
3. **Bisect** when you know a good state: `git bisect run <repro>`, or bisect inputs, config or data.
4. Read the actual error and the code it points to. Question the premise too: is the code you are editing the code that runs, and is the input what you think it is?
5. **Fix at the origin.** Trace the bad value back to where it first went wrong. A downstream guard counts only when that state can legitimately occur. Make the smallest change the evidence justifies, and revert any change made for a refuted hypothesis. Look for the same flawed assumption elsewhere: fix it if in scope, otherwise report it.
6. **Prove it.** Show the reproduction failing before the fix and passing after. Keep it as a regression test at the seam where the bug lives; a test that also passed before the fix proves nothing (`build-in-slices`). Run the surrounding suite.
7. Remove debug markers and confirm with `grep -rn "DBG-<slug>"`.

## Rules
- Repeated failures follow "When things go wrong" in the rules page.

## Done when
- The report follows the rules page and includes the symptom, the root cause in 1 or 2 sentences, the before and after output, and the regression test or why there is none.

## Next
`verify-work`.
