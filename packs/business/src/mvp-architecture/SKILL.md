---
name: mvp-architecture
description: Lock the technical architecture for an MVP before build — data model, system boundaries, API surface, edge cases, failure modes — as a decision document the build can execute against. Produces an architecture doc that feeds write-spec/design-architecture. Use when an MVP's shape is decided but its technical skeleton isn't, or when "just start building" risks rework. Not for production-grade architecture of a proven system (use design-architecture directly) or greenfield strategy.
---
# MVP Architecture

Prevents:
- MVPs that calcify prototype decisions into permanent architecture;
- "we'll figure out the data model later" becoming schema-by-accident;
- architecture reviews that happen after the code exists.

MVP architecture is deliberately **smaller than production architecture**: it locks what must not change (data ownership, boundaries, contracts) and explicitly defers the rest with named upgrade paths.

## Phase 1: Frame the constraints

From `founder/` artifacts and the conversation: who uses it, what scale (honest: 10 users? 10k?), what must be true on day one (auth? payments? real-time?), and the deadline pressure. MVP architecture answers "what's the simplest shape that won't betray us," not "what's the best architecture."

## Phase 2: Lock the skeleton

Write decisions for each — a decision, not a survey of options:

1. **Data model** — entities, ownership, relationships. The schema is the hardest thing to change later; get this right even if the rest is scrappy.
2. **Boundaries** — what are the 2–4 modules/services? Draw the boxes and what crosses them.
3. **Contracts** — the API/event surface between modules and to the outside. Names, shapes, error semantics.
4. **State ownership** — who owns what data; where does truth live.
5. **Failure modes** — what breaks first at 10x load or when a dependency dies; the one retry/degradation story that matters.
6. **Explicitly deferred** — everything NOT decided, each with the trigger that forces the decision ("when we exceed X users, revisit Y"). Deferred-with-trigger beats deferred-and-forgotten.

## Phase 3: Challenge it

Run the doc past the skeptic pass:

- What does this make hard that the product will need in 6 months?
- Which deferred item has the shortest fuse?
- What would a senior engineer delete from this doc as over-engineering for an MVP?

If `review-design` is available, its `implementation-readiness` persona applies directly to this doc.

## Phase 4: Write the artifact

`founder/mvp/architecture.md` (or `docs/architecture/` if the repo has that convention):

```markdown
# MVP architecture — {product}
Date / status / inputs
## Constraints            (scale, users, day-one requirements)
## Decisions              (numbered D1..Dn — each: decision, why, alternative rejected)
## Deferred               (item → trigger that forces revisit)
## Failure modes          (top 3 + mitigation)
## Open questions         (with owner)
```

## Phase 5: Route into the build

This doc is an input, not a competitor, to the engineering system:

- Data model + boundaries → `design-architecture` consumes them as decided context.
- The build itself → `write-spec` → `mvp-build` (which sequences the core plays).

Say explicitly which core play should run next — don't leave the handoff implicit.

## Rules

- Every decision names its alternative. "We chose Postgres" without "over X because Y" is not a decision.
- Deferral is a feature: an MVP architecture that decides everything is an MVP architecture that will be wrong about something important.
- If the honest answer is "the architecture IS the product" (e.g. the novel bit is the system design), say so — that's a `design-architecture` Deep-tier problem, not an MVP shortcut.
