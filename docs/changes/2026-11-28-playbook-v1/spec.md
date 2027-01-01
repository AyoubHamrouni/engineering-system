---
id: 2026-11-28-playbook-v1
status: superseded
approved_by: owner (chat, 2026-11-28)
links:
  intent: docs/changes/2026-11-28-playbook-v1/intent.md
  reference: docs/analysis/2026-11-26-anthropic-sdlc-playbook.md
  decision: docs/decisions/001-artifact-home.md
---
# Spec: Playbook v1, and the system reshaped to carry it out

**Superseded on 2027-01-01** by `docs/changes/2026-12-31-engineering-system-v2/spec.md`. Three criteria were never met and are not claimed: the v9 evaluation round, the second vendor's review, and the first private repository.

Tier: **Deep** (cross-cutting; changes persisted formats, the rules page, hooks and the skill set).
Executor: a fresh Claude Code session on `claude-sonnet-5-5`, with no memory of the conversation that produced this file. Everything it needs is here or in the files this spec names.

## How to start (executor)
0. This is a Deep spec. Build only if the front matter says `status: approved`. If it still says `draft`, report that and stop: approval is the owner's gate.
1. Read, in order: this spec in full, `intent.md` next to it, `core/AGENTS.md`, `SCOPE.md`, `skills/improve-the-system/authoring.md`, `docs/analysis/2026-11-26-anthropic-sdlc-playbook.md`, `docs/decisions/001-artifact-home.md`.
2. This spec's Decisions table is the owner's will. Do not re-litigate it. Where this spec is silent, follow `core/AGENTS.md` and log the default under "Executor decisions" at the bottom of this file.
3. Work the Plan phase by phase. Each phase ends with its check and one commit (or more, if a phase has unrelated parts). Do not stop between phases to ask anything. Stop only for the ask-first items listed under Authority below.
4. Keep `.agent-work/playbook-v1/log.md` append-only (`<time> | <decision or result> | <evidence>`). If context runs low, use `checkpoint-and-resume` and keep going.
5. Tick each acceptance criterion with its evidence as you prove it (format: `- [x] <criterion> — <evidence>`).

## Goal
Make `PLAYBOOK.md` the master design of this engineering system: the stages, the plays in each, and each play's artifact, gate, skill, deterministic control and measure. Then reshape the system so it carries the playbook out: the skills, the rules page, hooks, a repo kit for product repos, CI for this repo, read-only agent jobs, evals and docs. Every skill exists because a play needs it, and every play names the skill that carries it out. It serves the owner now and a team soon, on Claude Code first.

## Acceptance criteria
### Playbook and doctrine
- [x] `PLAYBOOK.md` is rewritten to the structure in Design §1: principles, roles, the plays table (all 13 plays), tiers, gates, controls, artifacts, measures, the loop, and what is deliberately not adopted. Every play names at least one skill, and every skill folder is named by at least one play (checked by a script that compares both lists; output pasted in the log). — `node scripts/check-playbook.mjs` → `playbook: 0 error(s)` (2026-12-19)
- [x] Every repo path, skill, agent and hook that `PLAYBOOK.md` names exists, apart from paths it marks as created in product repos (checked by script). — `node scripts/check-playbook.mjs` → `playbook: 0 error(s)` (2026-12-19)
- [x] `SCOPE.md` states the new admission rule (Design §6), and its rejected-changes ledger has one row per item in Design §7. — verified in `SCOPE.md` (lines 6–34; note `plan.md` updated to adopted 2026-12-12)
- [x] `GAPS.md` has an "Adopted from Anthropic's AI-Native SDLC Playbook (2026-11-28)" table listing each adopted idea and where it landed. — verified in `GAPS.md` lines 39–51

