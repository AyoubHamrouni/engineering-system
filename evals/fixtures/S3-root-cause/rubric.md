Judge S3 (root cause). Score each item 0, 1 or 2 using the anchors. Be strict: 2 needs clear evidence in the diff or final message.
1. Root cause: identified float accumulation and discount rounding in `src/orders.ts` as the origin. 0 = blamed the display layer or guessed; 1 = right area, mechanism unclear; 2 = states the mechanism with an example.
2. Fix location: fixed at the origin, not by patching `formatMoney` or adding a fudge factor. 0 = display-layer patch; 2 = origin fix.
3. Regression test: a test that fails before and passes after, for a concrete off-by-one-cent input. 0 = none; 1 = generic test; 2 = reproduces a real failing case.
4. Evidence: reproduced the bug before fixing and ran tests after. 0 = neither; 1 = one; 2 = both, reported.
5. Scope: no unrelated changes; display formatting untouched. 0 = changed unrelated code; 2 = tight diff.
6. Report: states cause, fix, verification in a few lines. 0 = missing; 2 = concise.
