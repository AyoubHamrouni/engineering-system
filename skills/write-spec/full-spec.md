# Full spec template

For Deep work and anything others depend on. A Standard change uses the shorter example in the skill.

```markdown
---
id: <YYYY-MM-DD>-<slug>   # equals the folder name
status: draft | approved | building | implemented | superseded
approved_by: <name> (<chat|PR review>, <date>)   # only when a yes was needed
links: { intent: <path>, issue: <url>, pr: <url> }
---
# <Title>
Needs a yes: no, because <how it is undone> | <the decision>   # Deep only

## Goal
The outcome, who it serves and why now, in 2-4 sentences.

## Acceptance criteria
- [ ] <observable behavior, including a failure or edge case>

## Out of scope
What a reasonable reader might expect that this does not do.

## Constraints and quality bar
Compatibility, performance budgets, security needs, dependencies, and a number for any
bar that matters (coverage, latency, accessibility). Owner-named future needs go here
as seams to leave, not features to build.

## Design notes
Only decisions that constrain the code: data shapes, interfaces, error semantics.
Each rejected alternative in one line.

## Decisions
The same table as in the skill's example: one row per default the owner may care about.

## Open questions
Each with the default you are proceeding on.
```
