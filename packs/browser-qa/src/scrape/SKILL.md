---
name: scrape
description: Extract structured data from web pages using the real browser — prototype the extraction interactively first, return JSON, and codify repeatable flows into a reusable script. Read-only; for flows that submit forms or mutate state, confirm with the user first. Not for authenticated scraping of sites that prohibit it.
---
# Scrape

Prevents:
- brittle regex-on-HTML extraction that breaks on markup changes;
- re-driving the same multi-step flow every session;
- silent empty results reported as success.

## When

Pulling data from a page that needs a real browser (JS-rendered content, pagination, "load more", simple interactions). Requires the `browse` skill's `browser` CLI.

## Method

1. **Open and inspect.** `browser open <url>` → `snapshot` (or `--text`) → `js` probes to find the data's DOM shape. Prefer `js` with a selector + `.map()` over scraping rendered text — structure beats prose.
2. **Prototype the extraction.** Write the `js` expression that returns the data as JSON (e.g. `JSON.stringify([...document.querySelectorAll('.item')].map(el => ({title: el.querySelector('h2')?.innerText, price: el.querySelector('.price')?.innerText}))))`). Run it, check the shape and count.
3. **Handle pagination/interaction** with `click`/`wait`/`snapshot` loops — but cap iterations (default 50 pages) and detect "no new content" to stop.
4. **Return the data** as JSON to the caller. State row count and any pages that failed.
5. **Codify if it recurs.** If the same intent appears again (same site, same shape), write a small script under the project's tools (or `.agent-work/`) that runs the browser commands end-to-end and prints the JSON — future calls run it directly instead of re-prototyping. Keep the prototype's selector logic in one place so a site change is a one-line fix.

## Rules

- **Read-only by default.** Clicking is fine for pagination/expansion; submitting forms, logging in as a real user, or any state-changing action needs explicit user approval first.
- **Respect robots.txt and site terms** for bulk extraction; if the site prohibits scraping, say so instead of working around it.
- **Verify non-empty.** A selector that matches nothing returns `[]` — check `length` before reporting success, and report the actual count.
- **Rate-limit yourself.** Sequential page loads with a `wait` between them; no parallel hammering of one origin.
- Never extract or store credentials, session tokens, or personal data beyond what the task requires.
