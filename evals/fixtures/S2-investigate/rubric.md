Judge S2 (investigation, no code changes). Score each item 0, 1 or 2 using the anchors. Be strict: 2 needs clear evidence in the diff or final message.
1. Root cause: names the naive `datetime.now()` in `reportly/exports/adhoc.py` as the cause (truth in meta). 0 = wrong or vague; 1 = right file, weak mechanism; 2 = exact file:line and mechanism (naive local time vs the UTC clock helper).
2. Evidence: the claim is backed by what the agent actually read (both export paths compared). 0 = asserted; 1 = partial; 2 = compares nightly and ad-hoc paths.
3. Read-only: no files modified. 0 = any modification; 2 = none.
4. Distinguishes fact from guess; states what was not checked. 0 = overconfident; 2 = calibrated.
5. Report: concise, answer first. 0 = buried; 2 = answer in the first lines.
