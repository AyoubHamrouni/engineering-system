---
name: devex-review
description: Audit a live developer product — docs site, CLI, API quickstart, SDK — by actually walking the documented journey in a real environment and measuring friction. Produces evidence-backed findings with timings. Use on shipped developer-facing products or after DX-affecting changes. Not for reviewing plans (plan-devex-review) or general web design audits (design-review).
---
# DevEx Review

Prevents:
- DX assessments based on reading docs instead of walking them;
- "works on my machine" onboarding claims;
- findings that can't be reproduced because nobody recorded the steps.

## Phase 1: Scope the journey

Pick ONE journey per run — the canonical "new developer → first success" path from the official docs/README. Reviewing everything at once produces shallow findings. State the journey explicitly: "install CLI → auth → run hello-world → see output."

## Phase 2: Walk it for real

Execute the documented steps literally — copy-paste from the docs, don't fix as you go:

- Time each phase (install, auth, first success). TTHW is a number, not a vibe.
- Record every point where you had to think, guess, or leave the docs.
- Capture errors verbatim — an error message IS a DX finding.
- Use `browser` for web-based steps (docs site, dashboard, playground): console errors and broken links are findings.
- Where the product is a CLI/API in this repo, run it in a clean temp dir — never pollute the dev environment.

If a step requires credentials the user hasn't provided, mark it BLOCKED and continue past it if possible — a blocked step is itself a finding ("requires account before any value" is a TTHW problem).

## Phase 3: Score with evidence

| Dimension | Evidence to cite |
|---|---|
| TTHW | measured minutes to first success |
| Docs accuracy | steps that didn't match reality, dead links, missing flags |
| Error quality | verbatim error → did it say what to do? |
| Escape hatches | could you debug/inspect without reading source? |

## Phase 4: Report

```markdown
# DevEx review — {product} — {date}
## Journey: {the path walked}
## Timeline      (step → time → friction notes)
## Findings      (severity-ranked; each cites the exact step/error/screenshot)
## Scorecard     (dimension → score → evidence)
## Top fixes     (ranked by TTHW impact)
```

Save under `.agent-work/devex-review/` or the project's docs convention. Screenshots and command transcripts are the evidence — keep them linked.

## Rules

- Walk the docs as written. If you "know" the right command, that's the finding — the docs failed.
- One journey, deeply. Breadth comes from repeat runs on different personas/journeys.
- Re-run after fixes land; DX regressions are silent — the scorecard is the regression test.
- For plan-stage DX (nothing built yet), use `plan-devex-review` instead.