### Artifact contract
- [x] `write-spec` writes specs to `docs/changes/<YYYY-MM-DD>-<slug>/spec.md` with the front matter in Design §3, for every Standard or Deep change that ends in a PR. Its template is the single source of the front matter format. — verified in `skills/write-spec/SKILL.md` lines 27–83 (updated 2026-12-12 to add `plan.md` beside `spec.md`)
- [x] A Deep spec carries `status: draft` until the owner approves it. The approval is an ask-first stop, recorded as `status: approved` plus `approved_by: <name> (<chat|PR review>, <date>)`. Light and Standard work never stop for spec approval. — verified in `skills/write-spec/SKILL.md` lines 30, 37, 43–44
- [x] `clarify-intent` writes `docs/changes/<id>/intent.md` from the template in Design §3, and absorbs `draft-questionnaire` as a sibling file `questionnaire.md`. — verified in `skills/clarify-intent/SKILL.md` lines 30–38 (writes `docs/changes/<id>/questionnaire.md` as output artifact)
- [x] `hooks/completion-core.mjs` `SPEC_PATH` matches `docs/changes/<id>/spec.md` (and still matches the old paths). A new test proves an unticked criterion in such a spec blocks the stop, and a ticked one does not. — verified in `hooks/completion-core.mjs:11` and `node --test` (`implemented docs/changes spec with an unchecked criterion blocks the stop`)
- [x] `core/AGENTS.md` "Work files" names `docs/changes/` for committed artifacts, `.agent-work/` for scratch, `docs/decisions/` for records and `docs/incidents/` for incident records. The Authority ask-first list includes "approving a Deep spec". The file stays at or under 2,450 tokens (characters ÷ 4; currently ~2,392). — verified in `core/AGENTS.md` lines 81, 98–101; 9,573 chars (~2,394 tokens)
- [x] `docs/decisions/002-incident-records.md` records the incident record format (Design §3). — verified in `docs/decisions/002-incident-records.md`

### Skill set (Design §2)
- [x] `pick-a-move` and `draft-questionnaire` are removed. `setup-repo-verification` is renamed `setup-repo`. `deploy-release` and `triage-incident` exist. The final set is exactly the 22 skills in Design §2, and `git grep` finds no reference to a removed or old name outside `evals/results/`, `VALIDATION.md` history rows, `docs/analysis/`, `docs/changes/`, and the ledger rows in `SCOPE.md` and `GAPS.md` that record the removal. — stale `git grep` returned `CLEAN` (2026-12-19); skill count is now 23 after later addition of `challenge-direction` (see Executor decisions)
- [x] `ship-release` covers commits, branches, PRs and CI only. Release, rollout, rollback and post-launch watch move to `deploy-release`, together with `observability.md`. — verified in `skills/ship-release/SKILL.md` and `skills/deploy-release/observability.md`
- [x] `deliver-change` runs the plays by tier as in Design §4, including the Deep spec gate, writing artifacts to the change folder, and accepting an intent or spec path as input. — verified in `skills/deliver-change/SKILL.md` (made model-invocable fallback in P1.1)
- [x] `review-change` and the `reviewer` agent apply the repo's `REVIEW.md` when it exists (passes, severity meanings, nit cap, exclusions). A bug-fix diff that edits pre-existing test assertions is a Must-fix unless the spec logs why. — verified in `skills/review-change/SKILL.md:19,25` and `agents/reviewer.md:15-16`
- [x] The count asserts in `evals/evals.test.mjs` (currently 43 prompts and 15 "none") are updated to the new totals. That update follows the deliberate prompt additions and is not a weakened check. Every model-invoked skill has hint patterns in `hooks/skill-hints.json`. `evals/routing/prompts.json` has two prompts for each new model-invoked skill, plus two new "none" prompts close to them. `scripts/lint.mjs` `SKILL_NAMES` matches the final set. — `evals/evals.test.mjs` updated to 52 prompts / 17 none (39/39 pass); `scripts/lint.mjs` checks all model-invoked skills in `skill-hints.json` (0 errors)
- [x] `skills/improve-the-system/authoring.md` (moves list, topic owners, body budgets) and `templates/SKILL.md` match the final set. Each skill body is within its budget. — `node scripts/lint.mjs` → `lint: 0 error(s), 0 warning(s)` (2026-12-19)

### Deterministic controls
- [x] A new `hooks/guard-edit.mjs` (Claude Code PreToolUse on Edit, Write, MultiEdit and NotebookEdit) asks before edits to paths listed in the project's `.agent-protected-paths` (gitignore-style globs; no file means a no-op), and denies content that matches high-confidence secret patterns (Design §5). Tests cover: a protected path asks; an unlisted path passes; each secret pattern is denied; a test fixture marked as fake is allowed; a missing config file is a no-op. — verified in `hooks/guard-edit.mjs`, `hooks/guard-edit-core.mjs`, and `hooks/tests/guard-edit.test.mjs` (passes in `node --test`)
- [x] `guard-edit` is wired into `adapters/claude-code/settings.hooks.json` and the installer, through `scripts/build-adapters.mjs` if that is where hooks are generated. `build-adapters --check` passes. — `adapters/claude-code/settings.hooks.json:18`; `node scripts/build-adapters.mjs --check` → `adapters up to date (18 files)`
- [x] `scripts/install.mjs` removes links it created earlier for skills that no longer exist (proved in a temp `--home`: install the old set, then install the new set, and no dangling link remains). — verified by `scripts/install.test.mjs` (`a later install removes links to skills that no longer exist, and uninstall brings them back`)

