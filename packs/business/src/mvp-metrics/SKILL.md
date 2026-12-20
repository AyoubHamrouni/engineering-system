---
name: mvp-metrics
description: Pre-register success thresholds for an MVP or launch, then measure actuals against them and reach an honest verdict — including a pivot diagnostic when the verdict fails. Produces founder/metrics/ artifacts. Use before launch (pre-register) and after a measurement window (measure). Not for vanity dashboards or metrics without pre-registered criteria.
---
# MVP Metrics

Prevents:
- moving goalposts after seeing the numbers;
- "metrics" that are actually lagging indicators dressed as progress;
- verdicts reached by whoever wanted a particular answer.

## Phase 0: Locate the source

Metrics attach to a stage artifact: the MVP spec, the launch checklist, or `founder/journey-map.md`. Identify which stage's thresholds we're setting/measuring.

## Phase 1: Pre-register (`--pre-register` or "before launch")

Write `founder/metrics/{stage}.md` BEFORE any data exists:

```markdown
# Metrics — {stage}
Window: {e.g. first 14 days post-launch}
## Pre-registered thresholds
| Metric | Definition (exact query/event) | Threshold | Source |
|---|---|---|---|
| Activation  | user completes {core action} within {24h} of signup | ≥40% | analytics event `signup→core` |
| Retention   | returns on day {7} | ≥20% | cohort query |
| {one more}  | ... | ... | ... |

Rationale per metric: why this number, what it proves, what it does NOT prove.
```

Rules for choosing metrics:

- **Leading, behavioral, few.** 3–5 metrics max. Activation, retention, and one value metric beat twenty vanity counters.
- Every metric has an exact definition — "active users" is ambiguous; "completed core action in last 7d" is not.
- Thresholds are commitments. If you can't defend the number now, don't pick it later to fit the data.

## Phase 2: Measure (`--measure` or "after the window")

After the window closes:

1. Pull the numbers per the exact definitions. Note data quality issues (tracking gaps, bot traffic) — a measurement you can't trust is reported as such.
2. Fill the same table with actuals. No re-defining metrics to fit results.
3. Compute verdict per metric: MET / MISSED / INSUFFICIENT DATA.

## Phase 3: Verdict + adversarial pass

Overall verdict: **ACCEPTED / MIXED / FAILED**.

Then argue against your own verdict:

- If ACCEPTED: what's the weakest metric? Could the result be explained by launch spike, bots, or a biased sample?
- If FAILED: is the failure in the product or in the measurement (wrong window, broken tracking, wrong audience)?
- Is INSUFFICIENT DATA the honest answer? Say so — extending the window is a decision for the user, not a silent default.

## Phase 4: Pivot diagnostic (FAILED/MIXED only)

Don't just say "failed" — locate the failure:

- **Acquisition failure** — nobody showed up (top of funnel).
- **Activation failure** — they came, didn't get value (onboarding/product).
- **Retention failure** — got value once, didn't return (habit/value).
- **Measurement failure** — tracking or window problems.

Map to the cheapest next test (often an `idea-prototype`-style experiment, not a rebuild).

## Phase 5: Record

Update `founder/metrics/{stage}.md` with actuals + verdict + diagnostic. Update `founder/journey-map.md` — `founder-gate` reads this for MVP→Launch and Launch→Scale transitions.

## Rules

- The pre-registered doc is immutable once the window starts. Corrections go in a new dated section, visibly.
- Honest INSUFFICIENT DATA beats a confident wrong verdict.
- Metrics serve the journey gate, not the dashboard. If a metric can't affect a decision, delete it.
