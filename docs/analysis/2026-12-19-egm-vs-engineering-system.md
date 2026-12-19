# Elephant-Goldfish Model vs this system

Source: `/home/Ayoub/elephant-goldfish-model` (Google, Apache-2.0), inventoried
2026-12-19. EGM is a plugin for AI assistants: an "Elephant" agent holds project
context and drafts a specification; "Goldfish" reviewers — fresh subagent
contexts with no conversation history — audit the document against the real
code through persona lenses. Skills: `egm` router, `brainstorm`, `draft`,
`review` (5-stage pipeline), `resolve`, `review-loop`, `lite`, `bootstrap`,
`drift-report`; ten personas under `agents/`; five document standards under
`resources/document_standards/`.

## Verdict in one paragraph

EGM's pipeline is a *different* design philosophy for the same territory this
system already covers — and covers more strictly. Its brainstorm→draft→review→
resolve flow duplicates `clarify-intent` → `write-spec` → approval → build, its
lite path duplicates the Light tier, and its staged human gates are weaker than
the ask-first list plus committed artifacts. The one idea this system genuinely
lacked: **a fresh-context adversarial review of the spec/design document
itself, before code is written**. `review-change` reviews diffs; `reviewer`
reads code; nothing read the *document* with fresh eyes. That idea was
extracted as `review-design` (Play 4). Everything else was not adopted.

## Mapping

| EGM piece | This system | Verdict |
|---|---|---|
| `egm-review` — Goldfish doc review, 5 stages, 10 personas | `review-design` (new): 4 personas selected by document content, shared finding format | **Adopted the idea, not the machinery.** EGM's fixed 5-stage pipeline and plugin-root resource plumbing were dropped; personas were distilled into `skills/review-design/personas/` |
| Goldfish isolation (fresh subagent, no history) | Same mechanism as `reviewer`/`investigator` subagents | Adopted as the core rule; same-context fallback is labeled weaker, mirroring "same-model review" |
| `egm-brainstorm` (multi-lens ideation → concept brief) | `clarify-intent` | Covered; ours is tighter (interview → intent artifact) |
| `egm-draft` (brief → design doc, section gates) | `write-spec` + `design-architecture` | Covered; spec+plan with approval is stricter |
| `egm-resolve` (triage findings PROPOSE/CONTEST/ESCALATE/DECLINE) | `review-change` step 7 (reproduce, fix or record why rejected) | Covered |
| `egm-lite` (fast track small work) | Light tier + `deliver-change` fast path | Covered |
| `egm-review-loop` (custom reviewer groups) | `coordinate-agents` | Covered |
| `egm-bootstrap` (README/docs for an existing codebase) | nothing | **Gap** — same hole as gstack's `document-generate`; candidate for a future play |
| `egm-drift-report` (docs vs current code) | `audit-repo` (partial) | **Gap** — candidate: extend `audit-repo` or a small drift skill |
| Document standards (`feature-spec-standard`, etc.) | spec template + acceptance-criteria rules in `write-spec` | Covered differently: our bar is checkable criteria, theirs is prose standards |
| `egm` router + `disable-model-invocation` | `skill-hint` hook + model-invoked skills | Covered |
| Staged modal gates between review stages | ask-first list + decision briefs | Ours is stricter (fewer pauses, same evidence) |

## What was adopted, and how

`skills/review-design/SKILL.md` + `personas/{comprehension,zoom-out,implementation-readiness,codebase-details}.md`.
Persona count is **adaptive**: comprehension and zoom-out always run;
implementation-readiness joins when the document contains a plan; codebase-details
joins when the document asserts facts about existing code. Findings use the
`review-change` format (Must fix / Should fix / Nice to have, concrete case or
`unverified`) so the owner reads one format across both review skills. Wired
into Play 4 (one-way doors and Deep specs), `design-architecture`,
`write-spec`'s Deep path and `deliver-change`. Attribution in `NOTICE`.

Not ported: EGM's TRIZ "inventive catalyst" persona, style/structural copy-edit
personas, synthesizer subagent, BRAINSTORM modes, plugin-root path machinery,
and AskUserQuestion stage gates — each either duplicates an existing control
or does not match this system's conventions.

## Still open

- `egm-bootstrap` and `egm-drift-report` remain uncovered; they sit in the same
  gap list as gstack's `document-generate`/`document-release` — see
  `2026-12-19-gstack-coverage.md` §4.
- Whether `review-design` earns its keep is an eval question: a Deep spec
  reviewed with and without it, graded on findings that changed the spec.
