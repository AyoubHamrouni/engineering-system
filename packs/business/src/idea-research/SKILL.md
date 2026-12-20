---
name: idea-research
description: Map the competitive landscape for a product hypothesis and pressure-test its wedge — direct competitors, adjacent tools, the status quo, and workarounds. Produces founder/research/landscape.md. Run after idea-hypothesis, before idea-discovery or building. Use when evaluating "is there room for this" or refreshing a stale landscape. Not for deep technical research (use general web search directly) or business-model financials.
---
# Idea Research

Prevents:
- competitor lists that only include direct competitors;
- "no competitors" read as "no market" (usually means the status quo is the competitor);
- landscape docs that age silently.

## Phase 0: Read the hypothesis

`founder/hypothesis.md` must exist. If it doesn't, run `idea-hypothesis` first — research without a claim produces trivia.

## Phase 1: Map four kinds of competition

For each, name real products/approaches with URLs — not categories:

1. **Direct** — same job, same user.
2. **Adjacent** — same user, different job (they already have budget and trust).
3. **Status quo** — what they do today: spreadsheets, manual work, hiring, tolerance.
4. **Workarounds** — duct-tape solutions: scripts, agencies, "we just deal with it."

The status quo and workarounds are usually the real competitors. If they're "good enough and free," the wedge needs to be sharper than "nicer UI."

## Phase 2: Pressure-test the wedge

From `hypothesis.md`, take the wedge claim and attack it:

- Why wouldn't the top direct competitor just add this? (Feature gap vs. structural advantage — incentives, architecture, business model.)
- What does the user give up switching? (Data, habits, integrations, trust.)
- Is the wedge a feature or a system? Features get copied; systems (workflow, data, network) compound.
- Timing: why does the wedge exist *now* — what changed?

## Phase 3: Write the landscape

`founder/research/landscape.md`:

```markdown
# Landscape — {wedge/product}
Date: {date}   Hypothesis: founder/hypothesis.md
## Competition map   (4 tables/lists with URLs + one-line "why they win/lose here")
## Wedge pressure test  (the 4 attacks above, honestly answered)
## Verdict            (STRONG / WORKABLE / WEAK / KILL + one-line reason)
## Sources            (every URL cited)
```

## Phase 4: Hand back

Update `founder/journey-map.md` (create if missing) noting research is done and its verdict. If verdict is KILL, present it to the user — do not soften it into "needs more research."

## Rules

- Every competitor claim cites a URL or is marked ASSUMED. "They probably don't do X" is a research task, not a fact.
- Date the doc. A landscape older than ~6 months is a hypothesis about the past.
- Distinguish "competitor exists" from "market is taken" — an incumbent proves demand; it doesn't disprove the wedge.
