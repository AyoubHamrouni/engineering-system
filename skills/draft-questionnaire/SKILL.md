---
name: draft-questionnaire
description: Turn a decision the owner cannot answer alone into a questionnaire for someone else to fill in. The owner types it. Not for questions the repo or the owner can answer (`clarify-intent`).
disable-model-invocation: true
---
# Draft a questionnaire

Prevents:
- a vague message to a stakeholder that returns vague answers;
- missing the one fact that decides the work.

## When
- The owner needs facts or decisions only another person holds.

## Process
1. Ask the owner, in one exchange, for the recipient's role, expertise and relationship, and the specific decisions or facts needed back. Interview about the send, which the owner can always answer. Done when you can name the recipient and list what the owner must walk away able to decide.
2. Read the repo first so no question asks what the code already answers.
3. Write `questionnaire-<slug>.md`: Purpose and the decision riding on it; From, To, how the answers will be used; a short Context for a reader who was not there; how to answer (partial answers and "I don't know" are useful); questions grouped under theme headings, most important first, each one idea with an empty answer stub and a one-line reason only where it could be misread; a closing "Anything else?".
4. Check that every item from step 1 has a question. Report the path. Do not send it: sending is an ask-first action.

## Done when
- The file exists and covers every needed decision or fact.

## Next
The owner sends it; `write-spec` or `clarify-intent` resumes with the answers.
