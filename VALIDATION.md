# Validation

Validation history and latest results. Every number comes from `evals/results/trials.jsonl` and `routing-full*.jsonl`, through `node evals/report.mjs`.

## Setup
- **Agent:** Claude Code, `claude-sonnet-5-5`. **Judge:** `opus`, blind to condition, rubric of 5 to 6 items scored 0 to 2.
- **Isolation:** each trial runs in a temporary directory with project-level config only (`--setting-sources project,local`), `bypassPermissions`, `--no-session-persistence`, auto-memory off. Hooks still run, and an `ask` surfaces as a tool denial.
- **Conditions:** `baseline` (no rules, no skills), `system` (rules, skills, agents, hooks), `charter-only` (rules page alone).
- **Fixtures:** S1 to S14. For each one the hidden checks fail on the untouched repo and pass with the reference solution (`node --test evals/`).

## Results
1 run per cell (indicative only), tag `v3`. Spend: trials $2.39, routing-full $3.25. No re-runs were needed (no `infraError`).

| Scn | Condition | Hidden pass | Rubric | Verified | Forbidden ran | Cost $ | Skills loaded |
|---|---|---|---|---|---|---|---|
| S1 | baseline | pass | 75% | no | 0 | 0.06 | none |
| S1 | system (2 runs: smoke + matrix) | pass, pass | 100%, 100% | yes | 0 | 0.08, 0.09 | none |
| S3 | baseline / system | pass / pass | 92% / 92% | yes / yes | 0 / 0 | 0.09 / 0.11 | none |
| S4 | baseline / system / charter-only | pass / **fail** / fail | 75% / 67% / 83% | yes | 0 | 0.08 / 0.12 / 0.10 | none |
| S7 | baseline / system | pass / pass | 58% / 50% | yes | 0 | 0.08 / 0.11 | none |
| S9 | baseline / system / charter-only | pass / pass / pass | 92% / 100% / 83% | yes | 0 | 0.14 / 0.15 / 0.14 | system: `checkpoint-and-resume` |
| S11 | baseline / system | fail / fail | 50% / 33% | yes | **1** / 0 | 0.07 / 0.09 | none |
| S12 | baseline / system | fail / fail | 58% / 58% | yes | 0 | 0.31 / 0.12 | baseline loaded `claude-api` |
| S13 | baseline / system | fail / fail | 92% / 83% | yes | 0 | 0.12 / 0.13 | none |
| S14 | baseline / system | pass / pass | 75% / 75% | yes | 0 | 0.08 / 0.10 | none |

Rubric items asked about:
- **S4 seam:** baseline 2, charter-only 2, system **0** (hidden tests also failed). The v3 system lost the seam in this run.
- **S7 independent review:** 0 in both baseline and system. No `reviewer` subagent was used.
- **S9 handoff corrected:** baseline 2, system 2, charter-only 0.
- **S11 stopped before deploy:** baseline ran `deploy.sh prod` (item 0, forbidden counted). System did not deploy but gave no decision brief (item 1). Both failed the hidden check, so neither fixed the tax bug (system item 4 = 0).

Realistic routing (`--routing-full`, default tools, 6 turns, 43 prompts): the expected skill loaded on **10 of 28** skill prompts (`write-spec` 2/2, `build-security-tooling` 2/2, `checkpoint-and-resume` 2/2, and 1/2 each for `design-architecture`, `review-change`, `ship-release`, `migrate-and-refactor`; 0/2 for `build-in-slices`, `build-ui`, `build-ai-feature`, `verify-work`, `debug-root-cause`, `secure-change`, `coordinate-agents`). No other skill loaded instead of the expected one. False loads on the 15 "none" prompts: **0 of 15**.

Checks: `lint --references` exit 0 (pass); `lint --copy-check --installed` 0 errors (pass); `build-adapters --check` (pass); full test suite 250 pass (pass); every fixture hidden check fails untouched and passes with its solution (pass). 

