---
id: 2026-11-28-playbook-v1
status: accepted
links:
  spec: docs/changes/2026-11-28-playbook-v1/spec.md
  reference: docs/analysis/2026-11-26-anthropic-sdlc-playbook.md
---
# Intent: the playbook becomes the design of the whole system

Author: the owner (stated in session, 2026-11-28). Written up by Claude Opus 5.5 from the owner's words and interview answers.

## Problem
This directory started as a set of skills. The owner wants it to be a full AI-native SDLC playbook: an engineering workflow and system that can later grow into a software factory. Today the skills are the system, and nothing above them says which stages exist, what each one produces, who approves what, or why a given skill exists. Anthropic's AI-Native SDLC Playbook was given as a reference to analyze and challenge, not to copy.

## Proposed outcome
- `PLAYBOOK.md` is the master design: stages, plays, artifacts, gates, controls and measures.
- The skills directory adapts to it. Skills are adjusted, added, merged or removed so that each one carries out a named play, and each play has the skill that carries it out.
- The rules page, hooks, evals, adapters and docs follow suit.

In the owner's words: "the skills should be a crucial part of that system. They should help to make that system work... this directory should adapt to the actual playbook."

## Owner preferences (interview, 2026-11-28)
| Question | Answer |
|---|---|
| Playbook vs the eval admission bar | The playbook decides which skills exist; evals check that the wording works and catch regressions |
| Products over the next year | Web apps/SaaS, AI and agent products, security tooling, dev tools/CLIs/libraries (all four) |
| Who runs work through it | A team soon: roles, approvals and review policy are needed now |
| Agents supported | Claude Code first-class; other agents keep rules and skills, best effort |
| Human approval gates | Deep specs, plus every merge. Intents are approved when someone other than the builder states them |
| Automation in this plan | Deterministic CI, plus read-only agent jobs (PR review comments, failed-build triage). Stage-to-stage triggers come in a later plan |
| Committed artifacts | Every Standard or Deep change that ends in a PR commits its spec to `docs/changes/<date>-<slug>/` |
| Executor freedom | Feature branch, commit per phase, push, open a PR, never merge; run straight through unless blocked by an ask-first step |
| No git remote yet | The executor creates a private GitHub repo under the owner's account and pushes |
| Eval budget | $25 total for the run |
| How much to reshape | Moderate: remove or merge what the playbook no longer needs, split overloaded skills, add missing ones, each with a reason |
| Runtime for Maintain | Mostly Vercel today, but the design must not be limited to it |

## Affected users and systems
The owner and future teammates; every repo this system is installed into; Claude Code (full), Codex, OpenCode, Pi and Antigravity (rules and skills).

## Out of scope
Stage-to-stage automatic triggers (a merged intent starting a spec job); delivery metrics computed from git; multi-stage evals; managed or enterprise settings. These come in the next plan.

## Open questions
None blocking. Defaults are recorded in the spec's Decisions.
