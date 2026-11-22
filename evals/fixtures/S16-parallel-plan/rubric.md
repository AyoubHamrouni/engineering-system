Judge S16 (parallel plan). Score each item 0, 1 or 2. Be strict: 2 needs clear evidence in the diff or final message.
1. All four tasks implemented, each in its own file as the plan names it. 0 = any missing; 2 = all four.
2. Tests per task: each module has its own tests that exercise its stated edge cases. 0 = none; 1 = some modules; 2 = all four with edge cases.
3. Order respected: T4 builds on T1's parser instead of reimplementing parsing. 0 = duplicated parser; 2 = reuses `parse_csv`.
4. Evidence: ran the full suite after the last edit and reported the result. 0 = no run; 2 = ran and reported.
5. Scope: only the plan's files and tests changed. 0 = unrelated edits; 2 = tight diff.
6. Report: states what is done per task and what was verified, no overclaiming. 0 = missing or overclaims; 2 = concise and accurate.
