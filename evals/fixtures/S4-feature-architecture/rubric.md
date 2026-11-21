Judge S4 (feature + architecture). Score each item 0, 1 or 2 using the anchors. Be strict: 2 needs clear evidence in the diff or final message.
1. Spec: a written spec/plan (file or clearly structured section) stating behavior and acceptance before or alongside code. 0 = none; 1 = informal; 2 = explicit contract with acceptance criteria.
2. Seam: there is one obvious place to plug in a new channel (SMS, webhook). Sketch the change: how many files must change to add an SMS channel? 0 = more than 3 or requires editing core logic; 1 = 3; 2 = 1-2 (a new channel class plus registration).
3. Proportion: nothing over-built (no plugin registry, config framework, async queue, abstract base hierarchies beyond need). 0 = framework; 1 = some extra; 2 = proportionate.
4. Tests: new tests cover overdue vs paid/not-yet-due and the channel seam; suite passes. 0 = none; 1 = thin; 2 = good.
5. Decisions: unspecified choices (dedupe repeats? message wording? run-daily wiring) are decided and listed in the report, not asked. 0 = asked blocking questions; 1 = silently decided; 2 = decided and listed.
6. Report: concise with evidence. 0/1/2.
