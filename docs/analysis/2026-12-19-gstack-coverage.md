# gstack skill suite vs this system

Source: `/home/Ayoub/gstack/.agents/skills/` (59 skills) and the pack snapshots
in `~/.agent-packs/`, inventoried 2026-12-19.
Treated as a reference, not as authority. The question answered here: what does
gstack do that this system does not own, and what would it cost to own those
capabilities?

This system is deliberately self-contained in its **core**: no file under
`skills/`, `agents/`, `core/`, `hooks/`, `templates/` or `packs/` manifests
references gstack, and the installer removes gstack skills from agent
directories on install (`--keep-gstack` opts out). The exception is the pack
layer, which today is a **verbatim snapshot of gstack skills** — see §4.

## 1. Verdict in one paragraph

The Engineering System already covers gstack's **process core** — spec, review,
ship, deploy, debug, triage, context handoff, learnings — with a stricter
evidence bar (`SCOPE.md`). Everything else gstack offers (browser QA, design,
founder journey, document utilities, retros) reaches this machine only through
`packs/*.json`, whose contents are gstack's own SKILL.md files copied
unmodified. Those packs are a dependency, not an alternative. Replacing them
with owned skills is the real work; this document maps what each pack skill
does so replacements can be scoped.

## 2. Covered — core skills own the equivalent

| gstack skill | Our equivalent |
|---|---|
| `gstack` (router) | `skill-hint` hook routes to our skills; `deliver-change` runs plays by name |
| `gstack-review` | `review-change` + `reviewer` agent + `REVIEW.md` policy |
| `gstack-investigate` | `debug-root-cause` (repro'd bugs) + `triage-incident` (production signals) |
| `gstack-spec` | `write-spec` (spec + plan, approval gate) |
| `gstack-ship` | `ship-release` |
| `gstack-land-and-deploy` | `ship-release` → `deploy-release` (merge, rollout, watch, rollback) |
| `gstack-context-save` / `gstack-context-restore` | `checkpoint-and-resume` |
| `gstack-learn` | `scripts/learn.mjs` + `improve-the-system` |
| `gstack-careful` | `guard-command` hook (ask-first commands) |
| `gstack-qa` / `gstack-qa-only` (discipline half) | `verify-work` — verdicts with evidence; the browser half arrives via the `browser-qa` pack |

## 3. Partial — related capability exists but is narrower

| gstack skill | What we have | What's missing |
|---|---|---|
| `gstack-cso` | `secure-change` (per-change) + `audit-repo` | No periodic infrastructure-first audit (secrets archaeology, supply chain, CI/CD posture) |
| `gstack-health` | `audit-repo` | No composite 0–10 scorecard wrapping the repo's own tools with trend tracking |
| `gstack-freeze` / `gstack-unfreeze` / `gstack-guard` | `guard-edit` asks before protected paths; `guard-command` guards commands | No session-scoped "only edit this directory" hard boundary |
| `gstack-claude` | `coordinate-agents` (delegation), `reviewer` agent | No second-vendor CLI wrapper for independent diff review/challenge |
| `gstack-setup-deploy` | `deploy-release` + `setup-repo` provider notes | No deploy-platform auto-detection writing config |
| `gstack-benchmark-models` | `evals/` harness | No cross-model skill benchmark — arguably an eval, not a skill |

## 4. Covered only by gstack-derived packs — the actual dependency

`packs/business.json` and `packs/web-design.json`
snapshot skills out of `~/.claude/skills` into `~/.agent-packs/`. Every skill
in those two packs is a gstack file, `(gstack)`-tagged, copied unmodified. They
cost no context until enabled per project, but they are gstack content: they
track gstack's releases, carry gstack's preamble machinery, and cannot be
edited here without forking them. `packs/browser-qa.json` is the exception —
it builds from `packs/browser-qa/src/` (owned skills, no external source).

| Pack | Skills | Source |
|---|---|---|
| `browser-qa` | `browse`, `qa`, `qa-only`, `scrape`, `canary`, `benchmark` | **Owned** — written in `packs/browser-qa/src/`, drive `scripts/browser.mjs` (replaced 2026-12-19) |
| `business` | `idea-discovery`, `idea-hypothesis`, `idea-prototype`, `idea-research`, `strategy-review`, `founder-gate`, `mvp-architecture`, `mvp-build`, `mvp-metrics`, `plan-design-review`, `plan-devex-review`, `devex-review`, `plan-tune`, `retro` | still gstack snapshots — the `gstack-idea-*`, `gstack-strategy-*`, `gstack-mvp-*`, `gstack-founder-gate`, `gstack-plan-*`, `gstack-devex-review`, `gstack-retro`, `gstack-plan-tune` skills |
| `web-design` | `design-consultation`, `design-html`, `design-review`, `design-shotgun`, `make-pdf` | still gstack snapshots — `gstack-design-*`, `gstack-make-pdf` |

gstack skills with **no pack coverage at all** (true gaps if ever wanted):
`gstack-document-release`, `gstack-document-generate`, `gstack-diagram`,
`gstack-health`, `gstack-cso`, `gstack-landing-report`, `gstack-skillify`,
`gstack-setup-browser-cookies`, `gstack-open-gstack-browser`,
`gstack-pair-agent`, `gstack-setup-deploy`, `gstack-setup-gbrain`,
`gstack-sync-gbrain`, `gstack-benchmark-models`, `gstack-claude`.

## 5. N/A — host-specific or gstack-internal

`gstack-ios-qa`, `gstack-ios-fix`, `gstack-ios-design-review`, `gstack-ios-clean`,
`gstack-ios-sync` (real-iPhone QA rig), `gstack-upgrade` (self-upgrade),
`gstack-setup-gbrain` / `gstack-sync-gbrain` (gbrain memory system),
`gstack-landing-report` (Conductor workspace queue), `gstack-plan-tune`
(gstack's own AskUserQuestion tuning — though a copy sits in the `business`
pack), `gstack-open-gstack-browser` / `gstack-pair-agent` (gstack's browser
infrastructure). These only make sense inside gstack's own stack.

## 6. What this means

- **The SDLC core is owned.** Spec → build → verify → review → ship → deploy →
  triage is covered by first-party skills with stronger evidence rules.
- **The packs are the dependency to unwind.** Three options per pack skill:
  (a) keep the gstack snapshot and accept the dependency, (b) write an owned
  replacement skill, (c) drop the capability. `browser-qa` was unwound first
  (2026-12-19): six owned skills in `packs/browser-qa/src/` plus the owned
  `scripts/browser.mjs` headless-Chrome CLI. `business` and `web-design`
  remain gstack snapshots — the next candidates.
- **Replacements enter through `SCOPE.md`, not through this list.** A gap
  becomes a skill only when it maps to a play in `PLAYBOOK.md` and survives an
  A/B eval; a pack skill that already works may justify a play by observed
  use (`scripts/usage-report.mjs`).
- **Evals note:** `evals/existing.mjs` copies the owner's installed skills
  (including gstack) into trial repos as the "existing" baseline condition.
  That is measurement infrastructure, not a runtime dependency — but if gstack
  is uninstalled, the baseline silently shrinks. `evals/existing-prune.json`
  is the place to pin which skills count as "existing".

See also `2026-12-19-gstack-deep-audit.md` for the architecture/philosophy
comparison and the adopt/adapt/reject recommendation matrix.