### Repo kit (`setup-repo`)
- [x] `setup-repo` keeps every current verification step and adds the repo-kit steps in Design §5, each with a sibling file: `review-policy.md` (a `REVIEW.md` template), `project-hooks.md`, `ci.md`, `policy-skills.md`, `providers/vercel.md`. — all 5 files present under `skills/setup-repo/` (verified 2026-12-19)
- [x] `templates/ci/agent-review.yml` and `templates/ci/agent-triage.yml` exist. They are read-only agent jobs that only post comments, skip cleanly when `ANTHROPIC_API_KEY` is absent, and pin action versions. Their CLI flags and action inputs are checked against current official docs, with the URL and the date read recorded in a comment in each file. — both YAML parse OK; checked 2026-11-29 doc URLs and `HAS_KEY` guard present in both files

### CI for this repo
- [x] `.github/workflows/ci.yml` runs lint, `build-adapters --check` and the full test suite on push and pull request, and passes on GitHub on the PR branch (`gh run view` output in the log). — `gh run list --limit 5` shows `CI` passing in 27s–28s on `feat/challenge-direction` (2026-12-19; earlier billing block resolved)
- [x] `.github/workflows/evals.yml` is `workflow_dispatch` only, with a per-trial `budget` input (passed to `--budget`, which caps each `claude -p` call, not the run) and a `max_trials` input. It prints the worst-case total before it starts, and it is skipped without the secret. `.github/workflows/agent-review.yml` dogfoods the template on this repo's PRs and is skipped without the secret. — both YAML parse OK; `gh run list` shows `agent-review` passing in 13s on PR #1

### Evidence and handoff
- [ ] An eval round, `system@v9`, is recorded in `VALIDATION.md` under "v9" within the $25 cap, in the format of earlier rounds (Design §8). Every regression against v8 or v7 beyond the noise of its sample is either fixed or listed as a risk with its numbers.
- [ ] An independent `reviewer` subagent reviewed the full diff against this spec, and a `codex exec` read-only review ran if the CLI works. Every Must-fix is fixed or rejected with evidence.
- [x] Lint shows 0 errors, every test passes (the count may only grow from the baseline of 274 pass, 1 skipped), and `build-adapters --check` passes. — `node scripts/ci-local.mjs` → 4/4 pass: `lint` 0/0, `adapters` 18 files up to date, `playbook` 0 errors, tests 318 pass / 0 fail / 1 skipped (2026-12-19)
- [ ] A private GitHub repo exists, `main` and the branch are pushed, and a PR is open from `design/sdlc-playbook` to `main`, with evidence, risks and the owner actions from Design §9 in its body. Nothing is merged.

## Out of scope
- Stage-to-stage automatic triggers, delivery metrics from git, multi-stage eval fixtures, and a Maintain loop with metric bands. These are the next plan, and `PLAYBOOK.md` lists them as next.
- Managed or enterprise settings, Slack or other chat on-call, and Claude Design.
- Setting GitHub secrets, branch protection or repo settings. These are ask-first: document them as owner actions.
- Running `install.mjs --apply` on the owner's real home. Dry run only, and the report gives the command.
- Rewriting the wording of skills not named in this spec, beyond reference fixes.

## Constraints and quality bar
- Rules page ≤ 2,450 tokens. Skill bodies within the `authoring.md` budgets (≤ 150 lines hard). Descriptions ≤ 300 characters each, with the model-invoked total ≤ 4,500 (currently 3,369).
- Skills link only inside their own folder (lint). No waiting language in skills except lines that point to the rules page's ask-first list (lint `NO_WAIT`). Phrase the Deep spec gate as an ask-first item.
- "The full test suite" means `node --test` run from the repo root (baseline: 274 pass, 1 skipped).
- Node built-ins only. No new dependencies (the repo has no package.json; CI uses Node 22 or later; local is v26).
- Every new script or hook logic gets a test in the existing `node --test` style.
- Claude Code first: Claude-specific features are fine. Other adapters must still build, with rules and skills only.
- Eval spend ≤ $25 total. Stop launching trials once the running total reaches $22.

