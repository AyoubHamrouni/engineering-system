---
name: mvp-build
description: Orchestrate the full build of a validated MVP end to end — intent, spec, architecture check, sliced implementation, verification, review, ship — using the engineering system's core plays in order and producing a decision audit trail. Use when founder/ artifacts show the MVP is ready to build, or when asked to "build the MVP." Not for single features in an existing codebase (deliver-change) or unvalidated ideas (idea-* skills first).
---
# MVP Build

Prevents:
- MVP builds that skip validation stages the journey requires;
- orchestration that duplicates core skills instead of calling them;
- "it works" MVPs with no evidence trail for the founder-gate.

This skill is an **orchestrator, not an implementer**. The engineering system's core skills do the work; this skill sequences them, enforces the gates, and keeps the audit trail `founder-gate` will later check.

## Phase 0: Pre-flight (hard gate)

Before writing code, verify the journey state:

- `founder/journey-map.md` says MVP stage is reachable (idea-stage evidence exists per `founder-gate`).
- `founder/mvp/architecture.md` exists OR the user explicitly accepts building without one (record that acceptance).
- The MVP scope is written somewhere — a paragraph naming what's in and what's out. If not, ask the owner to type `clarify-intent` first.

If any check fails, stop and say what's missing. Building an unvalidated MVP is the expensive kind of wrong.

## Phase 1: Sequence the plays

Run the core lifecycle in order, adapting depth to MVP scale:

1. **`write-spec`** — the MVP spec: scope, acceptance criteria, explicit non-goals. MVP specs are shorter than production specs but the non-goals section is mandatory — scope creep is how MVPs die.
2. **`design-architecture`** — consume `founder/mvp/architecture.md` as decided context; resolve only what it deferred and this spec needs.
3. **Build slices** — `build-in-slices`: thin verified increments, each with a test or manual check. Plus `build-ui` if there's a UI, `build-ai-feature`/`build-security-tooling` if applicable.
4. **`verify-work`** — evidence per acceptance criterion, on the real surface. For MVPs this includes a smoke path through the actual user journey, not just unit tests.
5. **`review-change`** — the diff gets the same review bar as any change; MVP is not a license to skip review.
6. **`ship-release`** — commit/PR per repo convention.

## Phase 2: Decision audit trail

Maintain `founder/mvp/decisions.md` during the build — one line per decision the orchestrator or user made:

```markdown
| Date | Decision | Alternatives | Why | Decided by |
|---|---|---|---|---|
```

This is what `founder-gate` and future `retro`/`strategy-review` read. Auto-decided items (reversible, low-stakes) get marked as such; anything touching data model, auth, payments, or public API is user-decided — no auto-passing one-way doors.

## Phase 3: MVP acceptance

Before declaring done, verify against the spec's acceptance criteria AND the MVP's purpose:

- Every criterion has evidence (test output, screenshot, URL).
- The core user journey works end-to-end on the deployed/dev surface.
- `founder/metrics/` thresholds exist for launch measurement (run `mvp-metrics --pre-register` if not).
- Known gaps are listed honestly in the report — an MVP with hidden gaps is a lie with a deadline.

## Phase 4: Report

```
MVP build: {status}
Spec: {path}   Architecture: {path}
Slices shipped: {n}   Verification: {evidence summary}
Decisions: {n} ({m} auto, {k} user)   Open gaps: {list}
Next: founder-gate MVP→Launch check / mvp-metrics --pre-register
```

## Rules

- The orchestrator never writes feature code itself — if a slice needs building, call the skill that builds it. If skills are unavailable in this environment, say so and do the minimal correct version while flagging the deviation.
- Scope is frozen at spec approval; new ideas go to `founder/mvp/backlog.md`, not into the build.
- If a core play fails its gate (e.g. review finds Must issues), the build is not done — loop back, don't waive.
