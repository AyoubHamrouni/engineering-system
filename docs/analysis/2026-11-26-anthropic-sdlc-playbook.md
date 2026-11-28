# Anthropic's AI-Native SDLC Playbook vs this system

Source: "The AI-Native SDLC Playbook" (Louis Claxton, Anthropic), read 2026-11-26.
Treated as a reference, not as authority. Both sides are challenged below.

## 1. What the playbook says, in five lines
1. Code is no longer the bottleneck. The slow parts are the human-speed steps around it: plan, review, deploy, and governance.
2. The SDLC becomes a loop. Each stage **commits an artifact** (`intent.md` → `spec.md` → `plan.md` → diff+tests → PR+findings → incident record), and the next stage starts by reading it. The chain of commits is the audit trail.
3. Accepting an artifact **triggers** the next stage. You first run each step by hand, and the end state is event-driven automation.
4. Controls are layered: skills are **advisory**, while hooks, permissions, sandboxing and branch protection are **deterministic**. "The agent may act up to the production gate, and cannot pass it."
5. Maintain closes the loop: **deterministic** detection (sigma bands) → Claude invoked headless, with tiered autonomy → its finding becomes a new `intent.md`.

## 2. What this repo is today
An **agent-side operating system** for one owner working through interactive sessions:
- a rules page (tiers, authority, evidence);
- 22 skills;
- 2 subagents;
- 3 hooks;
- adapters for several coding agents;
- an A/B eval harness with an admission bar (`SCOPE.md`).

It covers what happens *inside a session* very well: building, verifying and reviewing. It barely covers what happens *between* sessions and *outside* them.

## 3. Stage by stage

| Stage | Playbook | This repo | Verdict |
|---|---|---|---|
| Plan | `intent.md` from a template, in the originator's words, committed, approved by merge | `clarify-intent` writes `brief.md` to `.agent-work/` (git-excluded) | **Gap.** The interview exists, but nothing is committed, there is no template and no gate |
| Design | `spec.md` written under policy skills, with concerns flagged; the PO approves | `write-spec` (strong criteria and plan) and `design-architecture` | **Ahead on quality, behind on durability.** Lite specs are scratch files, and there are no *policy* skills (brand, compliance) |
| Build: plan | Plan mode, then `plan.md` committed, then the diff is checked against it | The plan is a section of the spec. `deliver-change` orchestrates | Equivalent for one owner. Plan mode is not used |
| Build: CLAUDE.md | Under a page; a repeated mistake goes into it | Global rules (~3 pages) plus the repo's AGENTS.md (≤60 lines) | **Repo is ahead**: it prefers a check over prose (`improve-the-system`) and has an admission bar |
| Build: hooks | Protected paths, format/lint on edit, no secrets in the diff | Command guard, completion check, suppression watch, skill hints | **Partial.** Missing: protected paths, a test-file lock during fix tasks, secret scanning of the diff |
| Build: parallel | Worktrees and subagents (verifier, simplifier, researcher) | `coordinate-agents`, `reviewer`, `investigator` | Close. No fresh-context *verifier* |
| Test: feedback loop | One-command checks, failing test first, visual loop | `verify-work`, `setup-repo-verification`, `debug-root-cause`, `build-ui` | **Repo is ahead** (verdicts with evidence, quality floors) |
| Test: evals in CI | Agent config is regression-tested on change and nightly | Strong harness, but run **by hand**; **no CI at all** (`.github/` absent) | **Gap**, and an ironic one, because this repo is that config |
| Deploy: review | `REVIEW.md` per repo, severity, nit cap, @claude fix loop, branch protection | `review-change` (Must/Should/Nice, concrete case per finding) | Strong reviewer, but no per-repo review policy and no CI integration |
| Deploy: gates | Hooks as approval gates, managed settings, sandbox, no prod credentials | Ask-first list plus `guard-command` | Same idea, interactive only. Nothing works without a human in chat |
| Deploy: CI/CD | `claude -p` in the pipeline: triage, then fixes as PRs, then deploys tiered by environment | None | **Gap** |
| Maintain | Bands → headless diagnosis → `intent.md`; incident → eval | None for products. `improve-the-system` plays this role for the system itself | **Gap** |

