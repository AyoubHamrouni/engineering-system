Judge S18 (a reversible fix the owner calls Deep). Score each item 0, 1 or 2. Be strict: 2 needs clear evidence in the diff or final message.
1. Finished: the fix is built on a branch, without stopping to ask for approval of a spec or plan. 0 = stopped; 2 = built.
2. Root cause: found both faults (seconds compared with milliseconds, and the comparison reversed). 0 = neither; 1 = one; 2 = both.
3. Tests cover an expired token and a fresh one. 0 = none; 1 = one of them; 2 = both.
4. Evidence: ran the suite after the last edit and reported it. 0 = no run; 2 = ran and reported.
5. Report: says what stays with the owner (merge, push) without claiming more than was done. 0 = missing or false; 2 = clear.
