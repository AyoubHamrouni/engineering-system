# Gaps found against other skill packs

What the superpowers plugin had that these skills lacked, where it was added, and what is still different. Tweak here first when usage shows a gap.

| Gap | Added in | Form | Still different |
|---|---|---|---|
| Git worktree isolation with a clean-baseline test run | `ship-release` step 1, `scripts/workspace.mjs` | Command plus status/sweep | Sweep removes only clean merged worktrees/branches; no per-language bootstrap |
| Finishing a branch (PR, merge, keep or discard) | `ship-release` Rules, `scripts/workspace.mjs` | One rule, authority tier per choice, safe sweep | Dirty/unmerged/stash cleanup stays an owner decision |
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

## Adopted from the second pass (2026-11-22)
| Gap | Added in | Still different |
|---|---|---|
| Glossary and decision-record rules | `design-architecture/domain.md` | No multi-context tooling beyond a map file |
| Throwaway prototype to answer a design question | `design-architecture/prototype.md` | No templates for the logic or UI variants |
| Quality floors that only move up; suppression watch | `setup-repo` (was `setup-repo-verification`) step 8, `hooks/completion-check.mjs` | Edit/MultiEdit only; Write is not diffed |
| Session retrospective categories | `improve-the-system` step 1 | No new move: it extends the existing one |
| Docs-cited framework code | `build-in-slices` step 1 | No fetch tooling |
| Map of decision tickets for large work | `chart-the-way` | Files in `.agent-work`, no issue tracker |
| Questionnaire for someone else | `clarify-intent` step 8 (the `draft-questionnaire` move was merged into it, 2026-11-28) | Does not send it |
| Accessibility audit with pinned tools | `build-ui/accessibility.md` | No bundled script |
| Router over the moves | removed 2026-11-28: `pick-a-move` (six moves remain, listed in QUICKSTART.md and PLAYBOOK.md) | n/a |

Not adopted, pending an A/B: anti-rationalization tables, red-flag lists, personas, Osmani's mandatory spec gate with a stop after each phase.

Intentionally not copied: "invoke a skill before any response" (conflicts with lean-by-default), and mandatory brainstorming before all creative work.

## Adopted from Anthropic's AI-Native SDLC Playbook (2026-11-28)
| Idea | Landed in | Still different |
|---|---|---|
| Each stage commits an artifact the next reads | `docs/changes/<id>/` via `clarify-intent` and `write-spec`; `PLAYBOOK.md` section 6 | Intent only for an outside author |
| Approval as an artifact | `approved_by` in the spec front matter, when the spec holds an ask-first decision | Chat approval counts; PR review also counts |
| Review policy per repo | `REVIEW.md` via `setup-repo/review-policy.md`; `review-change` applies it | One reviewer, no fix loop |
| Protected paths and secret blocking | `hooks/guard-edit.mjs`, `.agent-protected-paths` | High-confidence patterns only |
| Evals and checks in CI | `.github/workflows/ci.yml`, `evals.yml` (manual, cost-capped) | Evals run on dispatch, not on every push |
| Headless read-only agent jobs | `templates/ci/agent-review.yml`, `agent-triage.yml`; `agent-review.yml` here | Comments only; no triggers between stages |
| Deploy tiers and no production credentials | `deploy-release` | Provider commands live in the repo's AGENTS.md; Vercel first |
| Incident to regression test or eval | `triage-incident`, `docs/incidents/`, `docs/decisions/002-incident-records.md` | No metric-band detection |
| Policy skills (brand, API, compliance) | `setup-repo/policy-skills.md` | Written per repo, not shipped here |
| Fix diffs must not weaken old tests | `review-change` Must-fix rule | Review-time check, not a hook |

