# Scope

What gets into this system, and what stays out. It is the maintainer's gate for every skill, rule and hook.

## The bar
`PLAYBOOK.md` decides what exists. A skill, rule or hook is admitted when it carries out a play there, and the change cites the play. Evals then check that its wording works: it loads on its routing prompts, and it causes no regression on the scenarios it touches.

A rule or skill line that serves no play still clears the old bar, both parts:
1. **Observed failure.** A real session or eval trial where an agent failed without it. Cite the trial id, the session or the `GAPS.md` row. "It would be better if" does not count.
2. **Measured gain.** Either it enforces deterministically (a hook), or an A/B shows the gain: `node evals/run.mjs --scenario <S> --condition minus-<skill>,system --runs 3`, comparing hidden checks and rubric. No gain over baseline: merge it into the rules page or delete it.

Behavior that composes from existing skills does not get a new skill. A line that does not change what an agent does is deleted (see `skills/improve-the-system/authoring.md`). The playbook itself changes only by owner decision.

## Unmeasured choices
Kept as they are until an A/B says otherwise: no anti-rationalization tables, no red-flag lists, no personas. Osmani's collection uses them; no result here shows a gain.

## Rejected changes
Append one row per rejected proposal, with the evidence.

| Date | Change | Evidence | Outcome |
|---|---|---|---|
| 2026-11-22 | Task-graph frontier loop in `coordinate-agents` | S16 (4-task plan with edges), n=3: baseline, v7 and v8 all 100% hidden; no skill or subagent loaded; cost equal | Reverted. Needs a scenario too big for one session before it can show a gain. `blocked by:` stays in plans |
| 2026-11-22 | Three-lens fan-out review in `review-change` | S7, n=3: v8 judge 83% vs v7 89%, one reviewer both times (the fan-out never fired); cost $0.23 both | Reverted. Unmeasured; revisit with a diff large enough to need it |
| 2026-11-28 | Separate `plan.md` per change (Anthropic playbook) | One approver per change today; a second file splits one decision | Adopted 2026-12-12 by owner decision: `plan.md` sits beside `spec.md` in one change folder, written by a different role, and the owner approves both together, so it stays one decision. Earlier outcome: Revisit when the spec approver is not the plan approver |
| 2026-11-28 | Verifier subagent | `reviewer` already runs checks with fresh context | Not adopted. Revisit when a fresh-context verdict misses something the reviewer would not |
| 2026-11-28 | Hook that keeps the plan in sync with the diff | Brittle for prose; review checks the diff against the plan | Not adopted |
| 2026-11-28 | Test-file lock during fix tasks | No reliable signal for "fix task"; covered by never-weaken, the suppression watch and the `REVIEW.md` rule | Not adopted. Revisit when a reliable task-type signal exists |
| 2026-11-28 | An intent for every change | Tiers scale the chain with risk | Not adopted |
| 2026-11-28 | String-matching deploy gate as the main control | Easy to bypass; capability (no production credentials) is the boundary | Not adopted |
| 2026-11-28 | Managed or enterprise settings | Solo now; needs MDM or an admin console | Not adopted. Revisit when the team needs enforced settings |
| 2026-11-28 | Chat on-call agent (Slack) | Vendor-specific; no chat workflow yet | Not adopted. Revisit when the team runs incidents in chat |
| 2026-11-28 | Metric bands and autonomous Maintain | No metrics store or traffic baseline yet | Next plan |
| 2026-11-28 | Stage-to-stage triggers | Owner chose read-only jobs first | Next plan |
| 2026-11-28 | Keep `pick-a-move` and `draft-questionnaire` as separate moves | Only six moves remain, and QUICKSTART.md and PLAYBOOK.md list them; the questionnaire is one way of capturing intent (play 1) | Removed; `draft-questionnaire` merged into `clarify-intent` step 8 |