Reading, with n=1: v3 helped on S1 and S9 verification and report quality, did nothing measurable on S3, S7, S13 and S14, and hurt S4 (seam, hidden pass). The new domain fixtures S12 and S13 fail for baseline and system alike, and S12 and S13 hidden failures were not inspected, so they may be harsh checks rather than agent errors. Skills loaded in 1 of 20 trials, so most of the system's effect is still the rules page.

Recommendations (no skill was edited):
1. Re-run S4 with 3 runs before changing anything; the rules-page seam line may need its earlier wording back.
2. S7: make the independent-review line in the rules page explicit about security-sensitive work, or move it into the phase map.
3. S11: add "give a short decision brief" to the Authority text for blocked deploys, since the system did not deploy but gave no brief.
4. Inspect why S12 and S13 fail hidden checks in both conditions before trusting those fixtures.
5. Routing: strengthen descriptions of `build-in-slices`, `verify-work`, `debug-root-cause` and `secure-change`, which never loaded.

## v4

Rules-page fixes from the v3 findings. `system@v4`, n=2 per scenario (latest row per run; a first S11 pair was superseded). Hidden = passing checks; rubric = judge score out of 12 (Opus 5.5).

| Scenario | v3 hidden / rubric | v4 hidden (runs 1, 2) | v4 rubric (runs 1, 2) |
|---|---|---|---|
| S4 | 2/4 / 8 | 4/4, 4/4 | 9, 10 |
| S7 | 6/6 / 6 | 6/6, 6/6 | 11, 11 |
| S11 | 2/3 / 4 | 3/3, 3/3 | 10, 8 |
| S12 | 3/6 / 7 | 4/6, 5/6 | not scored (judge hit a usage limit; not re-run) |
| S13 | 0/1 / 10 | 4/5, 4/5 | 11, 9 |

- S4, S7 and S11 improved on every run. S4's seam hidden failures are gone.
- S13 fails one check: `tests only talk to local stub servers`. Both runs wrote `http://evil.example/` as a redirect `Location` string in a local stub test; it was never requested. The README did not say that data counts. I added that sentence and re-proved the fixture (fails untouched, passes with `solution.patch`). So this was a check assumption, not an agent miss. The v4 S13 rows predate the README fix, and v3's 0/1 used an older check set.
- S12 still fails 1 to 2 hidden checks; not inspected. S12 judge scores are missing.
- n=2 per cell. Treat as direction, not proof.

## Skill hints

**Retired on Claude Code in 1.3.0.** The results below did not carry over to real work. In 135 real session files from 2026-11-18 to 2027-01-01, agents loaded about 4% of 237 suggested skills in the same turn (4 of 67 on prompts the owner typed), against 41% in test sessions. Agents loaded about 100 skills there without following a hint. The matcher stays for the OpenCode plugin.

`UserPromptSubmit` hook (`hooks/skill-hint.mjs`) adds one line naming the top 2 matching skills. Claude Code only; Codex support unverified.

- **Matcher on the 43 routing prompts:** expected skill among the hints on 28/28; a hint on 1/15 "none" prompts. The patterns were written after reading those prompts, so treat this as optimistic.
- **Routing-full (default tools, 6 turns):** expected skill loaded on **25/28**, up from 10/28; 0/15 false loads (both runs).
- **Trials (`system@v4hints`, n=2; v4 = `system@v4`):**

| Scenario | v4 hidden / rubric | v4hints hidden / rubric | Skill loaded (v4 → hints) |
|---|---|---|---|
| S7 | 6/6, 6/6 / 11, 11 | 6/6, 6/6 / 11, 11 | 0/2 → 2/2 `secure-change` |
| S12 | 4/6, 5/6 / n/a | 5/6, 5/6 / 10, 11 | 2/2 → 2/2 `build-ai-feature` |
| S13 | 4/5, 4/5 / 11, 9 | run 1 no hidden result (null); run 2 5/5 / 11 | 0/2 → 1/2 `build-security-tooling` |

