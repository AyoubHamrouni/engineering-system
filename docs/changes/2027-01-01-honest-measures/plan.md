# Plan: release 1.3.0

1. Leave test sessions and request copies out of `usage-report` (S) — check: `scripts/usage-report.test.mjs`, then a run on real transcripts — closes: C1
2. Scenarios S18 to S20, project files in trials, daily model (M) — check: `evals/evals.test.mjs`, a dry run — closes: C2, C3
3. Retire the hint hooks in the generator and the installer (M) — check: `scripts/install.test.mjs`, `scripts/release.test.mjs` — blocked by: none — closes: C4
4. Retire the ledger and its references, move the useful entries (S) — check: search for `learn`, lint — blocked by: 3 — closes: C4, C5
5. Rewrite the sources step of `improve-the-system` (S) — check: lint, independent review — blocked by: 4 — closes: C6

Slices 1 and 2 are pull request 1. Slices 3 to 5 are pull request 2, on top of it.
