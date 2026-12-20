---
name: plan-devex-review
description: Review a plan, spec or product direction through a developer-experience lens — time-to-hello-world, friction points, persona traces, and where the magic moments are or should be. Use on developer tools, APIs, SDKs, CLIs, docs plans, or any product whose user is a developer. Not for end-user UX review (plan-design-review) or live DX audits of a shipped product (use devex-review).
---
# Plan DevEx Review

Prevents:
- developer tools designed by people who already know the tool;
- plans that optimize features while ignoring the first five minutes;
- DX feedback that is anecdote, not traced through a persona.

DevEx is measured in **time and friction**, not feature count. The review traces real journeys.

## Phase 1: Identify the developer personas

Name the 2–3 developer types the plan serves. Typical set:

- **Newcomer** — zero context, evaluating whether to try this at all. Judges in minutes.
- **Daily user** — integrates into an existing workflow; judges in hours/days.
- **Power user / integrator** — embeds it in systems; judges in weeks, cares about edge cases, auth, limits.

If the plan doesn't say who it's for, that's finding #1.

## Phase 2: Trace the journeys

For each persona, walk the critical journey the plan enables:

1. **Discovery → install/auth** — how many steps, how many decisions, what's the first error they'll hit?
2. **First success** — what's the shortest path to "it worked"? Count the steps and the concepts required.
3. **Daily loop** — the repeated action: how many commands/calls, what context must they hold?
4. **Escape hatches** — debugging, docs, error messages, escape from lock-in.

For each step record: steps, decisions required, likely failure point, and whether the plan addresses it. Mark every step the plan is silent on as a gap.

## Phase 3: Score DX dimensions

Rate 0–10 with "what a 10 looks like" anchors:

| Dimension | Anchor for 10 |
|---|---|
| TTHW | Newcomer reaches first success in <5 min with one copy-paste |
| Concept load | Core concept fits in one sentence a newcomer repeats back |
| Error quality | Every failure tells you what happened + how to fix it |
| Escape/debuggability | Logs, dry-run, verbose mode exist for the painful paths |
| Docs-at-point-of-need | Error messages and CLI help link to the right doc |
| Upgrade/migration path | Versioned, documented, non-breaking by default |

## Phase 4: Report

```markdown
# DevEx review — {plan}
## Personas traced
## Journey traces      (per persona: steps, decisions, failure points, plan coverage)
## Scores             (dimension → score → anchor → gap → smallest fix)
## Magical moments    (where delight is possible; is the plan aiming at them?)
## Top 3 friction fixes (ranked by impact on TTHW)
## Verdict            (SHIP / FIX-FIRST + gating dimensions)
```

## Rules

- Trace, don't survey. "Developers like simple APIs" is not a finding; "the newcomer hits an auth wall at step 3 with no documented recovery" is.
- The newcomer's first 5 minutes outweigh the power user's month — weight friction at the top of the funnel.
- If the plan adds a feature but no journey uses it, flag it as speculative surface area.
