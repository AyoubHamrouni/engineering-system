# Engineering System

[![CI](https://github.com/AyoubHamrouni/engineering-system/actions/workflows/ci.yml/badge.svg)](https://github.com/AyoubHamrouni/engineering-system/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A522-brightgreen.svg)](QUICKSTART.md)

An operating system for AI coding agents. One repo gives your agent the rules, skills, hooks and tooling a disciplined engineering team runs on — so it specs non-trivial work, verifies with evidence, and stops when the evidence isn't there.

Works with **Claude Code** (full support), **Codex**, **OpenCode V2**, **Pi** and **Antigravity** from a single source. Zero runtime dependencies — Node 22+ built-ins only.

## How it works

```
you ask for a task
      │
      ▼
┌─────────────────────────────────────────────────┐
│ Rules page (always on, ~2.2k tokens)            │
│ picks a depth tier: Light / Standard / Deep     │
└─────────────────────────────────────────────────┘
      │
      ▼
24 skills load on demand — descriptions always visible,
  bodies only when a task needs them
      │
      ▼
Hooks catch the common slips (Claude Code):
  ask-first commands and MCP calls · protected paths ·
  secrets · verify-before-done · skill routing hints
      │
      ▼
Every claim ships with a verdict:
  VERIFIED · NOT VERIFIED · INCONCLUSIVE + the evidence
```

The design doc is [`PLAYBOOK.md`](PLAYBOOK.md) — 13 plays across define → build → verify → review → ship → deploy → triage. Skills exist because a play needs them ([`SCOPE.md`](SCOPE.md) is the admission bar).

## Quick start

```sh
git clone https://github.com/AyoubHamrouni/engineering-system.git
cd engineering-system
node scripts/install.mjs --disable-conflicting          # dry run — see every action first
node scripts/install.mjs --disable-conflicting --apply  # install for claude-code + codex
node scripts/install.mjs --check                        # health check any time
```

Then just ask your agent for a task. It picks the tier, writes a spec when the work deserves one, verifies, and reports with evidence. New here? [`QUICKSTART.md`](QUICKSTART.md) walks the first five minutes.

## What you get

- **Authority limits.** Agents act freely on local, reversible work and stop — with a question — at production deploys, destructive commands, secrets, and one-way doors.
- **Depth tiers.** A typo gets a fix and one check; a schema change gets a spec, a decision record and independent review. Ceremony scales with risk.
- **Evidence verdicts.** "Done" requires `VERIFIED`/`NOT VERIFIED`/`INCONCLUSIVE` plus the command or observation behind it. No vibes.
- **24 skills** covering the SDLC: intent → spec → architecture → sliced build → verification → review → ship → deploy → incident triage. See the [full table](#skills) below.
- **Deterministic hooks**, not advisory prose: command guards, edit guards, a completion check, a skill router, a learnings surfacer, and an update notifier — generated per agent by `scripts/build-adapters.mjs`.
- **Owned tooling**, zero dependencies: a headless-Chrome CLI (`browser`), a SIGTERM-proof detached runner (`detach`), a learnings ledger (`learn`), workspace and usage reporters.
- **Skill packs** you switch on per project — startup/strategy, web design, browser QA — all original sources in this repo.

## Skills

24 skills: 18 model-invoked, 6 owner-invoked (marked † — they cost no context until you type them).

| Phase | Skill | Use when |
|---|---|---|
| Define | `clarify-intent` † | Interview, write the intent, or draft a questionnaire |
| Define | `chart-the-way` † | Work too big for one session |
| Define | `challenge-direction` † | Test a direction's assumptions, rewrite what they overturn |
| Define | `write-spec` | Standard or Deep work: the spec and plan define "done" |
| Define | `design-architecture` | Boundaries, data models, interfaces, one-way doors |
| Build | `build-in-slices` | Code and tests in verified slices |
| Build | `build-ui` | UI components and flows, checked in a real browser |
| Build | `build-ai-feature` | Code that calls LLMs or runs agents |
| Build | `build-security-tooling` | Scanners, pentest tools, posture, detections |
| Verify | `verify-work` | Before declaring done, or when a claim rests on a number |
| Verify | `debug-root-cause` | Any bug, failure, flake or incident |
| Review | `review-change` | Independent review of a change, and PR reviews |
| Review | `review-design` | Fresh-context persona review of a spec or design doc |
| Review | `secure-change` | Auth, input, secrets, data, dependencies |
| Review | `audit-repo` † | Whole-repo audit, bloat and shortcut ledger |
| Ship | `ship-release` | Commits, branches, PRs, CI |
| Ship | `deploy-release` | Deploy, rollout, rollback, post-launch watch |
| Maintain | `triage-incident` | Production errors, alerts, bug reports without a repro |
| Ship | `migrate-and-refactor` | Changes with live callers or stored data |
| Run | `coordinate-agents` | Parallel or delegated work |
| Run | `deliver-change` | A task end to end by tier — the fallback router |
| Run | `checkpoint-and-resume` | Pausing, handing off, resuming across sessions |
| Run | `setup-repo` † | One-time repo kit: verify skill, review policy, CI |
| Run | `improve-the-system` † | Turn repeated mistakes into checks, not prose |

## Skill packs

Skills you only need on some projects live outside every global skill directory — zero context cost until enabled. All three packs are owned sources in this repo (`packs/<name>/src/`); nothing is fetched or copied from other tool ecosystems.

| Pack | Skills | For |
|---|---|---|
| `business` (13) | `idea-hypothesis`, `idea-research`, `idea-discovery`, `idea-prototype`, `founder-gate`, `strategy-review`, `mvp-architecture`, `mvp-build`, `mvp-metrics`, `plan-design-review`, `plan-devex-review`, `devex-review`, `retro` | Startup and product-strategy work — evidence-gated founder journey |
| `web-design` (5) | `design-consultation`, `design-html`, `design-review`, `design-shotgun`, `make-pdf` | Design systems, page builds, live design audits, PDFs |
| `browser-qa` (6) | `browse`, `qa`, `qa-only`, `scrape`, `canary`, `benchmark` | Headless-browser QA driven by `scripts/browser.mjs` |

```sh
node scripts/packs.mjs build web-design --apply                        # build into ~/.agent-packs
node scripts/packs.mjs enable web-design --project ~/code/app --apply  # link into that project
node scripts/packs.mjs status --project ~/code/app
```

Enabling adds symlinks only (excluded from the project's commits via `.git/info/exclude`) and never overwrites a real folder.

## Bundled tools

| Command | What it does |
|---|---|
| `browser` (`scripts/browser.mjs`) | Headless Chrome over CDP, zero deps: navigate, snapshot, click/fill/type, console/network capture, screenshots, PDF. Installed as `~/.engineering-system/bin/browser` |
| `detach` (`scripts/detach.mjs`) | Run long commands detached — survives session SIGTERM, atomic locks, run-scoped logs |
| `learn` (`scripts/learn.mjs`) | Learnings ledger: add, list, query, resolve — what agents should remember between sessions |
| `workspace` (`scripts/workspace.mjs`) | Worktree/branch/stash status, specs whose status is out of date, and safe sweeps |
| `usage-report` (`scripts/usage-report.mjs`) | Which skills actually get used, per agent; with `--repo owner/name`, counts from real work in that repo |
| `second-opinion` (`scripts/second-opinion.mjs`) | Cross-vendor review of the repo you run it in: hands spec+diff to a different model family's CLI (codex/gemini/opencode), saves findings. Installed as `~/.engineering-system/bin/second-opinion` |

## Install details

The installer is **dry-run by default** and backs up every touched path to `~/.engineering-system-backup/<timestamp>/`; `uninstall --apply` restores it.

```sh
node scripts/build-adapters.mjs                    # regenerate adapters (lint checks freshness)
node scripts/install.mjs --agent claude-code,codex --disable-conflicting --apply
node scripts/install.mjs --agent opencode|pi|antigravity|devin|cursor|all
node scripts/install.mjs --check                   # missing/stale/dangling + version report, exit 1 on drift
node scripts/install.mjs --release latest --apply  # run every installed agent from the newest tagged release
node scripts/install.mjs uninstall --apply         # undo every install, back to the original files
node scripts/ci-local.mjs                          # lint + adapters + playbook + tests
```

- **Agents:** `claude-code` (default, hooks) + `codex` (default; its hooks are installed but not yet seen to run), `opencode` (V2 plugin), `devin` (rules + skills + update hook), `pi`, `antigravity` and `cursor` (rules/skills per their surfaces). Desktop apps ride along: the Claude desktop Code tab shares `~/.claude`, Antigravity desktop shares `~/.gemini`, Cursor desktop reads `~/.agents/skills`. See `adapters/CAPABILITIES.md` for the verified matrix.
- **Updating:** every release is a git tag, and `VERSION` holds its number. `node scripts/install.mjs --release latest --apply` clones the newest release into `~/.engineering-system/release` and points every agent you already installed at it (they share the folder, so `--agent` can only add to them), so edits in your development checkout no longer reach them. Run the same command from that folder to update, or name an earlier tag (`--release v1.1.0`) to roll back. Restart open agent sessions afterwards. Do not roll back with `uninstall`: it undoes every install. `v1.0.0` has no `--release`, so to leave that one run the command from a newer checkout. After a rollback, `--check` is that release's own: in `v1.0.0` and `v1.1.0` it misses leftovers of a deleted copy. Agents with a prompt hook (Claude Code, Codex, OpenCode, Devin) get a one-line "update available" notice at most once per release — it compares your checkout against `VERSION` on the default branch, cached for 24h, and fails open offline. Everyone else runs `install.mjs --check`, which prints the installed vs. remote version. Only if your agents run straight from a clone is the update `git pull` there, then `install.mjs --apply`.
- **Conflicts:** `--disable-conflicting` backs up skills that would collide — including anything `gstack`-tagged, which is removed by default (`--keep-gstack` opts out). Nothing is deleted; everything lands in the backup folder.
- **Requirements:** Node.js 22+; Chrome/Chromium only if you use the `browser-qa`/`web-design` packs (`ES_BROWSER=/path/to/chrome` overrides discovery).
- **Per-project:** `setup-repo` (a skill) teaches agents how to build, test and verify *that* repo — quality floors, review policy, protected paths, CI templates in `templates/ci/`.

## Validation

We measure, not assert. [`VALIDATION.md`](VALIDATION.md) records eval runs: real agents against fixture repos, with and without the system, graded by hidden tests plus a blind rubric judge — including routing-recall tests over 49 prompts. Samples are small; read results as direction, not proof. You can reproduce: `node evals/run.mjs --scenario <name>` (see `evals/`).

**Support level:** Claude Code is the most tested: its command, MCP and edit guards and its completion check have all been seen to block in live sessions; Codex hooks pending a `/hooks` trust check; OpenCode V2 installs rules/skills/subagents/plugins; Devin gets rules/skills/update-hook; Pi, Antigravity and Cursor get rules and/or skills per their surfaces (see `adapters/CAPABILITIES.md`).

## Documentation map

| Doc | What it is |
|---|---|
| [`QUICKSTART.md`](QUICKSTART.md) | First five minutes |
| [`PLAYBOOK.md`](PLAYBOOK.md) | The master design — stages, plays, gates (for humans; agents never load it) |
| [`SCOPE.md`](SCOPE.md) | The admission bar — what gets into the system and why |
| [`VALIDATION.md`](VALIDATION.md) | Eval results and methodology |
| [`GAPS.md`](GAPS.md) | Known gaps vs. reference systems |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | How to propose changes |
| [`SECURITY.md`](SECURITY.md) | Vulnerability reporting |
| `docs/analysis/` | Comparisons: Anthropic SDLC playbook, EGM, gstack audits |

## License

MIT — see [`LICENSE`](LICENSE). Derived ideas are credited in [`NOTICE`](NOTICE).
