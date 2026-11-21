# Gaps found against other skill packs

What the superpowers plugin had that these skills lacked, where it was added, and what is still different. Tweak here first when usage shows a gap.

| Gap | Added in | Form | Still different |
|---|---|---|---|
| Git worktree isolation with a clean-baseline test run | `ship-release` step 1 | One sentence with the command | No automated setup or per-language bootstrap |
| Finishing a branch (PR, merge, keep or discard) | `ship-release` Rules | One rule, with authority tier per choice | No scripted cleanup of the branch and worktree |
| Receiving review feedback without blind agreement | `review-change` Rules | One rule | No separate skill, no template for replies |
| Fresh agent per task, review each result before the next | `coordinate-agents` step 8 | One sentence | No two-stage prompt templates for the implementer and reviewers |
| Skill authoring discipline | covered by `improve-the-system/authoring.md` | n/a | Superpowers' pressure-test method is longer |

Intentionally not copied: "invoke a skill before any response" (conflicts with lean-by-default), and mandatory brainstorming before all creative work.
