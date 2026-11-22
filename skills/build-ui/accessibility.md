# Accessibility audit

Use before shipping a user-facing change, or when an accessibility problem is reported. The basics for new UI are in the build skill; this audits what exists.

1. **Automated pass** against the running app, with pinned versions: `npx --yes @axe-core/cli@4.13.0 <url> --exit` and `npx --yes pa11y@9.1.1 <url>`. A tool that fails to produce a report is not a clean result.
2. **Triage by severity.** Critical: blocks screen-reader access (an informative image with no text, an empty button). Serious: low contrast, missing labels. Moderate: skipped heading levels, redundant ARIA. Minor: cosmetic. Confirm each in the browser before fixing; automated tools report false positives.
3. **Keyboard.** Tab through every control with visible focus; Enter and Space activate; Escape closes dialogs; no trap.
4. **Screen reader.** Navigate by headings, landmarks and links; labels announced in forms; errors and live updates announced.
5. **Fix and re-run** until the automated pass is clean and the manual steps pass. Automated checks are a smoke test, not proof of conformance: say what was not checked.
