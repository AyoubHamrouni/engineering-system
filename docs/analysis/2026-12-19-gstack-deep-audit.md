# gstack deep audit — architecture, philosophy, machinery

> **Status (2026-12-19):** the Adopt/Adapt items below are implemented as
> original work — `scripts/browser.mjs` (zero-dep CDP browser CLI),
> `packs/browser-qa/src/` (six owned skills), `scripts/detach.mjs`,
> `evals/run.mjs --changed` + `evals/touchfiles.json`, `learn.mjs query`,
> and the one-way/two-way door paragraph in `core/AGENTS.md`. Nothing was
> copied from gstack.

Source: `/home/Ayoub/gstack` (v1.58.5.0, MIT), audited 2026-12-19.
Companion to `2026-12-19-gstack-coverage.md`, which maps skill-by-skill
coverage. This document goes deeper: how gstack is *built*, where its design
choices diverge from this system's, what is worth adopting, and what should
stay rejected.

## 1. What gstack actually is

Not a skill collection — a **product**. One repo ships:

- **59 skills**, generated from `.tmpl` templates into per-host SKILL.md files.
  Total generated output ~69k lines; the largest single skill (`gstack-ship`)
  is 2,805 lines. Every skill carries a shared "preamble" block.
- **`browse/`** — a 22k-line TypeScript headless-browser toolchain compiled to
  a standalone ELF binary (`browse/dist/browse`, ~182MB dist). Real Chromium,
  daemon mode, ~100ms per command, snapshot/click/eval/screenshot/annotate.
- **`bin/`** — ~80 shell/bun utilities: learnings, decision log, timeline,
  telemetry, analytics, gbrain sync, versioning, detach, redact, paths.
- **`hosts/`** — 12 hand-written host adapters (claude, codex, cursor,
  opencode, kiro, hermes, openclaw, factory, slate, antigravity, gbrain).
- **`scripts/resolvers/`** — a generation pipeline that injects a dynamic
  preamble into every skill: update checks, session tracking, telemetry,
  learnings search, model overlays, question tuning, repo-mode detection.
- **Evals** — LLM-judge and E2E suites with `gate`/`periodic` tiers,
  touchfile-based diff selection, hermetic-env canaries, and a
  `gstack-detach` runner for SIGTERM-proof background evals.
- **Memory** — four parallel stores: `learnings.jsonl` (per-project, with
  confidence decay, dedup, cross-project search), an event-sourced
  `decision-log` (supersede/redact/compact, optional semantic search),
  `timeline-log`, and **gbrain** — a Supabase/PGLite-backed cross-machine
  memory sync layer with its own MCP server.
- **Telemetry** — local JSONL analytics always; optional remote sync;
  community dashboard; per-skill usage stats.
- **Psychographics** — `developer-profile.json`, `question-registry.ts`
  (every AskUserQuestion classified `door_type`: one-way vs two-way),
  `question-tuning`, `plan-tune`, `distill-*` (turn observed behavior into
  profile updates).
- **ETHOS.md** — a builder philosophy injected into every skill's preamble.
- **Founder journey** — a startup playbook (hypothesis → research → discovery
  → prototype → strategy → MVP → metrics → gate) that is a different product
  surface entirely.
- **iOS QA suite** — real-device iPhone testing over USB/Tailscale.

## 2. Architecture comparison

| Area | gstack | This system | Assessment |
|---|---|---|---|
| Skills | 59, generated, 1k–2.8k lines each | 24, hand-written, ~50 lines avg | Ours is leaner and auditable; theirs adapts at runtime at heavy token cost |
| Host adapters | 12 hand-written `hosts/*.ts` | 4 generated from `CAPABILITIES.md` via `build-adapters.mjs` | **Ours is cleaner** — single source of truth, `--check` drift detection |
| Skill generation | Templates + resolver pipeline injects dynamic preamble per invocation | Static files + lint (`lint.mjs`) | Theirs buys runtime context (learnings, telemetry, model overlays) at the price of drift risk and a `skill:check` dashboard just to manage it |
| Memory | 4 stores + remote gbrain sync + psychographics | `learn.mjs` ledger + committed `docs/decisions/`, `docs/incidents/` | Theirs is far richer; ours is simpler and versioned with the repo |
| Evals | Touchfile diff-selection, gate/periodic tiers, hermetic canaries, detach runner | `evals/run.mjs` scenario/condition/judge runner, 322 tests | Theirs selects *which* evals to run by diff; ours runs fixed sets |
| Safety | `careful`/`freeze`/`guard` are advisory-prose skills; question-registry classifies asks | Deterministic hooks (`guard-command`, `guard-edit`) + authority tiers in AGENTS.md | **Ours is stronger** — hooks enforce; gstack's "always confirm" is a suggestion |
| Browser | `browse` binary — the real capability | None owned; `browser-qa` pack snapshots dead gstack skills | **The real gap.** Everything browser-shaped depends on this |
| Telemetry | Local JSONL + optional remote sync + community dashboard | `usage-report.mjs`, local only | Their remote sync is a non-starter; local analytics concepts are fine |

