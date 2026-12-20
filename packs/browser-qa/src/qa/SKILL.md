---
name: qa
description: Systematically QA a web application in a real browser — inventory surfaces, exercise critical flows, find bugs, fix them, and re-verify each fix. Use when asked to "qa", "test this site", "find bugs", or "does this work". For report-only testing use `qa-only`.
---
# QA

Prevents:
- testing only the happy path the developer already tried;
- bug reports without reproduction evidence;
- fixes that are never re-verified in the browser.

## When

The app runs somewhere reachable (local dev server, staging, preview deploy). Requires the `browse` skill's `browser` CLI. If no runnable URL exists, stop and say so — do not QA static code reading.

## Method

1. **Baseline.** `browser open <url>` → `snapshot -i` → `console` + `network`. Record console errors and failed requests before touching anything; they are pre-existing, not yours.
2. **Inventory.** List the surfaces that matter: entry page, auth (if any), primary flows, forms, navigation, error states. Derive the list from the app's purpose, not a generic checklist. For each surface note the URL/route and the `@eN` elements you'll exercise.
3. **Exercise.** For each surface: load it, snapshot, click through the primary interactions, submit at least one real form, trigger one expected failure (bad input, 404 route, slow/empty state if reachable). After each action check `is`/`console`/`network`/`text` for the expected result — a silent no-op is a bug.
4. **Triage findings.** Classify each: `broken` (error, crash, wrong result), `polished-miss` (works but wrong/ugly), `pre-existing` (was broken at baseline). Only `broken` and in-scope `polished-miss` get fixed.
5. **Fix and re-verify.** Fix in source (respect the repo's tier rules — this may be Light work per fix or one Standard change overall). After each fix, `browser open` the affected page fresh (or reload via `open` same URL), repeat the exact failing steps, and confirm with `is`/`text`/screenshot. Commit each verified fix separately if the repo convention calls for it.
6. **Report.** Findings table: surface, repro steps, expected vs actual, evidence (screenshot path or console excerpt), status (fixed+verified / open / pre-existing). End with what was NOT tested.

## Rules

- **Evidence or it didn't happen.** Every `broken` finding needs a repro a stranger could follow plus a screenshot or console/network capture under `.agent-work/<task>/`.
- **Baseline first, always.** Without the step-1 capture you cannot distinguish your regressions from pre-existing breakage.
- **Fix in the repo's process.** QA fixes are still code changes — run the repo's checks (lint/tests) before reporting done, per its rules.
- **One session, many pages.** Use `--session qa` so parallel work doesn't share Chrome state.
- Time-box exploration: if a surface yields nothing after a reasonable pass, move on and say it was sampled, not exhaustive.
