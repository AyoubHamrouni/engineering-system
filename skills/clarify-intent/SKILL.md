---
name: clarify-intent
description: Interview the owner to find the need behind a request, or shape a rough idea into a brief. Use only when the owner asks to be interviewed or to refine an idea. Not for ordinary vague tasks: state assumptions and proceed, then `write-spec`.
disable-model-invocation: true
---
# Clarify intent

Prevents:
- building the literal request instead of the need;
- hidden decisions discovered after the code exists.

## When
- The owner says "interview me", "help me shape this" or similar.
- The owner has an idea but not yet a goal, a user or a success signal.

## Not when
- The task is clear enough to build: follow Judgment in the rules page.
- The task needs a spec, not a conversation: `write-spec`.

## Process
1. Read the repo and documents first. Ask only what they cannot answer.
2. Write one sentence for your current best read of the need, with a confidence figure and what is still missing.
3. Send one question at a time, each with your recommended answer, so the owner can reply "yes". The reply decides the next question.
4. Listen for answers that sound like best practice rather than a want ("scalable", "the standard way"). Ask: "If you did not have to justify it, what would you want?"
5. Converge in about 7 questions or fewer. You are done when you can predict the owner's answer to the next three questions. If you cannot after several rounds, say that something foundational is missing.
6. Optional, for a rough idea: offer 3 genuinely different directions, each with its trade-off, then recommend one. Keep the simplest direction that solves the real problem.
7. Write the brief and save it to `.agent-work/<slug>/brief.md`:
   - Goal
   - Users
   - Success signal
   - Out of scope
   - Open risks

## Rules
- Out of scope is mandatory; half of misalignment is silent disagreement about what is not built.
- "Whatever you think" means the owner has no view either: re-ask as a choice between two concrete options.
- Log every default you picked under Decisions.

## Done when
- The brief has all five parts, in the owner's own words where possible.
- Each open risk has a recommended default.

## Next
`write-spec`, which consumes the brief.
