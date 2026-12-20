---
name: browse
description: Drive a real headless Chrome from the terminal — navigate, snapshot interactive elements, click/fill/type, read console and network errors, screenshot, diff page state. Use for QA, scraping, canary checks, design review, and any task that needs to see what a page actually does. Not for static analysis of HTML files.
---
# Browse

Prevents:
- guessing what a page renders or does;
- "it works" claims without a loaded page behind them;
- stale-element clicks after navigation.

## Tool

`browser` is a zero-dependency CLI that drives headless Chrome over the DevTools protocol. Chrome stays alive between calls; each command connects, acts, disconnects. First call launches Chrome (~2s); later calls are fast.

```
node ~/.engineering-system/bin/browser <command>     # installed path
node scripts/browser.mjs <command>                    # inside this repo
```

Sessions: `--session NAME` isolates parallel work (default `default`). `browser close` kills Chrome and forgets the session.

## Core loop

```
browser open https://app.example.com
browser snapshot -i          # interactive elements as @eN refs
browser click @e3            # or any CSS selector instead of @eN
browser snapshot -i          # re-snapshot after every navigation/action
browser is visible ".dashboard"
browser console              # JS errors captured since page load
browser network              # failed requests (fetch/XHR)
browser screenshot /tmp/after.png
```

## Command reference

| Command | What it does |
|---|---|
| `open <url> [--timeout ms]` | Navigate, wait for `readyState=complete` |
| `snapshot [--text] [--selector CSS]` | Interactive elements with `@eN` refs + geometry; `--text` dumps `innerText` |
| `click <@eN\|selector>` | Real mouse events at element center |
| `fill <@eN\|selector> <text>` | Set value + `input`/`change` events |
| `type <@eN\|selector> <text>` | Insert text at cursor (keystrokes) |
| `press <@eN\|selector> <key>` | `Enter`, `Tab`, `Escape`, `Backspace`, arrows, single chars |
| `text [--full]` | `document.body.innerText` (8k chars unless `--full`) |
| `console [--clear]` | Captured `console.*` calls and page errors |
| `network [--clear]` | Failed fetch/XHR requests |
| `is <prop> <@eN\|selector>` | `visible enabled disabled checked editable focused exists` |
| `js <expr>` | Evaluate JS; prints JSON result. `await` works on promises |
| `screenshot <path> [--full]` | PNG; `--full` captures beyond viewport |
| `pdf <path>` | Print the page to PDF (`printBackground`, honors `@page` CSS) |
| `viewport <WxH>` | Resize, e.g. `375x812` for mobile |
| `wait <selector\|ms> [--timeout ms]` | Poll for selector (default 10s) or sleep |
| `url` | Current URL |
| `cookies [name]` / `cookies set <name> <value>` | Read/set cookies for the current page |
| `diff` | Diff current snapshot vs previous (run `snapshot` first to seed) |
| `close` | Kill Chrome, remove session state |

## Rules

- **Re-snapshot after anything that navigates or re-renders.** `@eN` refs point into live DOM; a page change invalidates them. The error `no element for @eN` means re-snapshot, not retry.
- **Verify with `is`/`console`/`network`, not just "no error".** A click that throws nothing may still have done nothing — assert the expected element/state exists afterward.
- **Console and network capture starts at page load** via an injected logger; `--clear` resets. Errors before `open` on a reused session may be from an older page — check `url` when confused.
- **Screenshots are evidence.** Save them under `.agent-work/<task>/` or the project's evidence dir when reporting bugs or design reviews.
- **Never put secrets in URLs or `js` expressions that get logged.** Cookie values set via `cookies set` are visible in command history.
- If `browser` reports no Chrome found, tell the user to install `google-chrome-stable`/`chromium` or set `ES_BROWSER=/path/to/chrome`.
