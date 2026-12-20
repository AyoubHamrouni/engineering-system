---
name: qa-only
description: Report-only QA of a web application in a real browser — systematic surface inventory, bug findings with reproduction steps and evidence, health summary. Never modifies code. Use when asked to "just report bugs", "qa report", or "check what's broken" without fixing.
---
# QA-only

Prevents:
- QA sessions that drift into unreviewed fixes;
- bug lists with no way to reproduce them;
- reports that hide what wasn't tested.

## When

Same prerequisites as `qa`: a reachable URL and the `browse` skill's `browser` CLI. The difference is discipline — this skill **never edits source files**. If the user wants fixes, run `qa` instead or ask.

## Method

1. **Baseline.** `browser open <url>` → `snapshot -i` → `console` + `network`. Everything seen before you start is pre-existing context.
2. **Inventory surfaces** from the app's purpose: entry, auth, primary flows, forms, navigation, error/empty states.
3. **Exercise each surface**: load, snapshot, click primary interactions, submit a real form, trigger an expected failure. Check `is`/`console`/`network`/`text` after each action.
4. **File findings** in the report format below. Do not fix anything.
5. **Health summary**: counts by severity, surfaces covered vs skipped, pre-existing issues separated from findings.

## Finding format

```
### <title> — <severity: broken|polished-miss|pre-existing>
- Surface: <route/UI area>
- Repro: 1. ... 2. ... 3. ...
- Expected: ...
- Actual: ...
- Evidence: <screenshot path | console excerpt | network entry>
```

## Rules

- **Evidence or it didn't happen** — screenshot or console/network capture for every `broken` finding, saved under `.agent-work/<task>/`.
- **Baseline first** — distinguish pre-existing breakage from what you triggered.
- **No source edits, no commits, no "quick fixes".** If you catch yourself editing code, stop — that's `qa`.
- End the report with what was sampled vs exhaustively tested, and any surfaces you could not reach (auth walls, missing data).
