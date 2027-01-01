---
name: migrate-and-refactor
description: "Change structure without breaking behavior or data: large refactors, renames, API or schema migrations, dependency or framework upgrades, deprecations, backfills. Use when a change has existing callers, stored data or consumers that must keep working."
---
# Migrate and refactor safely

Prevents:
- breaking callers or data mid-transition;
- leaving both old and new paths forever;
- non-idempotent migration steps.

## When
- A change has existing callers, stored data or external consumers.

## Process
1. **Pin the behavior.** Tests or a characterization script that captures current outputs must cover everything that must not change. If coverage is thin, add characterization tests first.
2. **List every consumer.** Code: search for every caller, including dynamic and string references. Outside the code: other services, clients, scheduled jobs, dashboards, stored data, docs. If you cannot list them all, say so.
3. **Subtract first.** Delete dead code, unused flags and unused branches in the area.
4. **Mechanical edits across many files:** write a codemod or script (AST-based where possible), review its diff, and commit the script with the change.
5. **Expand, migrate, contract** for contracts with live consumers:
   1. Expand: add the new column, field, endpoint or function beside the old one. For data, write to both.
   2. Migrate: move every consumer over. Backfill in batches that are idempotent and resume after interruption. Prove old and new data match: counts, checksums, sampled comparisons.
   3. Contract: remove the old version once its callers reach zero and the checks pass. Within one codebase, do this in the same wave. Across deployed systems it can be a scheduled change, with deprecation notices to external consumers (draft them; sending is ask-first).
6. **Work in units** that each leave everything green, and commit after each (`ship-release`).

## Rules
- A refactor and a behavior change never share a commit.
- Every migration step is idempotent and re-runnable, and can be undone (a down migration or a forward-fix plan).
- Account for lock time and table size. Avoid DDL that blocks large tables; batch backfills.
- Writing a migration is act-then-report. Applying it to a shared or production database is ask-first, and the brief includes the rollback plan.
- Upgrades: read the changelog or migration guide for every version you cross, use its codemods, and cross major versions one step at a time with the full suite after each.

## Done when
- The pinned tests show identical behavior before and after.
- For data, the match checks are reported as numbers.
- `grep` finds no references to removed names, and no legacy path remains.

## Next
`verify-work`.
