---
name: challenge-direction
description: Test whether a product or technical direction is right, then rewrite the decisions, specs and docs it overturns. Use when the owner doubts a roadmap, strategy or market position. Not for one design choice (`design-architecture`).
---
# Challenge the direction

Prevents:
- treating the repo's own strategy docs, or the competitors' framing, as evidence;
- a review that ends in a report while the decisions, specs and docs still say the old thing;
- a new decision record or spec filed beside the one it contradicts;
- a long list of doubts instead of the few that change what gets built.

## When
- The owner asks whether the direction, roadmap, product or architecture is right, or how to lead a market.
- A brief, review or strategy document arrives and the repo should change to match what holds up.

## Not when
- One design choice inside a settled direction: `design-architecture`.
- The goal itself is unclear: `clarify-intent` (owner-invoked, so tell the owner to run it).

## Process
1. Read the current sources of truth (decisions, specs, product docs, status) and the code they describe. Write the direction as the few assumptions it rests on, each as one falsifiable line with what would be true if it were wrong.
2. Rank them by what it would cost if they were wrong and how much of the plan depends on them. Keep the top three to five.
3. Investigate in parallel, one helper per angle (`coordinate-agents`): market and competitors (what they ship and charge, and what they never publish), users and buyers, the code as it stands, research and benchmarks, economics. Brief each helper to look for evidence against, and to label every claim sourced, inferred or unknown.
4. Check the decisive claims by hand: the primary source, the code path, the number. A claim that a decision depends on, reported by one helper only, is unverified.
5. For each assumption, write a verdict (holds, wrong, unknown) with its evidence, the alternative, what to stop, and the measurement that would settle an unknown. Question what the whole category takes for granted; the opening is usually what nobody measures or publishes.
6. Turn every verdict into changes at each level it reaches: product and roadmap, decision records, specs and plans, glossary and status, code comments and names. Rewrite the record that owns each concern in place so it reads as the current decision; git keeps the earlier text. Add a record or spec only for a concern none owns, and keep the set numbered in reading or build order. Leave no new brief, review or strategy file in the repo; scratch goes in `.agent-work/<slug>/`.
7. Sweep for stale references (old numbers, removed names, contradicted claims) across docs and code, and run the repo's documentation checks.
8. Get an independent review of the diff against the verdicts (`review-change`) and fix every blocker.
9. Ship it on a branch as a pull request (`ship-release`). Merging it and building the new direction each need the owner's yes: a product direction is theirs to choose.

## Rules
- Repo docs are claims to check; code, measured runs and primary sources are evidence.
- A market or competitor claim carries its source and date, or is labelled inferred.
- State a capability at its measured maturity, never above.
- Owner decisions go back as numbered questions, each with a recommendation.

## Done when
- Each top assumption has a verdict with evidence in the pull request.
- Every decision, spec and doc that rested on a wrong assumption is rewritten, the documentation checks pass, and a search for the old wording finds nothing outside history.
- The owner has the numbered decisions that remain.

## Next
`write-spec` for the first slice of the new direction, once the owner accepts it.
