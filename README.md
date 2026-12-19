# Engineering System

Operating rules, skills and subagents that make AI coding agents work like a disciplined engineering team. Agents:

- decide and act within clear authority limits;
- write specs for non-trivial work;
- verify with evidence;
- report concisely to the owner.

It targets Claude Code (full support), Codex (rules, skills, agents, guard hook), and OpenCode V2 (rules, skills, agents, `skill-hint` plugin) from a single source. Pi and Antigravity get rules and skills only.

## Layout
| Path | Purpose | Loaded |
|---|---|---|
| `PLAYBOOK.md` | The master design, for people: stages, the 13 plays with artifact, gate, skill, control and measure | Never (not agent context) |
| `docs/decisions/`, `docs/changes/`, `docs/incidents/` | Decision records, each change's intent and spec, incident records | Never |
| `core/AGENTS.md` | Global operating rules: judgment, depth tiers, evidence, recovery, authority, reporting | Always (~2.2k tokens) |
| `skills/<name>/SKILL.md` | 24 situational skills (Agent Skills format) | Description always; body on demand |
| `skills/<name>/*.md` | Detail referenced by a skill | Only when the skill points to it |
| `agents/` | `reviewer` and `investigator` subagent definitions (Claude Code format; adapters translate) | When delegated to |
| `hooks/` | `guard-command` (ask-first commands), `guard-edit` (protected paths, secrets), `completion-check` (verify before stopping), `skill-hint` | Event-driven |
| `adapters/` | Generated per-agent glue. Do not edit; run `scripts/build-adapters.mjs` | At install |
| `scripts/` | `lint.mjs`, `build-adapters.mjs`, `install.mjs`, `workspace.mjs`, `learn.mjs`, `usage-report.mjs`, `ci-local.mjs`, `check-playbook.mjs`, `packs.mjs`, `browser.mjs` (headless Chrome over CDP, zero deps), `detach.mjs` (SIGTERM-proof background runs). Dry-run by default where mutating | Maintenance |
| `templates/` | The skill template and read-only CI agent jobs for product repos (`templates/ci/`) | Copied by `setup-repo` |
| `.github/workflows/` | CI for this repo: checks on every push, manual evals, agent PR review | CI |
| `evals/` | Scenarios, harness and results comparing against baseline agents | Validation |

## Skills
24 skills: 18 model-invoked and 6 owner-invoked (marked). Owner-invoked skills cost no context until typed; `deliver-change` calls the model-invoked plays by name, so play order does not depend on routing. What gets in: `SCOPE.md`. New here: `QUICKSTART.md`.
| Phase | Skill | Use when |
|---|---|---|
| Define | `clarify-intent` (owner-invoked) | Interview, write the intent, or draft a questionnaire for someone else |
| Define | `write-spec` | Standard or Deep work: the spec and plan define "done" |
| Define | `design-architecture` | Boundaries, data models, interfaces, one-way doors |
| Build | `build-in-slices` | Writing code and tests in verified slices |
| Build | `build-ui` | UI components and flows, checked in a real browser |
| Build | `build-ai-feature` | Code that calls LLMs or runs agents |
| Build | `build-security-tooling` | Scanners, pentest tools, posture management, detections |
| Verify | `verify-work` | Before declaring done, or when a claim rests on a number |
| Verify | `debug-root-cause` | Any bug, failure, flake or incident |
| Review | `review-change` | Independent review of a change, and PR reviews |
| Review | `review-design` | Fresh-context persona review of a spec or design doc before approval |
| Review | `secure-change` | Auth, input, secrets, data, dependencies |
| Review | `audit-repo` (owner-invoked) | Whole-repo audit, bloat and shortcut ledger |
| Ship | `ship-release` | Commits, branches, PRs, CI |
| Ship | `deploy-release` | Deploy, rollout, rollback, post-launch watch, observability |
| Maintain | `triage-incident` | Production errors, alerts, bug reports without a repro |
| Ship | `migrate-and-refactor` | Changes with live callers or stored data |
| Run | `coordinate-agents` | Parallel or delegated work |
| Run | `deliver-change` | Run a task end to end by tier, calling the skills by name (Light skips the plays) |
| Run | `checkpoint-and-resume` | Pausing, handing off, resuming, crossing a phase boundary |
| Define | `chart-the-way` (owner-invoked) | Work too big for one session: a map of decision tickets |
| Define | `challenge-direction` (owner-invoked) | Test a direction's assumptions against evidence and rewrite the decisions, specs and docs it overturns |
| Run | `setup-repo` (owner-invoked) | One-time repo kit: verify skill, review policy, protected paths, CI, operate commands |
| Run | `improve-the-system` (owner-invoked) | Turning repeated mistakes into checks or rule edits |

Licensed under MIT (see `LICENSE`); derived ideas are credited in `NOTICE`. Maintainers: see `skills/improve-the-system/authoring.md` and `templates/SKILL.md`.

## Install
Nothing is installed automatically. The installer is a dry run by default and backs up every path it touches to `~/.engineering-system-backup/<timestamp>/`.

```sh
node scripts/build-adapters.mjs                      # regenerate adapters (lint runs --check)
node scripts/install.mjs --disable-conflicting   # dry run (default agents: claude-code,codex): prints every action and the keep/move list
node scripts/install.mjs --disable-conflicting --apply
node scripts/install.mjs --check [--agent ...]      # read-only health check: missing/stale/dangling links, hooks, agents, plugins
node scripts/install.mjs uninstall --apply           # restore the latest backup
node scripts/ci-local.mjs                            # local CI: lint, adapter check, playbook check, tests
```

