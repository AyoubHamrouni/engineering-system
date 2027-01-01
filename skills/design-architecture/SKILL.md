---
name: design-architecture
description: "Choose the shape of the code before writing it: data model, boundaries, interfaces, state ownership. Use when a change crosses modules, adds an API, schema or persisted format, or the structure fights the change. Not for the spec itself (`write-spec`)."
---
# Design the shape

Prevents:
- taking the first shape that comes to mind;
- domain rules scattered as conditionals;
- accidental one-way doors (public APIs, persisted formats);
- leaky boundaries.

## When
- A change crosses module or service boundaries.
- A new component, API, schema or persisted format appears.
- The existing structure fights the change.

## Not when
- The shape is obvious and local. Build it.

## Process
1. **Trace what exists.** Map callers, data flow and who owns each piece of state. Check how the area changed recently (`git log -p --follow` on the busiest files). Write the current shape in 10 lines or fewer.
2. **Data shape first.** Name the core types (terms and decision records: `domain.md` in this folder), their invariants, and who creates, changes and reads them. Where the language allows, make illegal states unrepresentable: tagged unions, enums, required fields, parsing into trusted types at the boundary.
3. **Draft two genuinely different shapes**, differing on at least one axis: where state lives, sync or async, push or pull, one module or split, extend or replace. If paper cannot separate them, build a throwaway prototype first (`prototype.md` in this folder).
4. **Compare on four points:** what callers must know (less is better), how many places change for the next likely change, whether it can be tested at a real seam, how it behaves on failure. Pick one and write one line on why the other lost.
5. **Classify each choice.** Two-way door: decide and move on. One-way door (public API, persisted format, external contract, vendor choice): record it, get an independent review (`review-design` on the spec and its plan) per the rules page, and record business commitments that are not one-way doors under Decisions.

## Rules
- A module earns its place by hiding complexity behind a small interface. If the interface is as complex as what it hides, inline it.
- Each piece of mutable state has exactly one owner.
- Validate and convert untrusted input once, at the boundary. Inside it, trust the types.
- Prefer structure to repeated branching: a state machine, lookup table or typed model beats the same `if` in five files.
- Anything retried (jobs, handlers, migrations, deploy steps) is idempotent.
- Seams follow the rules page: only for a need the owner named.
- Interfaces models get wrong:
  - errors are part of the contract: one error shape, stable codes, no leaked internals;
  - one naming and pagination style across the surface;
  - once something is public, change it additively only; anything observable becomes a dependency.
- When a requirement does not fit, ask what the design would be if it had existed from day one, and move toward that.

## Record it
- Default: the spec's Design notes and Decisions.
- A one-way door gets a record in `docs/decisions/NNN-slug.md`: Context, Decision, Alternatives rejected, Consequences, eight lines at most. Follow the repo's own convention for records when it states one. Otherwise keep one current record per concern: when the decision changes, rewrite that record in place and date the rewrite; add a `Was:` line with the earlier choice and what changed it. No superseding record goes beside it. Any other choice stays in Design notes.

## Done when
- The output states the current shape, the chosen data and interfaces, the rejected alternative and why, the door type, and the risks, in under a page.

## Next
`write-spec` to record the shape in the spec, then the build skill for the work (phase map).
