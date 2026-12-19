---
name: canary
description: Post-deploy canary monitoring in a real browser — load the key pages of a deployed app, check console errors, failed requests, and critical content, compare against expectations, and report anomalies. Read-only; use after a deploy or when asked to "watch production" or "canary check".
---
# Canary

Prevents:
- "deploy succeeded" equated with "site works";
- console errors and failed API calls shipping unnoticed;
- canary checks that only load the homepage.

## When

After a deploy/merge to an environment, or on request to verify a live URL is healthy. Requires the `browse` skill's `browser` CLI and a list of URLs to watch (the app's key pages — derive from routes/sitemap if not given; always include the entry page).

## Method

1. **Pick the watch list.** Entry page + the 3–8 routes that carry real traffic or were touched by the deploy. If the deploy diff is known, prioritize changed surfaces.
2. **For each URL, in order:**
   - `browser open <url>`
   - `browser console` — any `error`/`pageerror` entries?
   - `browser network` — failed fetch/XHR?
   - `browser is visible <key-selector>` or `browser text` spot-check that the page rendered real content, not an error boundary or blank shell
   - `browser screenshot .agent-work/canary/<route>.png` for evidence
3. **Verdict per page:** `ok` / `degraded` (renders but console/network noise) / `down` (error page, blank, timeout) / `unknown` (couldn't determine — say why).
4. **Report** a table: URL, verdict, console errors (first 3), failed requests, screenshot path. End with overall verdict: `healthy` / `degraded` / `down`, and whether it blocks promotion/rollback decisions.

## Rules

- **Read-only.** No form submits, no clicks that mutate state — navigation and inspection only. If a key flow needs exercising, that's `qa`, not canary.
- **Baseline awareness.** Some console noise may pre-date the deploy; if you have a pre-deploy capture, diff against it. Without one, report what you see and flag likely-benign noise (third-party analytics, extension errors) separately from app errors.
- **Timeouts are findings.** A page that exceeds `--timeout` is `down` or `degraded`, not "slow but fine" — record the actual behavior.
- **One session per run** (`--session canary`) so state doesn't leak between pages beyond navigation.
- Canary verifies *health*, not correctness — a page can be healthy and still wrong. Say so in the report.
