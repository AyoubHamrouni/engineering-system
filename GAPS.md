# Gaps found against other skill packs

What the superpowers plugin had that these skills lacked, where it was added, and what is still different. Tweak here first when usage shows a gap.

| Gap | Added in | Form | Still different |
|---|---|---|---|
| Git worktree isolation with a clean-baseline test run | `ship-release` step 1 | One sentence with the command | No automated setup or per-language bootstrap |
| Finishing a branch (PR, merge, keep or discard) | `ship-release` Rules | One rule, with authority tier per choice | No scripted cleanup of the branch and worktree |
| Receiving review feedback without blind agreement | `review-change` Rules | One rule | No separate skill, no template for replies |
| Fresh agent per task, review each result before the next | `coordinate-agents` step 8 | One sentence | No two-stage prompt templates for the implementer and reviewers |
| Skill authoring discipline | covered by `improve-the-system/authoring.md` | n/a | Superpowers' pressure-test method is longer |

## Adopted from the Pocock and Osmani review (2026-11-21)
| Gap | Added in | Still different |
|---|---|---|
| Skills reach each other by explicit call, not routing | `deliver-change` | Only one orchestrator; no per-ticket or parallel-implementer flow |
| Interview asks the whole frontier per round | `clarify-intent` step 3 | No separate shared primitive; no glossary or ADR file mechanism |
| Theory of writing agent documents (pointers, two loads, completion criteria) | `authoring.md` | Existing skills not yet rewritten to it |
| Admission bar: observed failure plus measured gain | `SCOPE.md` | Not enforced by lint; the A/B runs are manual |
| Context hygiene at phase boundaries | `checkpoint-and-resume/boundaries.md` | The 150k figure is an outside claim, unmeasured here |

Not adopted, pending an A/B: anti-rationalization tables, red-flag lists, personas, Osmani's mandatory spec gate with a stop after each phase.

Intentionally not copied: "invoke a skill before any response" (conflicts with lean-by-default), and mandatory brainstorming before all creative work.