Requirements: Node.js 22+; a Chrome/Chromium binary only if you use the `browser-qa` pack skills. `--check` changes nothing and exits 1 if anything is missing, stale or dangling. gstack skills are removed by default on install — detected by the `gstack`/`gstack-` name prefix or the `(gstack)` tag in the skill's frontmatter, across `.claude/skills`, `.codex/skills`, `.agents/skills`, `.config/opencode/skills`, `.gemini/config/skills` and `.cursor/skills` — and moved to the backup folder, never deleted. Pass `--keep-gstack` to leave them in place. `--disable-conflicting` additionally detects and backs up every other non-system skill in `.agents/skills` plus gstack's overlapping process skills; skip it if you do not use `gstack`. Installing OpenCode alongside other agents prunes stale system-skill links left in `~/.config/opencode/skills` (foreign links are kept and reported). Options: `--agent claude-code,codex` (default), `opencode` (rules, skills, subagents, V2 `skill-hint` plugin — requires OpenCode V2, not V1 `1.x`), `pi` (rules and skills only, experimental), `antigravity` (rules and skills only), or `all`; `--home <dir>` (use a temp dir to rehearse). See `adapters/CAPABILITIES.md` for what is verified.

## Skill packs (per-project switch)
Skills you only need on some projects live in a pack folder outside every global skill directory, so they cost no context until switched on. Packs: `business` (startup and strategy), `web-design`, `browser-qa`. Manifests are in `packs/`. `browser-qa` is owned: its six skills (`browse`, `qa`, `qa-only`, `scrape`, `canary`, `benchmark`) are written in `packs/browser-qa/src/` and drive `scripts/browser.mjs`, a zero-dependency headless-Chrome CLI installed as `~/.engineering-system/bin/browser`. The `business` and `web-design` packs still snapshot external skills — see `docs/analysis/2026-12-19-gstack-coverage.md` for the dependency map and replacement candidates. Dry run by default.

```sh
node scripts/packs.mjs build business --apply                       # snapshot the pack's skills into ~/.agent-packs
node scripts/packs.mjs enable business --project ~/code/app --apply # link into that project's .claude/skills and .agents/skills
node scripts/packs.mjs disable business --project ~/code/app --apply
node scripts/packs.mjs status --project ~/code/app
```
Enabling only adds symlinks (listed in the project's `.git/info/exclude`, so nothing is committed) and never overwrites a real folder; disabling removes only those links. Restart the agent session after switching.

## Coexisting with other skills
Keep one owner per topic. If another pack already has a skill for a topic below, disable or uninstall that one, or leave it owner-invoked only. Keep tools that do not overlap (browser QA, PDF, diagrams, design). For the full gstack-by-gstack coverage map — what we cover, what is partial, and which gaps are candidates for future plays — see `docs/analysis/2026-12-19-gstack-coverage.md`.

| Ours | Overlapping kinds of skill | Recommendation |
|---|---|---|
| `review-change` | PR-review, code-review | Keep ours; drop the other, or call it by hand |
| `debug-root-cause` | investigate, debug | Keep one |
| `ship-release`, `deploy-release` | ship, deploy, land | Keep one; do not run two release flows |
| `write-spec` | spec | Keep one |
| `secure-change` | security-review, CSO | Keep ours for changes; a separate audit tool is fine by hand |
| `checkpoint-and-resume` | context-save, context-restore | Keep one |
| `guard-command` hook | careful, guard | Keep the hook; drop the skill |
| `audit-repo`, `verify-work` | health, QA | Keep ours; browser QA tools stay |
| `improve-the-system` | learn, retro | Keep one |

**After installing:** run `/context` to see the skill description budget, and `/hooks` to confirm the four hooks (command guard, edit guard, completion check, skill hint).

**Install order:**
1. Claude Code first: `node scripts/install.mjs --agent claude-code --dry-run`, then apply.
2. Use it for a week.
3. Then Codex; verify `/hooks` there.
4. OpenCode and Pi last.

## Status
Validation results are in `VALIDATION.md`. How it was measured: each eval scenario runs a real agent against a fixture repo, with and without the system, and grades the result with hidden tests plus a rubric judge. Samples are small (n=1 to 2 per cell), so read results as direction, not proof.

Support level: Claude Code is verified end to end. Codex hooks are unverified until `/hooks` shows them trusted. OpenCode V2 (`~/.opencode/bin/opencode` v2.4.3) installs rules, skills, subagents (`reviewer`, `investigator`), and `skill-hint.ts`; live prompt mutation still needs an API-credited session. Pi and Antigravity install rules and skills only (`--agent pi`, `--agent antigravity`). The OpenCode guard plugin is not installed; use `permission.bash` deny rules in `opencode.jsonc` for `rm -rf` and force pushes instead (tested: they block).

## Usage ledger

`node scripts/usage-report.mjs --days 30` counts which skills were actually used per agent and lists installed skills with no use. It reads local history read-only and writes `~/.engineering-system/usage/report-<date>.md`. It keeps names and counts only: no prompt text, no file content. The skill-hint hook appends a timestamp and skill names to `~/.engineering-system/usage/hints.log`; set `ES_USAGE_LOG=0` to turn that off. Run the report monthly and review idle skills before removing any: no use in the history is not proof of no value.