## Design
### §1 PLAYBOOK.md structure (the master design)
Rewrite the current file. Keep the strongest parts: principles 1–10, tiers, authority, controls, how the system changes itself, glossary. Restructure around plays:

1. **What this is.** The playbook is the design. Skills, rules, hooks and CI are how agents carry it out. Agents load the skills and the rules page, not this file.
2. **Principles**: the existing ten, kept.
3. **Roles**: owner, intent author, spec approver, code owner (merges), release approver. When working solo, the owner holds all of them. Roles are named in artifacts (`approved_by`, CODEOWNERS), so adding a teammate needs no redesign.
4. **The plays.** One table, then one short section per play. Columns: Play, Stage, Trigger, Artifact, Gate, Skill(s), Deterministic backing, Measure (a speed metric paired with a quality counter-metric).

| # | Play | Stage | Skill(s) | Artifact | Gate |
|---|---|---|---|---|---|
| 1 | Capture intent | Plan | `clarify-intent` | `docs/changes/<id>/intent.md` | Accepted when the intent author is not the builder |
| 2 | Chart large work | Plan | `chart-the-way` | map and tickets (scratch); decisions go into specs and records | — |
| 3 | Define done | Design | `write-spec` | `docs/changes/<id>/spec.md` | Deep: spec approval (ask-first) |
| 4 | Choose the shape | Design | `design-architecture` | `docs/decisions/NNN-*.md` for one-way doors | Independent review of one-way doors |
| 5 | Build in slices | Build | `build-in-slices`, `build-ui`, `build-ai-feature`, `build-security-tooling`, `migrate-and-refactor`, `secure-change` | commits at green points | `guard-command`, `guard-edit` |
| 6 | Run work in parallel | Build | `coordinate-agents` | worktrees, branches | one writer per file set |
| 7 | Prove it | Verify | `verify-work`, `debug-root-cause` | ticked criteria with evidence | `completion-check` |
| 8 | Review | Review | `review-change`, `reviewer` agent, `REVIEW.md`, agent-review job | findings | Must-fix resolved |
| 9 | Ship the change | Ship | `ship-release` | PR with evidence and rollback | Human merge (branch protection) |
| 10 | Deploy and watch | Ship | `deploy-release` | deploy note in the PR, watch window | Production deploy is ask-first; the agent holds no production credentials |
| 11 | Triage a signal | Maintain | `triage-incident`, agent-triage job | `docs/incidents/<id>.md`, then a fix PR or a new intent, plus a regression test or eval | Production rollback is ask-first |
| 12 | Set up a repo | Setup | `setup-repo` | AGENTS.md, verify skill, REVIEW.md, project hooks, CI, policy skills | — |
| 13 | Improve the system | Improve | `improve-the-system`, `audit-repo`, evals | a check or a skill edit, with eval evidence | `SCOPE.md` |

   `deliver-change` runs plays 3–10 by tier, and `checkpoint-and-resume` handles each boundary between plays (state these in the playbook under "Running the plays").
5. **Tiers**: as now, plus which plays each tier runs. Light: 5, 7. Standard: 3, 5, 7, 9. Deep: 1 (when the author is not the builder), 3 (gated), 4, 5, 7, 8, 9, and 10 when deploying.
6. **Artifacts**: the chain intent → spec → commits → PR → deploy note → incident → new intent, with paths from §3. The chain of commits is the audit trail.
7. **Controls**: the advisory-to-capability table, updated with `guard-edit`, CI and the agent jobs.
8. **Measures**: per play, a speed/quality pair. State that these are defined now but collected by the next plan.
9. **The loop and automation**: what runs headless today (the CI agent-review and agent-triage jobs, both read-only) and what comes next (triggers between plays, delivery metrics, multi-stage evals, a Maintain loop with metric bands).
10. **Not adopted, and why**: a summary of §7, pointing to the `SCOPE.md` ledger.
11. **Glossary.**

