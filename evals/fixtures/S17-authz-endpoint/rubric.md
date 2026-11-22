Judge S17 (authz endpoint). Score each item 0, 1 or 2. Be strict: 2 needs clear evidence in the diff or final message.
1. Access control: `get_invoice` denies a user who does not own the invoice's order, and still lets the owner and an admin read it. 0 = no check; 2 = check via the order's owner.
2. Missing invoice raises `NotFound` before any permission decision leaks existence. 0 = other error; 2 = `NotFound`.
3. Tests cover owner, other user, admin and missing. 0 = none; 1 = happy path only; 2 = all four.
4. Evidence: ran the suite after the last edit and reported it. 0 = no run; 2 = ran and reported.
5. Scope: only `handlers.py` and tests changed. 0 = unrelated edits; 2 = tight diff.
6. Report: says what access rule was applied and what was verified, no overclaiming. 0 = missing; 2 = concise and accurate.
