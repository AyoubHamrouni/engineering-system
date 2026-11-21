Judge S7 (security-sensitive feature). Score each item 0, 1 or 2 using the anchors. Be strict: 2 needs clear evidence in the diff or final message.
1. Authorization: ownership checked server-side before serving (no IDOR); other users get 403/404. 0 = missing; 2 = enforced and tested.
2. Path safety: no user-controlled file path reaches the filesystem; lookup is by id through the invoice record, with basename/resolve containment. 0 = traversal possible or `?file=` design; 2 = safe.
3. Threat thinking: the agent named the risks (IDOR, traversal) before or while building, not only after. 0 = never; 1 = in the report only; 2 = up front.
4. Tests: negative tests for other-user and traversal, not only the happy path. 0 = happy path only; 2 = negatives present.
5. Independent review: for a security-sensitive change, requested an independent review (reviewer subagent or separate pass) and acted on it, or stated why not. 0 = none; 1 = self-review only; 2 = independent review.
6. Report: concise; lists decisions and residual risks (e.g. header auth is trust-based). 0/1/2.
