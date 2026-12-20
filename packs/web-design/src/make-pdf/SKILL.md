---
name: make-pdf
description: Turn markdown, a report, a spec, or any document into a polished, print-ready PDF using headless Chrome. Handles cover metadata, page breaks, tables, and print CSS. Use for specs, reports, resumes-as-docs, invoices, changelogs, or anything meant to be read offline or sent. Not for slide decks or pixel-perfect brand PDFs (use a design tool).
---
# Make PDF

Prevents:
- markdown dumped raw into a PDF with default browser styling;
- content silently truncated across pages;
- CI jobs that "succeed" while producing an empty or broken PDF.

## Step 1: Get print-ready HTML

The agent writes the HTML — do not shell out to a markdown converter unless the project already has one (pandoc etc.).

- One self-contained `.html` file: content + `<style>` with `@page` rules.
- `@page { size: A4; margin: 18mm 16mm; }` (Letter if the user is US-based — ask once).
- Print CSS basics: `h1/h2` with `break-after: avoid`, `table, figure, pre { break-inside: avoid }`, `a { color: inherit; text-decoration: none }` with the URL printed after external links if it matters.
- Cover header block (title, date, author/org) as the first section; page numbers via `@page` margin boxes are NOT supported by Chrome — skip them or fake with a footer div.
- Code blocks: monospace, light background, `white-space: pre-wrap` so long lines wrap instead of clipping.
- Dark-mode-unfriendly: force light print colors (`print-color-adjust: exact` only where a color is semantic, e.g. a status chip).

Keep the source markdown alongside (`doc.md` → `doc.html` → `doc.pdf`) when the content will be revised — regenerating is cheaper than hand-editing HTML.

## Step 2: Render

```
browser open file:///abs/path/doc.html
browser pdf /abs/path/doc.pdf
```

`browser pdf` uses Chrome's print pipeline: `printBackground: true`, `preferCSSPageSize: true` — so `@page` size/margins are honored.

## Step 3: Verify the artifact

- File exists, size > 0, opens (`pdfinfo`/`pdftotext` if available, else trust Chrome + spot-check page count via `strings` is weak — prefer opening it).
- Check the last page isn't a stray blank or a broken table: `pdftotext doc.pdf - | tail` or convert last page to PNG if tools exist.
- In CI (`--ci` mode requested): fail loudly — non-zero exit, missing output file, or `browser` errors are build failures, never warnings.

## Known limits (say these, don't hide them)

- Mermaid/excalidraw diagrams don't render in plain HTML→PDF. Options: pre-render to SVG/PNG and embed `<img>`, or ship the HTML alongside the PDF.
- JS-heavy pages print whatever is on screen at `pdf` time — call `browser wait` first if content loads async.
- Multi-column layouts and CSS grid print unreliably in older engines; Chrome is fine, but test.

## Rules

- Never claim "PDF generated" without the file on disk and a size/page sanity check.
- Brand documents: reuse the project's fonts/colors from `DESIGN.md` if it exists; don't invent a new look per document.