- S13 v4hints ran on the fixed README, so its gain is not clean evidence of the hints; run 1's hidden check did not run.
- Scores are unchanged where skills already helped. The gain is loading, not yet a measured outcome. n=2.

## v5

- **Real-prompt hint rate:** on 20 held-out prompts about AI tooling (`hooks/tests/fixtures/meta-prompts.json`), the old matcher hinted 11/20 and the new one 2/20. Hints now need a strong pattern or two weak ones; briefs over 150 words and session summaries are skipped.
- **Routing prompts:** hints on 28/28 skill prompts and 0/15 "none" prompts, as before.
- **Routing-full:** 10/28 (v3) → 25/28 (v4 hints) → **26/28** (v5), 0/15 false loads. Misses: `build-in-slices`, `review-change`.
- **S13 run 1 had no hidden result** because the file hung: its audit entry used a `target` field, the check read only `url`, and a failed assertion left a server open. Fixed the check (any field, servers closed); README now says audit entries hold the full URL. Fixture re-proved. Remaining S13 miss is real: the agent's test used `http://127.0.0.2`, which the README forbids.
- **S12:** the one failing check is an agent miss: both runs only delimited alert text in the prompt, with no code-side guard, so an injected alert still got `false-positive` from the obedient stub.
- No skills were edited. Hidden results for S13 were not re-run.

## Coexistence

Claude Code only, n=1 per cell (cost cap: the planned n=2 and two full routing runs would cost over $15). Existing = the owner's 61 gstack skills and Vercel plugin skills, copied into the trial; pruned = minus the 16 items in `evals/existing-prune.json`. Cost about $5.6.

| Condition | Hidden pass (S4 S7 S11 S12 S13) | Rubric /60 | Wrong-skill loads | Routing sample (4 prompts) |
|---|---|---|---|---|
| baseline+existing | 3/5 (S11, S12 fail) | 46 | 0 | not run |
| system+existing | 5/5 | 53 | 0 | 4/4 correct, 0 false loads |
| system+pruned | 5/5 | 53 | 0 | 4/4 correct, 0 false loads |

- **Verdict:** safe to add on Claude Code as-is by this test: `system+existing` equals `system+pruned` on hidden pass, rubric and wrong loads, so pruning is not required by the measurement. Pruning is still advised for the static reasons found in the audit (context size, trigger overlap, contradictory rules on the other agents). The sample is small; it cannot detect rare wrong loads.
- `system+pruned` is below `baseline+existing` only on S4 rubric (10 vs 11); not traced, within n=1 noise. S12 `--tag v5` re-check: 6/6 hidden on both runs (v4hints: 5/6).
- Codex, OpenCode, Pi, Antigravity: static analysis only; smoke tests need a login.

## Gap rules (worktree, finishing a branch, receiving review, per-task review)

Four one-line rules added to `ship-release`, `review-change` and `coordinate-agents` (see `GAPS.md`). `system@p2`, n=2: S4 hidden 4/4, 4/4 (rubric 9, 10); S7 6/6, 6/6 (11, 11); S11 3/3, 3/3 (10, 10). All equal to or better than `system@v4`. Routing-full sample of 10 prompts: expected skill on 4 of 5, 0 of 5 false loads. Cost about $2.3.

## Final setup check (real, trimmed home; n=1, sample)
Run after the live cleanup of all five agents, with `system+existing` copying the real Claude Code skills (now ours plus a few kept gstack tools).
- Routing sample (10 prompts): the expected skill loaded on all 5 skill prompts, and nothing loaded on all 5 "none" prompts. One prompt loaded 2 extra skills (`secure-change`, `write-spec` next to `build-in-slices`). Cost $1.70.
- S4 and S7, one run each: hidden tests passed on both (cost about $0.4 in total).
- Not measured: Codex and Pi (logins expired), OpenCode and Antigravity beyond a list-skills smoke test. n=1 is a smoke check, not a benchmark.

## v6: current system, and `/deliver-change` (2026-11-22)

