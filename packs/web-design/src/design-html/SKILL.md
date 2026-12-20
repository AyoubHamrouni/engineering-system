---
name: design-html
description: Generate a production-quality single-file HTML page or component — real layout, responsive, using the project's design tokens — then verify it in a real browser with screenshots. Use for landing pages, marketing sections, prototypes, emails-as-HTML, or any "build me a page" request. Not for auditing an existing live site (use design-review) or exploring multiple directions (use design-shotgun first).
---
# Design HTML

Prevents:
- div-soup that looks right at one width and breaks at others;
- invented colors that clash with the product's actual design system;
- "done" claims with no rendered evidence.

## Step 1: Load the design language

In order of preference:

1. `DESIGN.md` at repo root (from `design-consultation`).
2. Existing tokens: CSS custom properties, Tailwind config, component library conventions.
3. If neither exists, run `design-consultation` first or ask the user for the 3–5 colors/fonts that matter. Do not invent a palette silently.

## Step 2: Build one file

Single self-contained `.html` file unless the project clearly wants framework code:

- Semantic HTML first (`header`, `main`, `section`, `nav`), CSS in `<style>`.
- Custom properties for every token — no hardcoded hex outside `:root`.
- Mobile-first, then `@media` up. Check at minimum 375px and 1280px.
- Real content: use the actual copy, product name, and data the user gave. Lorem ipsum hides layout bugs.
- No external dependencies unless the project already uses them. No CDN fonts unless asked — system font stack is fine for prototypes.
- Accessible by default: labels on inputs, `alt` on images, focus-visible styles, sufficient contrast.

## Step 3: Verify in a real browser

```
browser open file:///abs/path/page.html
browser viewport 375x812 && browser screenshot /tmp/m.png
browser viewport 1280x800 && browser screenshot /tmp/d.png
browser console    # must be clean
```

Read the screenshots yourself. Check: alignment, overflow, text truncation, contrast, hover/focus states if interactive (`snapshot -i` + `click`/`fill` to exercise them).

## Step 4: Iterate, then hand off

Fix what the screenshots show, not what you assume. When clean:

- Save screenshots under the project's evidence dir if this was a review-driven task.
- If the page is a one-off artifact, say where it lives. If it's product UI, port the patterns into the project's real components — do not leave a stray HTML file as the implementation.

## Rules

- One file, one job. A page that tries to be an app is a spec problem — escalate to `write-spec`.
- External images: use placeholders with correct aspect ratios; never hotlink random stock URLs into committed code.
- Print it mentally: if it might become a PDF/report, keep `make-pdf` conventions (semantic headings, no fixed-width-only layouts).
