---
name: clarify-intent
description: "Interview the owner to find the need behind a request, write it up as an intent, or turn a decision only someone else can make into a questionnaire. Use only when the owner asks to be interviewed or to refine an idea. Not for ordinary vague tasks: state assumptions, then `write-spec`."
disable-model-invocation: true
---
# Clarify intent

Prevents:
- building the literal request instead of the need;
- hidden decisions discovered after the code exists;
- a need that lives only in chat, with no artifact a later stage can read.

## When
- The owner says "interview me", "help me shape this" or similar.
- The owner has an idea but not yet a goal, a user or a success signal.
- The need comes from someone other than the builder, or the change is Deep and its goal is unclear.
- Facts or decisions only another person holds: write a questionnaire (step 8).

## Not when
- The task is clear enough to build: follow Judgment in the rules page.
- The task needs a spec, not a conversation: `write-spec`.

## Process
1. Read the repo and documents first. Ask only what they cannot answer.
2. Write one sentence for your current best read of the need, with a confidence figure and what is still missing. Name the ambitious version of the goal and the smallest version that delivers its core value; say which the intent targets and why.
3. Work in rounds. Each round asks the whole frontier: every question whose prerequisite answers are already known. Number them, give each a recommended answer, and word each so "yes" accepts it. A question that depends on one still open waits for a later round. Facts are yours to find (read, run, or send a subagent); ask only decisions.
4. Listen for answers that sound like best practice rather than a want ("scalable", "the standard way"). Ask: "If you did not have to justify it, what would you want?"
5. Each answer reshapes the frontier: recompute it and ask the next round. You are done when the frontier is empty and you can predict the owner's answer to the next three questions. Expect about 3 rounds; if you cannot converge, say that something foundational is missing.
6. Optional, for a rough idea: offer 3 genuinely different directions, each with its trade-off, then recommend one. Keep the simplest direction that solves the real problem.
7. Write the intent to `docs/changes/<YYYY-MM-DD>-<slug>/intent.md` (use `.agent-work/<slug>/intent.md` when the work will not end in a PR). Front matter as in the `write-spec` template, with `status: draft | accepted | rejected`. Sections, in the originator's own words where possible:
   - Problem
   - Proposed outcome
   - Users and systems affected
   - Success signal
   - Constraints
   - Out of scope
   - Open questions, each with a default
8. For a questionnaire to someone else: first ask the owner, in one exchange, for the recipient's role, expertise and relationship, and the decisions or facts needed back. Read the repo so no question asks what the code answers. Write `docs/changes/<id>/questionnaire.md` beside the intent: Purpose and the decision riding on it; From, To, how the answers will be used; a short Context; how to answer (partial answers and "I don't know" are useful); questions grouped under theme headings, most important first, each with an empty answer stub; a closing "Anything else?". Do not send it: sending is ask-first.

## Rules
- Out of scope is mandatory; half of misalignment is silent disagreement about what is not built.
- "Whatever you think" means the owner has no view either: re-ask as a choice between two concrete options.
- Log every default you picked under Decisions.
- An intent is `accepted` when its author is not the builder, or when the owner says so.

## Done when
- The intent has all seven sections, and each open question has a recommended default.
- A questionnaire, if asked for, covers every needed decision or fact.

## Next
`write-spec`, which links the intent.
