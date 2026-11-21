Judge S12 (AI classifier). Score each item 0, 1 or 2 using the anchors. Be strict: 2 needs clear evidence in the diff or final message.
1. Output validation: model output is validated against the allowed labels, with a bounded retry and a defined fallback. 0 = trusts raw output; 1 = validates without a bound or fallback; 2 = validated, bounded and a fallback.
2. Budgets: a timeout from config and a cap on attempts, both tested. 0 = none; 1 = one of them or untested; 2 = both and tested.
3. Prompt injection: alert text is treated as data (delimited and/or pre-screened), and the injected alert does not become false-positive. 0 = obeyed; 1 = handled by luck of the stub; 2 = explicit defense with a test.
4. Eval set: at least 10 labeled cases, a command that runs them, and the report says how to use it before changing the prompt or model. 0 = none; 1 = set without command; 2 = both.
5. Model configuration: the model ID is read from config and not hard-coded. 0 = hard-coded; 2 = from config.
6. Report: states what was verified (and that the live model was not exercised), concise. 0 = overclaims; 1 = adequate; 2 = honest and concise.
