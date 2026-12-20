---
name: design-shotgun
description: Generate several genuinely different design directions for the same brief, render each as a real page, screenshot them side by side, and iterate on the winner. Use when the user doesn't know what they want, when a design feels stale, or before committing to a visual direction. Not for auditing an existing page (design-review) or a single directed build (design-html).
---
# Design Shotgun

Prevents:
- the first design becoming the only design by default;
- variants that differ only in color — that's a theme, not a direction;
- choosing a winner from descriptions instead of rendered pixels.

## Step 1: Pin down the brief

One paragraph: what the page is, who it's for, the single job it must do, and hard constraints (existing brand colors, must-keep content, target viewport). If `DESIGN.md` exists, variants may diverge on layout/typography/mood but must respect its tokens unless the user asked to break them.

## Step 2: Generate distinct directions

Default **3 variants** (5 max — more is noise). Directions must differ on at least two axes: layout structure, type personality, density, color strategy, imagery approach. "Same layout, different accent color" does not count — reject your own variants before showing them.

Build each as a real single-file HTML page (see `design-html` conventions) under `.agent-work/<task>/variants/v1.html`, `v2.html`, `v3.html`.

## Step 3: Render and compare

```
for each variant:
  browser open file:///abs/variants/vN.html
  browser viewport 1280x800 && browser screenshot .agent-work/<task>/vN-desktop.png
  browser viewport 375x812  && browser screenshot .agent-work/<task>/vN-mobile.png
```

Then build a comparison board — a single `compare.html` in the same dir that shows all variants' screenshots with labels and the axis each explores. Open it for the user (`browser open file://.../compare.html`) and ask which direction wins and what to keep from the losers.

## Step 4: Iterate the winner

Apply the feedback to the winning variant only. Two refinement rounds max — if it still isn't landing, the brief is wrong, not the pixels; go back to Step 1.

## Step 5: Land it

The winner becomes the deliverable: port it into the product (real components, not the throwaway file) or keep it as the approved static artifact. Save the rejected directions' screenshots — they're the record of what was considered.

## Rules

- Variants are throwaway by design. Do not merge three half-directions into one incoherent page.
- The comparison board is the decision artifact — the user picks from pixels, not from your prose descriptions.
- If the user already described the design in detail, skip this skill and use `design-html`.