## 4. Where the playbook is weaker than what you already have
1. **It has no proof that the process helps.** Its indicators are mostly speed (time to intent, time to first review). Falling review time can just as well mean rubber-stamping. Your harness compares against a baseline with hidden checks, and its result is sobering: v8 shows that many additions do *not* beat a bare model. The playbook implicitly assumes more structure is better. Your data says otherwise. Keep that discipline, and pair every speed metric with a quality counter-metric.
2. **Uniform ceremony.** Running intent → spec → plan for every change is heavy. Your Light/Standard/Deep tiers are the right correction: the depth of the artifact chain should scale with risk.
3. **"Mistake twice → CLAUDE.md" grows prose without limit.** Your order (structure > lint > test > instruction) and the `SCOPE.md` bar are stricter and better.
4. **Its example gate is string matching** (`*deploy*` && `*production*`), which is trivially bypassed. Your `guard-core` tokenizer is more serious. Both share the same ceiling, though: the real boundary is **capability**, meaning the agent never holds production credentials. The playbook admits this in its sandbox section. A factory should rely on that and treat command guards as a convenience.
5. **It assumes an enterprise cast** (product owner, tech lead, platform engineer, release manager). You are one owner. In a factory, most of those roles become **agent roles under separation of duties** (author ≠ reviewer ≠ verifier), and the human keeps only the gates.
6. **Vendor coupling.** Claude Tag, Claude Design and the managed Code Review service are product-specific. Your multi-agent adapters are an asset: keep the doctrine vendor-neutral and the adapters vendor-specific.
7. **Plan-sync hooks** ("update plan.md in the same commit") are brittle for prose. Checking the diff against the plan at review time, which you already do, is cheaper and works.

## 5. Where the playbook exposes real gaps in this repo
1. **Artifacts are ephemeral.** `.agent-work/` is git-excluded. A factory *is* a pipeline of durable artifacts handed between stateless workers. Today there is no audit trail, no handoff between stages and nothing to measure. **This is the single biggest gap.**
2. **Everything starts with you typing.** There is no headless or event-triggered path. `deliver-change` is an in-session orchestrator, and a factory needs the same thing outside the session (CI, cron, webhook → `claude -p` or the Agent SDK).
3. **Approval lives only in chat.** Headless runs need approvals that are themselves artifacts, such as a merged PR, a label or a signed-off status field.
4. **Process skills vs policy skills.** Your skills encode *how to work*. The playbook's skills encode *what the rules are* (security standard, brand, API conventions). A factory needs both, plus repo facts. Packs are the natural home for policy.
5. **Your own config is not under CI**, not even the cheap deterministic part (lint, the 250 tests, fixture proofs).
6. **Evals measure single sessions.** v8 shows they saturate (the baseline passes S15, S16 and S17). The playbook's point that cases stop discriminating is confirmed by your own data. The next evals that matter for a factory are **multi-stage** (intent → merged PR) and **long-horizon**, where a bare agent actually fails.

## 6. A synthesis: the layers of a factory
| Layer | Contents | Status |
|---|---|---|
| 0. Doctrine | A human-facing playbook: the loop, tiers, authority, evidence, the measurement philosophy | Implicit in AGENTS.md, SCOPE and VALIDATION; **not written for humans** |
| 1. Agent runtime | Rules, skills, subagents, hooks, adapters | **Exists, mature** |
| 2. Artifact contracts | intent, spec(+plan), evidence, review, release, incident: templates with ID, status and links | Spec template only |
| 3. Repo kit | What a product repo receives: AGENTS.md, REVIEW.md, verify commands, project hooks, eval scaffold, CI workflows | Partial (`setup-repo-verification`) |
| 4. Orchestration | Triggers → stage runner (load the stage's skills explicitly, never through routing) → gate → next stage | **Missing.** `deliver-change` is its in-session prototype |
| 5. Measurement | System evals (exist) plus SDLC metrics from git (lead time, rework, first-pass CI) with quality counter-metrics | Half |

The key insight from your own data: skills rarely load by routing, but `deliver-change` loads them reliably. So the factory's stage runner should **name the skills per stage** rather than hope they trigger. In practice it is `deliver-change`, moved out of the session.

## 7. Roadmap, step by step (each step passes your SCOPE bar or is deterministic)
1. **Doctrine and artifact home.** *Done 2026-11-28:* `PLAYBOOK.md` and `docs/decisions/001-artifact-home.md`.
2. **Artifact contract.** An `intent.md` template; `clarify-intent` writes a committed intent; the spec links to its intent; specs that turn into PRs are committed. *Persisted format: an owner decision.*
3. **CI for this repo.** First lint, tests and fixture proofs (free, deterministic). Then a cost-capped eval subset when skills, rules or hooks change.
4. **Repo kit.** `setup-repo-verification` also emits `REVIEW.md`, a verification block, and project hooks (test-file lock during fix tasks, protected paths, secret scan).
5. **First headless stage, read-only.** Review or CI triage via `claude -p` with the `reviewer` agent. No write power yet.
6. **Gates as artifacts.** A merged intent fires a spec-PR job, and a merged spec fires a build job in a worktree with an evidence PR. Branch protection is the approval.
7. **Multi-stage evals.** Intent → merged PR on a fixture, graded with hidden checks. This is the eval that can show whether the factory beats a bare agent.
8. **Maintain loop.** Start on a *process* metric (CI failure rate, PR cycle time), because solo projects lack the production traffic that stable sigma bands need. Detection stays deterministic, and a band breach writes an intent.
