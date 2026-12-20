---
name: strategy-review
description: Stress-test a product or company direction — find the 10-star version of the idea, challenge every premise, and reach an expansion / selective-expansion / reduction / hold verdict. Use when direction, roadmap or strategy feels off, when comparing strategic options, or periodically on a live product. Not for code-level reviews (review-change) or spec reviews (review-design) or early-stage idea validation (the idea-* skills).
---
# Strategy Review

Prevents:
- incremental thinking that optimizes a flawed premise;
- strategy docs that restate the roadmap instead of challenging it;
- "more features" as the default answer to every strategic question.

## Phase 1: Frame the strategic question

Write it in one sentence: "Should we {do X} given {constraints/Y} to achieve {goal/Z}?" If the user gave a direction ("should we add AI to everything"), that's the question — your job is to challenge it, not decorate it.

Gather inputs: current product state, roadmap, metrics if they exist (`founder/metrics/`, analytics), competitive position (reuse `founder/research/landscape.md` if fresh).

## Phase 2: Find the 10-star product

Before judging the proposed direction, ask: **what would the undeniable version of this look like?**

- Describe the product 10x better for the core user — not 10% more features.
- What would make users say "I can't believe this exists"? Work backward from that.
- Is the proposed direction on the path to that, or a detour that feels productive?

This is the review's north star: every subsequent challenge is "does this move us toward or away from the 10-star version?"

## Phase 3: Challenge the premises

List every load-bearing assumption in the current direction or proposal. For each:

- What evidence supports it? (data, customer words, founder belief — label which)
- What would it cost to be wrong?
- What's the cheapest disconfirming test?

Premises worth hunting: "users want X" (vs. tolerate it), "competitor Y can't respond" (vs. hasn't yet), "this market is big enough" (vs. the beachhead is).

## Phase 4: Verdict

One of four, with the reasoning that forces it:

- **EXPANSION** — evidence supports going bigger; name what to expand into.
- **SELECTIVE EXPANSION** — expand in named areas only; name what to explicitly NOT do.
- **REDUCTION** — the direction is overreach; name the smaller bet that keeps the valuable core.
- **HOLD** — current path is right; name what evidence would change that.

## Phase 5: Write the review

`founder/strategy/{date}-review.md` (or `docs/strategy/` if the repo has a convention):

```markdown
# Strategy review — {date}
## The question
## The 10-star version        (the north star)
## Premise challenges        (assumption → evidence → cost of wrong → test)
## Verdict                   (one of four + forcing reasoning)
## What changes              (concrete: roadmap items killed/added/re-sequenced)
## What would change our mind (falsifiers, pre-registered)
```

Update `founder/journey-map.md` if the verdict affects stage.

## Rules

- A review that agrees with everything is a summary, not a review. If you genuinely find no challenge, say what you checked and why it survived — don't manufacture disagreement.
- Distinguish reversible from irreversible bets; challenge the irreversible ones hardest.
- Strategy ≠ roadmap. If the output is a feature list, you skipped Phase 2.