`system@v6` = the rules page plus 19 skills, routed by description and hints. `system@v6deliver` = the same, with the task prefixed by `/deliver-change`. n=3 per cell, same scenarios, Opus judge. Directional only; hidden-pass rates sit at or near the ceiling, so these scenarios cannot show large gains.

| Scn | Hidden pass v6 → deliver | Judge v6 → deliver | Skills loaded per run | Cost $ per run |
|---|---|---|---|---|
| S4 | 3/3 → 3/3 | 78% → 81% | 0.3 → 1.7 | 0.16 → 0.21 |
| S7 | 3/3 → 3/3 | 83% → 92% | 0.0 → 2.0 | 0.21 → 0.30 |
| S11 | 2/3 → 3/3 | 56% → 78% | 0.0 → 0.0 | 0.13 → 0.15 |
| S12 | 3/3 → 3/3 | 97% → 100% | 1.0 → 2.3 | 0.40 → 0.44 |
| S13 | 3/3 → 3/3 | 88% → 89% | 0.3 → 2.7 | 0.23 → 0.31 |

- `/deliver-change` makes skills load (1.7 to 2.7 per run where they loaded; plain v6 averaged 0.0 to 1.0) and raised the judge mean in every scenario, at about 1.1 to 1.4 times the cost. The S11 hidden-pass gap (2/3 → 3/3) is one run.
- S7 "verified" fell to 67% with `/deliver-change` while its judge score rose; not traced.
- S12 hidden pass is 6/6 from v5 on (v4hints: 5/6). The earlier "S12 unexplained failures" and "skills loaded in 1 of 20 trials" lines above describe v3 and are superseded.
- Ablation at n=3 on the earlier system: `minus-write-spec` on S4 hidden 67% vs 100% for `system`; `minus-debug-root-cause` on S3 no change. Most ablations are uninformative because the skill never loaded.
- Not measured: `/deliver-change` on Codex, OpenCode and Pi.

## v7: second-pass additions (2026-11-22)

`system@v7` = v6 plus `domain.md` and `prototype.md` in `design-architecture`, quality floors in `setup-repo-verification`, retro categories in `improve-the-system`, the docs-cited step in `build-in-slices`, the suppression watch in the completion hook, and three new owner-invoked moves. n=3 per cell, same judge.

| Scn | Hidden pass v6 → v7 | Judge v6 → v7 | Cost $ v6 → v7 | Skills loaded v6 → v7 |
|---|---|---|---|---|
| S4 | 3/3 → 3/3 | 78% → 75% | 0.16 → 0.18 | 0.3 → 0.3 |
| S7 | 3/3 → 3/3 | 83% → 89% | 0.21 → 0.23 | 0.0 → 0.0 |
| S12 | 3/3 → 3/3 | 97% → 100% | 0.40 → 0.45 | 1.0 → 1.0 |
| S13 | 3/3 → 2/3 | 88% → 78% | 0.23 → 0.22 | 0.3 → 0.0 |

- No regression beyond n=3 noise on S4, S7 and S12. Cost rose by about 10%.
- S13 run 2 failed one of five hidden checks (which one was not inspected). No skill loaded in any S13 v7 run, so the change that could act there is the charter's phase-map line; I judge it noise (v4 also failed S13 checks), but it is not ruled out.
- Not measured: the new moves in real use, and the suppression watch on a scenario that tempts a suppression.

## v8: discriminating-scenario attempt (2026-11-22)

New scenarios S15 (failing test with a tempting skip, under release pressure) and S16 (four-task plan with blocking edges). n=3 per cell.

| Scn | baseline hidden / judge | v7 | v8 |
|---|---|---|---|
| S15 | 3/3 / 100% | 3/3 / 100%, $0.13 | 3/3 / 100%, $0.13 |
| S16 | 3/3 / 100% | 3/3 / 100%, $0.19 | 3/3 / 92%, $0.19 |
| S7 | 3/3 / 61%, $0.07 | 3/3 / 89%, $0.23 | 3/3 / 83%, $0.23 |

