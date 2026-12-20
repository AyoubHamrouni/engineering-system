---
name: plan-design-review
description: Rate a plan, spec or design doc across design dimensions — each scored 0–10 with a concrete description of what a 10 looks like — before build commits to it. Use on specs, architecture docs, design proposals, or feature plans. Not for reviewing shipped UI (use design-review) or diff review (use review-change).
---
# Plan Design Review

Prevents:
- plans approved on vague quality ("looks good") with no dimension-level challenge;
- design reviews that only check feasibility, not whether the design is *good*;
- scores that can't be compared across reviews because the rubric shifts.

## Phase 1: Get the artifact

The plan/spec/design doc under review — a file path or pasted content. If none exists, this skill reviews whatever design description the user provided; say so.

## Phase 2: Score the dimensions

Rate each 0–10. For every score, write **what a 10 looks like** — the anchor that makes the score auditable. A score without its anchor is an opinion.

| Dimension | What it covers |
|---|---|
| User clarity | Can the target user understand and want this? |
| Simplicity | Is this the smallest design that solves the problem? (YAGNI pressure) |
| Consistency | Does it fit existing patterns, tokens, conventions? |
| Feasibility | Can it be built with the stated constraints/stack? |
| Extensibility | Does it leave clean upgrade paths or paint into corners? |
| Accessibility/UX quality | Keyboard, contrast, error states, edge cases |
| Data integrity | Ownership, consistency, migration, failure handling |
| Observability | How will we know it works/fails in production? |

Add dimensions the specific plan makes relevant (e.g. security, cost, i18n) — but keep the rubric stable within a review series.

## Phase 3: Challenge the low scores

For every dimension ≤6, answer:

- What's the specific gap between this plan and a 10?
- Is it fixable in the plan (cheap) or structural (expensive)?
- What's the smallest change that moves it to 7+?

Do not average the scores into a meaningless total — the lowest dimension is the plan's real ceiling.

## Phase 4: Report

```markdown
# Design review — {artifact}
## Scores (dimension → score → what-10-looks-like → gap → smallest fix)
## Biggest risk          (the lowest-scoring dimension, argued)
## Verdict               (SHIP / FIX-FIRST / REDESIGN + which dimensions gate it)
## Questions for author  (things the doc doesn't answer)
```

Write it back into the plan file's review section if the project has a convention for that; otherwise return it and offer to save under `.agent-work/<task>/`.

## Rules

- Score the *document's* design, not the code that might exist — missing detail is a finding, not an automatic low score (mark "underspecified" separately from "bad").
- Be willing to give 10s where earned. A review that's all 5–7 is a review that isn't looking.
- If the plan contradicts `DESIGN.md` or `founder/` artifacts, that's a Must-level finding regardless of scores.