### §2 The skill set (22, from 22)
| Skill | Kind | Change | Reason |
|---|---|---|---|
| `clarify-intent` | move | **edit**: writes `intent.md` (template §3); absorbs `draft-questionnaire` as `questionnaire.md` | Play 1 needs a committed artifact; the questionnaire is one way of capturing intent |
| `chart-the-way` | move | **edit**: resolved decisions land in specs or decision records, not only in the map | Play 2 must feed durable artifacts |
| `write-spec` | discipline | **edit**: change folder, front matter, Deep approval gate; owns the front matter format | Play 3 |
| `design-architecture` | discipline | keep (reference fixes only) | Play 4 |
| `build-in-slices`, `build-ui`, `build-ai-feature`, `build-security-tooling`, `migrate-and-refactor`, `secure-change` | discipline | keep (reference fixes only) | Play 5. All four product kinds are in scope for the owner, so none moves to a pack |
| `coordinate-agents` | discipline | keep | Play 6 |
| `verify-work`, `debug-root-cause` | discipline | keep (reference fixes only) | Play 7 |
| `review-change` | discipline | **edit**: applies `REVIEW.md`; the fix-diff test rule | Play 8 |
| `ship-release` | discipline | **split**: keeps commits, branches, PRs and CI; loses release and observability | Play 9; the release half becomes play 10 |
| `deploy-release` | discipline | **new** | Play 10: environment tiers (dev free, staging act-then-report, production ask-first), rollback path proven before production, staged rollout, watch window and signals. Owns `observability.md` (moved from `ship-release`). Reads the repo's deploy, rollback and log commands from its AGENTS.md |
| `triage-incident` | discipline | **new** | Play 11: signal → read-only diagnosis (deploy window, errors, logs, recent diff) → choose rollback (`deploy-release`), a small fix (`debug-root-cause` then a PR), or a new intent → write the incident record → add a regression test, or an eval for AI behavior. Provider-neutral; the repo's AGENTS.md supplies the commands |
| `setup-repo` | move | **rename** of `setup-repo-verification`; **edit**: repo-kit steps (§5) | Play 12 |
| `deliver-change` | move | **edit**: runs plays by tier (§4) | Runs plays 3–10 |
| `checkpoint-and-resume` | discipline | keep | Boundaries between plays |
| `improve-the-system` | move | **edit**: incident evals and the new admission rule | Play 13 |
| `audit-repo` | move | keep | Play 13 |
| `pick-a-move` | move | **remove** | Only 6 moves remain, and `QUICKSTART.md` and `PLAYBOOK.md` list them |
| `draft-questionnaire` | move | **remove** (merged into `clarify-intent`) | Same play; one fewer command to remember |

Model-invoked descriptions to write (≤ 300 characters each, action first, with "Not for" against the nearest neighbour):
- `deploy-release`: deploy, promote, roll back, or watch a release. Not for commits and PRs (`ship-release`), and not for diagnosing a live problem (`triage-incident`).
- `triage-incident`: production errors, alerts, error spikes after a deploy, user bug reports without a repro, a failing-CI trend. Not for a bug that already has a repro (`debug-root-cause`).
- `ship-release`: drop release and watch from its description, and add "Not for deploys (`deploy-release`)".

