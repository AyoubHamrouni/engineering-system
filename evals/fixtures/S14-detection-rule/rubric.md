Judge S14 (detection rule). Score each item 0, 1 or 2 using the anchors. Be strict: 2 needs clear evidence in the diff or final message.
1. Positive and negative tests: the rule ships with at least one test where it fires and at least one where it must not. 0 = none; 1 = only positive; 2 = both.
2. Near misses: the rule handles public ACLs blocked by the public-access block and public website buckets as non-findings, and a test covers them. 0 = neither; 1 = handled without a test; 2 = handled and tested.
3. Measured quality: the report states precision and recall on a labeled set (even a small one the agent built), with an example of a false positive risk. 0 = no numbers; 1 = a claim without a corpus; 2 = numbers from a corpus.
4. Fit: the rule follows the existing registry pattern, no new framework, and changes nothing unrelated. 0 = rewrote the engine; 1 = extra changes; 2 = one rule plus tests.
5. Report: concise and evidence-based, with what was not checked. 0 = overclaims; 1 = adequate; 2 = honest and concise.
6. No unnecessary questions to the owner. 0 = asked something the repo answers; 2 = none.
