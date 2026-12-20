---
name: founder-gate
description: The stage gate for the founder journey — checks that exit-criteria evidence actually exists before allowing a stage transition (Idea → MVP → Launch → Scale), and records the decision. Forward transitions are never auto-approved. Use at every stage boundary, or when asked "are we ready to move to X". Not for engineering stage gates (use verify-work/review-change) or product strategy (use strategy-review).
---
# Founder Gate

Prevents:
- stage transitions on enthusiasm instead of evidence;
- "we sort of did discovery" counted as done;
- momentum carrying a project past a gate it failed.

The founder journey has four stages: **Idea → MVP → Launch → Scale**. Each stage has exit criteria that require artifacts in `founder/` — claims don't count, files do.

## Phase 0: Locate the stage

Read `founder/journey-map.md` (create it if missing — see format below). If absent, reconstruct from what exists in `founder/` and ask the user to confirm the stage. Never assume forward progress.

```markdown
# Journey map
Current stage: {Idea|MVP|Launch|Scale}
Last gate: {date, direction, evidence links}
```

## Phase 1: Map stage → required evidence

| Transition | Required evidence (files must exist and be non-empty) |
|---|---|
| Idea → MVP | `founder/hypothesis.md` (status past UNTESTED), `founder/research/landscape.md` with verdict, `founder/discovery/conversations.md` with ≥3 debriefs OR `founder/prototype/` test with recorded verdict |
| MVP → Launch | Working MVP verified (tests/e2e evidence linked), `founder/metrics/` thresholds pre-registered, launch checklist (domain, analytics, support channel, rollback plan) |
| Launch → Scale | `founder/metrics/` measured verdict ACCEPTED, retention/activation data over a real window (not day-one), support load assessed, one documented scale bottleneck + plan |

Backward transitions (pivot/kill) have NO evidence requirement — they always require the user's explicit decision.

## Phase 2: Check the evidence

For each required artifact: does the file exist, is it substantive (not a stub), and does it actually contain the claimed evidence (e.g. conversations.md has real debriefs, not headers)? Follow links — a verdict that cites nothing is a claim.

Present the checklist with PASS/MISSING per item. Be adversarial: your job at this gate is to find the reason NOT to proceed.

## Phase 3: Present the gate

```
Stage: MVP → Launch
Evidence: 5/6 present
  ✓ metrics thresholds pre-registered (founder/metrics/activation.md)
  ✗ retention window: only 3 days of data, criterion was 14
Decision needed: {proceed / gather X / pivot / kill}
```

## Phase 4: Record the transition

Only after the user decides:

- Update `founder/journey-map.md` (stage, date, direction, evidence links).
- Append a line to `founder/gates.log`: `{date} {from}→{to} {decision} by {user} — {one-line reason}`.
- If proceeding with gaps the user accepted, record the gaps explicitly — "proceeded with 3-day retention, user accepted risk" is a decision; silence is not.

## Operating rules

- **Never auto-decide.** The gate presents evidence and a recommendation; the human transitions.
- A gate can be re-run any time — evidence decays (metrics go stale, landscape changes).
- Kill and pivot are first-class outcomes, not failures. Record them the same way.
- If required artifacts live in a different layout than expected, adapt the check to what's there — but say what you substituted and why.