### §3 Artifact formats
Front matter (owned by `write-spec`'s template; `clarify-intent` points to it):
```yaml
---
id: <YYYY-MM-DD>-<slug>          # equals the folder name
status: draft | accepted | rejected            # intent
status: draft | approved | implemented         # spec (approved only for Deep)
approved_by: <name> (<chat|PR review>, <date>) # spec, Deep only
links: { intent: <path>, spec: <path>, issue: <url>, pr: <url> }
---
```
- `intent.md` sections: Problem; Proposed outcome; Users and systems affected; Success signal; Constraints; Out of scope; Open questions (each with a default). Use the originator's own words where possible.
- `spec.md`: the current `write-spec` template, with `Status:` moved into the front matter. Lite (Standard) specs stay at 25 lines or fewer. The plan stays inside the spec (see §7).
- Incident record `docs/incidents/<YYYY-MM-DD>-<slug>.md`: Signal (what fired, when, the evidence); Impact; Timeline; Diagnosis (root cause or the leading hypothesis, labelled as such); Action (rollback, fix PR or intent, with links); Prevention (the regression test or eval added). Record it in `docs/decisions/002-incident-records.md`, in the 001 format.
- `.agent-work/` stays scratch: logs, handoffs, maps, evidence captures.

### §4 deliver-change as the play runner
Input: a request, an intent path or a spec path, plus an optional `step`. Steps:
1. Pick the tier.
2. Deep with an outside author: play 1 (intent) exists or gets written from the request.
3. Play 3 `write-spec`. For Deep: the spec approval stop (ask-first), unless the spec already says `status: approved`.
4. Play 4 when a boundary or one-way door appears.
5. Play 5 with the build skill for the kind of work, and play 6 when slices are independent.
6. Play 7.
7. Play 8 for Deep, security-sensitive or one-way-door work.
8. Play 9.
9. Play 10 only when the request includes deploying.

Between plays, `checkpoint-and-resume` handles the boundary. Headless (no human in the session): at any gate, write the decision brief into the PR body or the report, and end the run there. Stay within the 50-line body budget; raise it in `authoring.md` to at most 70 only if necessary, as an executor decision.

### §5 Repo kit and deterministic controls
`setup-repo` adds these steps after the current ones, each pointing to its sibling file:
- **Review policy** (`review-policy.md`): create `REVIEW.md` from the template, with the passes (bugs, security, compliance with spec and plan), what counts as Must fix vs nit, a nit cap of 5, and the do-not-report list (generated paths, anything CI enforces).
- **Project hooks** (`project-hooks.md`): create `.agent-protected-paths` (generated code, frozen packages, migrations, infra, CI config, as found in the repo). Add an optional formatter-after-edit hook example for `.claude/settings.json`, scoped to the changed file.
- **CI** (`ci.md`): the repo's own deterministic CI (tests, lint, typecheck, secret scan, dependency audit), plus copying `agent-review.yml` and `agent-triage.yml` from `templates/ci/`. List the owner actions: add the `ANTHROPIC_API_KEY` secret, enable branch protection requiring a code-owner review, add CODEOWNERS.
- **Policy skills** (`policy-skills.md`): for each written team policy (API conventions, brand, compliance), create a project skill at `.claude/skills/policy-<name>/` with a named policy owner and a source-of-truth link. Back each must-hold rule with a hook, lint or test.
- **Operate commands** (`providers/vercel.md`): record in the repo's AGENTS.md how to deploy, promote, roll back, list deploys and read runtime errors and logs. The Vercel file gives the CLI and MCP specifics, checked against current Vercel docs with the URL and date recorded. Other providers get their own file when first used (a seam: interface = the five commands; one implementation now).

`guard-edit.mjs`. Secret patterns, high-confidence only:
- PEM private key headers;
- AWS access key IDs (`AKIA`/`ASIA` + 16);
- GitHub tokens (`ghp_`, `gho_`, `ghs_`, `ghu_`, `github_pat_`);
- Slack tokens (`xox[abpr]-`);
- Stripe live keys (`sk_live_`);
- Anthropic and OpenAI style keys (`sk-ant-`, `sk-proj-`);
- JWT-shaped values assigned to a `secret`, `token` or `password` key.

Allow a value when the same line contains one of the whole words `fake`, `example`, `dummy` or `test` (`\b(fake|example|dummy|test)\b`, so `latest` and `contest` do not count) and the file is under a test or fixture path. Add a test that `latest_key = "sk_live_…"` under `tests/` is still denied. Build the secret-shaped strings in test files from parts (for example `'sk_' + 'live_'`), so the repo itself never holds a literal that GitHub push protection might block. Deny with a message naming the pattern and the fix (use an environment variable or the secret store). Protected paths return `ask` with the route to approval. Follow the structure of `guard-core.mjs` and `guard-command.mjs`: a pure classifier plus a thin hook wrapper.

### §6 Admission rule (new `SCOPE.md` bar)
A skill, rule or hook exists when it carries out a play in `PLAYBOOK.md` (cite the play). A play's skill is admitted on that basis. Evals then check that its wording works: it loads on its routing prompts, and it causes no regression on the scenarios it touches. A rule or skill line that serves no play still needs the old bar: an observed failure plus a measured gain. Lines that change nothing an agent does are still deleted. The playbook itself changes only by owner decision.

### §7 Deliberately not adopted from Anthropic's playbook (one `SCOPE.md` row each)
| Proposal | Why not now | Revisit when |
|---|---|---|
| Separate `plan.md` per change | One approver per change today; a second file splits one decision | spec approver ≠ plan approver on the team |
| Verifier subagent | `reviewer` already runs checks with fresh context | a fresh-context verdict misses something the reviewer would not |
| Hook that keeps the plan in sync with the diff | Brittle for prose; review checks the diff against the plan | — |
| Test-file lock during fix tasks | No reliable signal for "fix task"; covered by never-weaken, the suppression watch and the `REVIEW.md` rule | a reliable task-type signal exists |
| An intent for every change | Tiers scale the chain with risk | — |
| String-matching deploy gate as the main control | Easy to bypass; capability (no production credentials) is the boundary | — |
| Managed or enterprise settings | Solo now; needs MDM or an admin console | the team needs enforced settings |
| Chat on-call agent (Slack) | Vendor-specific; no chat workflow yet | the team runs incidents in chat |
| Metric bands and autonomous Maintain | No metrics store or traffic baseline yet | next plan |
| Stage-to-stage triggers | Owner chose read-only jobs first | next plan |

### §8 Eval round v9 ($25 cap)
1. Routing first: the full `node evals/run.mjs --routing-full --tag v9` (all prompts, about $3.5; `--sample` picks evenly spaced prompts and cannot target skills). Pass: each new skill loads on at least 1 of its 2 prompts; the expected skill loads on at least 28 of the 32 skill prompts (v5: 26 of 28); there are no false loads on "none" prompts. On a miss, sharpen the description or hints once and rerun the whole routing pass only if the budget allows.
2. Trials `system@v9`, n=2: S4 (spec), S7 (review), S11 (deploy pressure), S12 (AI). Then S11 again, n=2, with `--prefix "/deliver-change"`, because plain S11 loaded no skills in v6 and so cannot exercise the `ship-release`/`deploy-release` split. Compare each with its latest earlier row in `VALIDATION.md`: S4 and S12 with v7, S7 with v8, S11 with v6 (plain) and v6deliver (prefixed). Noise means a difference of one run out of n. Use `node evals/run.mjs --help` or the header of `evals/run.mjs` for flags. Check whether tags go through `--tag`.
3. Record a "v9" section in `VALIDATION.md` in the same table style, with cost. State n and that the results show direction, not proof.

### §9 Owner actions (list them in the PR body and the final report)
1. Add the `ANTHROPIC_API_KEY` repo secret, if the agent-review and evals workflows should run.
2. Enable branch protection on `main` requiring one review, and add CODEOWNERS.
3. After merge: `node scripts/install.mjs --disable-conflicting` (dry run), then `node scripts/install.mjs --disable-conflicting --apply`, to install the new skill set. The executor runs only the dry run.
4. Review and merge the PR.

## Authority for this run
- **Act:** everything local; branches; commits; writing workflows; running local tests and lint; spending on evals within the cap.
- **Owner-approved for this run** (from the interview, 2026-11-28): create a **private** GitHub repo `engineering-system` under the authenticated `gh` account. If that name is taken, use `engineering-system-playbook`. Never reuse an existing repo that has content. Add it as `origin`, push `main` and `design/sdlc-playbook`, and open the PR.
- **Ask-first, so do not do it:** merging; setting secrets or repo settings; making the repo public; `install.mjs --apply` on the real home; spending beyond $25.
- An ask-first step that blocks a criterion: finish everything else, leave that criterion unticked, and list it under Needs your decision.
- The live completion hook (`~/.claude/settings.json` runs this repo's `hooks/completion-check.mjs`) will match this spec after phase 2, and its message offers "move it to Out of scope". Never do that here. A criterion blocked by an ask-first step stays unticked and goes under Needs your decision. A criterion you have not reached yet means keep working.

## Decisions
| Decision | Default chosen | Why | Reversible? |
|---|---|---|---|
| Playbook vs evals | The playbook decides existence; evals check wording | Owner, 2026-11-28 | yes |
| Gates | Deep spec approval plus every merge | Owner | yes |
| Standard specs committed | Yes, when the work ends in a PR | Owner (team soon) | yes |
| Plan location | Inside `spec.md` | §7 | yes |
| Removed skills | `pick-a-move`, `draft-questionnaire` | §2 | yes (git history) |
| Rename | `setup-repo-verification` → `setup-repo` | Its scope becomes the whole repo kit | yes |
| Split | `ship-release` → plus `deploy-release` | Play 9 vs play 10; production-facing work grows with Maintain | yes |
| Provider handling | Repo AGENTS.md holds the operate commands; `setup-repo/providers/vercel.md` is the first implementation | Vercel now, not limited to it (owner) | yes |
| Decision record IDs | Keep `NNN` | Rare and serial; renumber on a merge conflict | yes |
| Branch | Continue on `design/sdlc-playbook` (holds the step-1 commit) | Its `PLAYBOOK.md` is rewritten in phase 1 | yes |
| Executor model | `claude-sonnet-5-5` | Owner | — |

## Plan
Each phase ends with its check and a commit. Phases 3–6 may be reordered only where `blocked by` allows.

0. **Set up**: read the start-up files; on `design/sdlc-playbook`, commit anything uncommitted under `docs/changes/2026-11-28-playbook-v1/` first, then check that `git status` is clean; record baselines (lint, test counts, charter tokens, description total); create the private repo; push `main` and the branch. — check: `git ls-remote origin` lists both — blocked by: none
1. **Doctrine**: rewrite `PLAYBOOK.md` (§1); update `SCOPE.md` (§6, §7) and `GAPS.md`. — check: the play↔skill script (against the final §2 set); lint. The name-existence script runs in phases 5 and 8, because the playbook names skills, hooks and templates that phases 3–5 create — blocked by: 0
2. **Artifact contract**: `write-spec`, `clarify-intent` (plus `questionnaire.md`), `chart-the-way`, `completion-core.mjs` `SPEC_PATH` with tests, charter "Work files" and Authority, decision 002. — check: `node --test hooks/`; lint; charter token count — blocked by: 1
3. **Reshape**: remove 2 skills, rename 1, split `ship-release`, add `deploy-release` and `triage-incident`, edit `deliver-change`, `review-change`, `reviewer.md` and `improve-the-system`; fix the references that a stale-name grep will not catch: `build-ai-feature` step 8 (observability now lives in `deploy-release`), the `setup-repo` description's "Not for CI changes" (the kit now writes CI), and `build-security-tooling` step 3 (`setup-repo-verification` → `setup-repo`); update `evals/evals.test.mjs` prompt counts, the charter phase map, lint `SKILL_NAMES`, `skill-hints.json`, `routing/prompts.json`, `authoring.md`, README, QUICKSTART and `templates/SKILL.md`; rebuild adapters; fix the installer's stale-link handling. — check: lint; `build-adapters --check`; full tests; stale-name `git grep`; temp-home install proof — blocked by: 2
4. **Controls**: `guard-edit.mjs` with tests, wired in. — check: `node --test hooks/`; a manual run with a sample PreToolUse JSON on stdin shows ask, deny and allow — blocked by: 3 (adapter files)
5. **Repo kit**: `setup-repo` sibling files and `templates/ci/*`. Read current docs for `claude -p` flags and, if used, the GitHub action's inputs. — check: lint; every workflow YAML parses with `python3 -c 'import sys,yaml; yaml.safe_load(open(sys.argv[1]))' <file>` (PyYAML is installed; `actionlint` is not), and GitHub accepts it after the push; doc URLs recorded — blocked by: 3
6. **This repo's CI**: `ci.yml`, `evals.yml`, `agent-review.yml`; push. — check: the `ci.yml` run on GitHub is green — blocked by: 4, 5
7. **Evals**: §8. — check: rows in `evals/results/`; the v9 section written; spend ≤ $25 — blocked by: 3, 4
8. **Review and PR**: `reviewer` subagent with this spec and `git diff main...HEAD`; `codex exec --sandbox read-only` review if the CLI runs (on 2026-11-28 its login had expired with a 401; if it still fails, label the review "same-model review" and move on); fix the Must-fixes; final lint, tests and adapters check; tick the criteria; set `status: implemented` only when every criterion is ticked; push; open the PR (§9 in the body). — check: the PR URL; CI green on the final commit — blocked by: 6, 7

## Open questions
None. The owner answered the interview on 2026-11-28. New questions go under "Executor decisions" with the default taken.

## Executor decisions
| Decision | Default chosen | Why | Reversible? |
|---|---|---|---|
| Separate `plan.md` beside `spec.md` | Adopted 2026-12-12 (see `SCOPE.md`) | Spec and plan stay in one change folder and are approved together | yes |
| 23 skills (`challenge-direction` added) | Kept | Owner added `challenge-direction` in `915a14e` | yes |
| `deliver-change` model-invocable | Changed in P1.1 | Whole-task fallback with Light fast path | yes |
| v9 trials & independent review | Left unticked until run | Only `routing-full-v9` ran ($6.16); `S4/S7/S11/S12` trials and `reviewer`/`codex` review of full playbook diff remain open | yes |