## 3. Philosophy comparison

gstack's `ETHOS.md` is injected into every skill. Three principles:

- **Boil the Ocean** — "completeness is cheap; prefer the 150-LOC full
  version over the 80-LOC 90% version." This **conflicts directly** with our
  "Lean by default / minimal code." Both are defensible; they produce
  different code. Ours optimizes for least machinery; theirs for least
  follow-up work. Worth keeping ours — the owner asked for lean — but the
  disagreement should be conscious, not accidental.
- **Search Before Building** — three layers of knowledge (tried-and-true /
  new-and-popular / first-principles), prize original observations. Fully
  compatible with our "code and measured results are the source of truth";
  arguably already implied by `design-architecture` and `verify-work`.
- **User Sovereignty** — "AI recommends, users decide; two models agreeing is
  signal, not mandate." This is convergent evolution with our **Authority**
  section — same conclusion reached independently. No action needed; it's
  evidence our authority model is right.

## 4. Criticisms of gstack

- **Context economics are terrible.** Every skill invocation loads a 1k–2.8k
  line SKILL.md plus a preamble that runs update checks, session tracking,
  telemetry appends, learnings searches, and model overlays — before the
  skill's actual instructions. gstack is spending thousands of tokens of
  context per invocation on machinery that our hooks do deterministically for
  free.
- **Memory sprawl.** Four JSONL stores plus gbrain plus a developer profile
  plus question preferences. Powerful, but there is no single answer to "what
  does the system know?" — and gbrain pushes some of it to Supabase, which is
  a trust and complexity boundary a personal system doesn't need.
- **It mutates your repo's agent files.** Skills write routing rules into
  CLAUDE.md, stage state into AGENTS.md (`founder-gate`), deploy config into
  CLAUDE.md (`setup-deploy`). Auto-editing the instruction files that govern
  the agent is a power we deliberately don't grant.
- **Telemetry + community dashboard** is product analytics wearing a dev-tool
  costume. Local JSONL is fine; the remote sync path should never be adopted.
- **Complexity ceiling.** ~80 bin scripts, polyglot bash/bun/python, 12 host
  adapters, a generation pipeline, an eval farm, a browser daemon, an iOS
  stack, a startup playbook. This is a company-scale codebase maintained by
  one person's taste. The maintenance surface is the product's real cost.
- **Safety theater risk.** `careful`/`freeze` are prose — "warn before
  destructive commands" is a suggestion the model can ignore. Our hooks
  actually block. Where gstack *does* have rigor (the question-registry's
  `door_type` classification, one-way-door keyword fallback), it's buried in
  service of the psychographic machinery.

## 5. What gstack does that we genuinely lack

Being fair — the audit isn't all criticisms:

- **Runtime adaptability.** Their preamble means every skill knows repo mode,
  learnings, user preferences, and model quirks at invocation time. Our
  skills are static; context arrives only if the agent thinks to load it.
- **Cross-session memory search.** `learnings-search` with `--query`,
  confidence decay, dedup, and `--cross-project` is a real capability.
  `learn.mjs` has add/list/compact/digest but no query — you can't ask "what
  did we learn about X?"
- **Diff-scoped evals.** Touchfiles mean a change to `browse/src/**` runs
  browse evals; unrelated changes skip them. Our eval runner takes explicit
  scenario lists — no automatic selection.
