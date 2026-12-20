---
name: design-review
description: Audit a live web page or local HTML file for design quality — visual hierarchy, consistency, responsiveness, accessibility, performance signals — using a real headless browser for evidence. Produces severity-ranked findings and can drive a fix-verify loop. Use before shipping UI changes, on a competitor's page for reference, or when something "looks off" but nobody can say why. Not for generating new designs (use design-shotgun) or writing design tokens (use design-consultation).
---
# Design Review

Prevents:
- taste-based feedback with no evidence ("looks bad" is not a finding);
- reviewing only the desktop viewport;
- fixing issues that were never reproduced.

## Step 1: Capture evidence first

```
browser open <url>                       # or file:///abs/path.html
browser viewport 1280x800 && browser screenshot .agent-work/<task>/desktop.png
browser viewport 375x812  && browser screenshot .agent-work/<task>/mobile.png
browser console && browser network      # JS errors and failed requests are findings too
browser snapshot -i                      # what's actually interactive
```

Scroll the page (`browser js "scrollTo(0, document.body.scrollHeight/2)"` then screenshot again) — below-the-fold problems are invisible in one shot. If auth is needed, ask the user to `browser cookies set` first.

## Step 2: Score against the rubric

Rate each 0–2 (absent / present / excellent) and cite the screenshot or element as evidence:

| Dimension | What a 2 looks like |
|---|---|
| Hierarchy | One clear primary action; heading scale creates scan path |
| Consistency | Same spacing/radius/colors tokens everywhere; no one-off values |
| Responsiveness | No overflow, truncation, or unusable tap targets at 375px |
| Accessibility | Contrast, focus states, labels, alt text, keyboard path works |
| Performance signals | No layout jank, no failed requests, images sized |
| Content | Real copy, no lorem, no placeholder TODOs visible |

If `DESIGN.md` exists, consistency is measured against it, not against vibes.

## Step 3: Report findings

Severity-ranked, each with evidence and a concrete fix:

```
Must   — broken or misleading (overflow, dead button, contrast fail, console error)
Should — clearly weaker than the rubric (inconsistent spacing, weak hierarchy)
Nice   — polish opportunities
```

Every finding names the file/selector and the evidence (screenshot path, console line). No evidence → no finding.

## Step 4: Fix loop (only when asked to fix)

Fix Must items first, one commit-worthy change at a time. After each fix: reload, re-screenshot the same viewport, re-check `console`/`network`. A fix that doesn't change the screenshot didn't fix anything.

## Rules

- Never review a page you haven't loaded. `curl` + guesswork is not a design review.
- Mobile is not optional — half of findings live at 375px.
- Third-party pages (competitors, docs): review, don't fix. Report only.
- Re-run `design-review` after the fix loop; the second pass should show the Must list shrinking.