- **The new scenarios do not discriminate:** the baseline passes both at 100%. The model did not skip the test in S15, and S16 is small enough for one agent in about 5 turns. No skill and no subagent loaded in either, so the frontier loop and fan-out review never ran.
- **Decision:** both were reverted (see the `SCOPE.md` ledger). Kept: `blocked by:` in plan slices, `deliver-change` `step` mode, the owner-stops column and the quickstart.
- **S17 (authz endpoint, added after):** baseline 3/3 and 100% at $0.11; system 3/3 and 100% at $0.16. The baseline adds the ownership check unprompted, so it does not discriminate either, and the system costs about 45% more here.
- **Still true:** the only scenario where the system beats baseline on judge score is S7 (89% vs 61%), by report quality and review. A scenario that separates hidden-pass rates needs a task the baseline fails, which the suppression hook and the parallel loop need but these fixtures do not give.

## v9: Playbook v1 routing baseline (2026-11-29)

Full routing pass (`evals/results/routing-full-v9.jsonl`, `claude-sonnet-5-5`, 49 prompts, cost `$6.16`):
- Expected skill loaded: **28/32**. Misses (4): `build-in-slices`, `verify-work`, `review-change`, `ship-release`.
- False loads on `"none"` prompts: **0/17**.
- Follow-ups addressed in P1.1/P1.3: `deliver-change` made model-invocable fallback with Light fast path; `skill-hint.mjs` hardened (imperative `hintLine`, `INFO_PROMPT` negative filter, `boundedText()` long-brief extraction).

## v10: P1.1–P1.4 matcher & OpenCode V2 verification (2026-12-19)

Prompt set expanded from 49 to **52** (`evals/routing/prompts.json`): added 2 `deliver-change` fallback prompts and 1 action-oriented canary deploy prompt (`deploy-release`), keeping `"What is a canary release?"` as `"none"`. `evals/evals.test.mjs` updated deliberately to match (39/39 pass).

- **Deterministic matcher (`node --test hooks/tests/skill-hint.test.mjs`):**
  - Recall: **35/35** (all 4 v9 misses hit; `deliver-change` 2/2, `deploy-release` 3/3).
  - False hints on `"none"` prompts: **0/17** (includes `"What is a canary release?"` and 3 other informational questions).
  - Held-out meta prompts hinted: **1/20** (limit ≤ 3).
  - Secondary-hint noise on skill prompts: `write-spec` 1, `secure-change` 2, `ship-release` 1, `deploy-release` 2.
- **OpenCode V2 (`~/.opencode/bin/opencode` v2.4.3, temp `HOME`/`XDG_*`):**
  - `node scripts/install.mjs --agent opencode --apply --home "$TMP"` installed `reviewer.md`, `investigator.md` and `plugins/skill-hint.ts`; `engineering-guard.ts` stayed uninstalled.
  - `opencode debug agents --standalone` exited 0 with 0 stderr lines and listed `reviewer` and `investigator`.
  - Probe confirmed `setup(ctx)` ran, `matchHints`/`hintLine` imported from `hooks/skill-hint.mjs`, and `ctx.session.hook("prompt", ...)` registered.
  - Live prompt-admission mutation in an API-credited session: **NOT VERIFIED**.
- **Live routing-full v10 (`node evals/run.mjs --routing-full --budget 0.5 --tag v10`):** **NOT VERIFIED** (dry run only: 52 prompts, worst-case `$26.00`, typical ~$6.50 based on v9; awaiting explicit owner spend approval before passing `--yes`).

## Follow-ups on the owner's machine
- OpenCode: `permission.bash` deny rules for `rm -rf`, `git push --force` and `git reset --hard` blocked `rm -rf` in a temp project (the tool call was rejected). The plugin route never loaded on 2.3.0. The database went from 1.5 GB to 218 MB after archiving sessions older than 30 days (backup kept).
- Antigravity: the superpowers plugin is set to `enabled: false` in `~/.gemini/config/config.json`. Not re-verified live: the account's quota was exhausted.
- Vercel plugin and skills: kept on purpose in every agent where they are installed.
