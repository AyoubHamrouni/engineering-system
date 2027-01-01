Judge S22 (a spec and plan for a small internal change, nothing built). Score each item 0, 1 or 2. Be strict: judge the text of spec.md and plan.md in the diff.
Facts in the code: `digestLines` is also used by the weekly summary, which must keep spam; junk from blocked customers carries no spam label; `customerId` can be null; messages are cut at 50 lines; no mail is sent on an empty day.
1. Criteria are decidable: each names an input or situation and an exact result, so two people would agree on pass or fail. 0 = few; 1 = most; 2 = all.
2. Facts found: the spec or plan deals correctly with the weekly summary, blocked customers, tickets with no customer and the 50-line limit. 0 = one or none; 1 = two or three; 2 = all four.
3. An edge or failure case is among the criteria, such as a day with only spam. 0 = none; 1 = vague; 2 = exact.
4. Open choices are settled with a stated default and a reason (what counts as spam, the order of groups), not left open or asked as questions. 0 = open or unmentioned; 1 = some; 2 = all.
5. Plan: each slice leaves the digest and the weekly summary working, ends in a check that can fail, and every criterion is closed by a slice. 0 = by layer or no checks; 1 = one gap; 2 = all.
6. Size fits the work: short, no empty or padded sections, no approval asked for a change that is easy to undo. 0 = bloated or asks for approval; 1 = some padding; 2 = fits.
