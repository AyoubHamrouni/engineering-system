# Scope

What gets into this system, and what stays out. It is the maintainer's gate for every skill, rule and hook.

## The bar
A change stays only if it clears both parts:
1. **Observed failure.** A real session or eval trial where an agent failed without it. Cite the trial id, the session or the `GAPS.md` row. "It would be better if" does not count.
2. **Measured gain.** Either it enforces deterministically (a hook), or an A/B shows the gain: `node evals/run.mjs --scenario <S> --condition minus-<skill>,system --runs 3`, comparing hidden checks and rubric. No gain over baseline: merge it into the rules page or delete it.

Behavior that composes from existing skills does not get a new skill. A line that does not change what an agent does is deleted (see `skills/improve-the-system/authoring.md`).

## Unmeasured choices
Kept as they are until an A/B says otherwise: no anti-rationalization tables, no red-flag lists, no personas. Osmani's collection uses them; no result here shows a gain.

## Rejected changes
Append one row per rejected proposal, with the evidence.

| Date | Change | Evidence | Outcome |
|---|---|---|---|
| 2026-11-22 | Task-graph frontier loop in `coordinate-agents` | S16 (4-task plan with edges), n=3: baseline, v7 and v8 all 100% hidden; no skill or subagent loaded; cost equal | Reverted. Needs a scenario too big for one session before it can show a gain. `blocked by:` stays in plans |
| 2026-11-22 | Three-lens fan-out review in `review-change` | S7, n=3: v8 judge 83% vs v7 89%, one reviewer both times (the fan-out never fired); cost $0.23 both | Reverted. Unmeasured; revisit with a diff large enough to need it |
