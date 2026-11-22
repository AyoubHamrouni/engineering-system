# Domain language and decision records

Use when the change names or renames a concept, or when two people (or two files) use one word for two things.

## Glossary
- A glossary file named GLOSSARY.md at the repo root (or one per context, with a map file listing them). Create it when the first term is resolved, not before.
- One entry per term: the canonical name, one sentence of meaning, the words it replaces. No implementation details, no spec, no scratch notes.
- Update it the moment a term is settled, not at the end.

## While designing
- **Challenge a clash.** If a term conflicts with the glossary, say so and ask which meaning holds.
- **Sharpen vague words.** "Account" meaning a customer or a login gets two names.
- **Probe with a scenario.** Invent an edge case (a partial cancellation, a refund after a merge) and see whether the model answers it.
- **Check the code.** When the owner says how something works, confirm the code agrees; a contradiction is a finding.

## Decision records
Write one in `docs/decisions/NNN-slug.md` only when all three hold:
1. hard to reverse;
2. surprising without context;
3. the result of a real trade-off between alternatives.

A missing one means a line in the spec's Decisions, not a record.