- **SIGTERM-proof long runs.** `gstack-detach` exists because agent-launched
  evals kept dying to harness kills. Our docs say "always detach" but there's
  no tool — it's a discipline, not a mechanism.
- **The browser.** Full stop. 22k lines of real browser automation is the
  single largest capability gap, and it gates an entire pack.
- **Systematic ask-classification.** `question-registry.ts` + `door_type` +
  keyword fallback is a more rigorous version of our ask-first list — every
  question classified by reversibility, defaults to ask when unknown.

## 6. Recommendation matrix

### Adopt (do it, it's ours to take)

| Item | What | Effort | Why |
|---|---|---|---|
| `browse` binary | Vendor or PATH-depend on gstack's compiled `browse` for browser QA, canary, design review, devex review | Medium | The `browser-qa` pack's 9 skills are dead without it. Owner's stated preference. Caveat: 182MB binary dep — vendoring copies it into our install; PATH-dep keeps gstack installed. Decide at implementation time. |
| Touchfile diff-selection for evals | Declare which eval scenarios depend on which source paths; `evals/run.mjs` skips unaffected scenarios on a diff | Medium | Direct speed win on the eval loop; mirrors gstack's proven design |
| `scripts/detach.mjs` | SIGTERM-proof background runner (setsid + lock + log path) for evals/long jobs | Small | Our docs already mandate detach; make it a mechanism like theirs |

### Adapt (take the idea, not the implementation)

| Item | What | Effort | Why |
|---|---|---|---|
| Ask-classification | Extend the ask-first list in `core/AGENTS.md` or a hook with a reversibility classification + default-ask fallback | Small–Medium | gstack's `door_type` registry is the right *idea*; ours stays prose/hook-simple, no registry file needed at our scale |
| Learnings search | Add `--query`/`--type` filtering + simple decay/dedup to `learn.mjs` | Small | Closes the "what did we learn about X?" gap without gbrain |
| `slop-scan` check | Optional ci-local step running `npx slop-scan scan . --json` diffed against base | Small | AI-code-quality signal on our own diffs; external dep, make it opt-in |

### Defer (real, but not now)

| Item | Why deferred |
|---|---|
| `document-generate` (Diataxis docs) | Already a noted gap in the coverage doc; independent of browser work |
| Health composite score / weekly retro | Nice dashboards; `usage-report.mjs` + `improve-the-system` cover the core need |
| Cross-vendor review mechanism (`gstack-claude`/`codex` second-opinion skills) | AGENTS.md already *requires* cross-vendor review for security-sensitive work; a concrete `claude -p`/`codex` invocation wrapper is worth building when a real need appears |

### Reject (explicitly)

| Item | Why |
|---|---|
| Remote telemetry sync, community dashboard | Product analytics; local-only is a feature |
| gbrain / Supabase memory | Trust boundary + infra burden for a personal system |
| Psychographics: developer-profile, question-tuning, plan-tune, distill-* | Unmeasured personalization cathedral; our authority model doesn't need it |
| Founder journey (idea→MVP→metrics) | Startup product-discovery playbook, different domain from engineering execution |
| iOS QA suite | Niche; revisit only if iOS work appears |
| Auto-mutation of CLAUDE.md/AGENTS.md | We don't let skills rewrite their own governing files |
| 1k–2.8k-line generated SKILL.mds | Context cost without proportional benefit at our scale |
| Hand-written per-host adapters | Our generated `adapters/` already do this better |

## 7. Suggested sequencing for a future chat

1. **Browser first** — it's the only Adopt item that unblocks an entire pack.
   Decide vendor-vs-PATH, write an owned `browser-qa` skill that calls `browse`,
   retire the gstack pack snapshots.
2. **Detach + touchfiles** — cheap, independent, improve the eval loop we
   already run.
3. **Learnings query** — small `learn.mjs` upgrade.
4. Everything else stays deferred or rejected unless a real need appears.

## 8. Bottom line

gstack is impressive and its browser/eval machinery is genuinely good. But
it's a product optimized for breadth and remote telemetry, maintained at
~69k lines of generated skill text plus 80 utilities. This system is
optimized for evidence, leanness, and owner authority — and on those axes
it's already stronger. Take the browser, the eval-selection idea, and the
detach mechanism; leave the psychographics, telemetry, memory sprawl, and
generated-skill cathedral behind.
