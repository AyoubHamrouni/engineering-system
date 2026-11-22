---
name: pick-a-move
description: Tell the owner which owner-invoked move fits the situation. The owner types it when unsure what to run.
disable-model-invocation: true
---
# Pick a move

Prevents:
- the owner having to remember every move.

## When
- The owner is unsure which move to run.

## Process
1. Read the owner's situation. Match it to one row; if two fit, name both and the first to run.
2. Reply with the move, its one-line reason, and the exact text to type. Do not run it: owner-invoked skills cannot call each other.

| Situation | Move |
|---|---|
| A rough idea, or you want to be interviewed | `clarify-intent` |
| A task ready to run end to end by tier | `deliver-change` |
| Too big or foggy for one session | `chart-the-way` |
| A decision only someone else can answer | `draft-questionnaire` |
| A new repo, or the verify setup drifted | `setup-repo-verification` |
| A repo health check | `audit-repo` |
| The same agent mistake keeps happening, or editing these rules | `improve-the-system` |

## Done when
- The owner has one move to type, or a stated reason none applies.

## Next
The owner runs the move.
