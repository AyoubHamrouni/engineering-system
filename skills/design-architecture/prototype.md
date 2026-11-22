# Prototype to learn

A prototype is throwaway code that answers one question. Use it when two shapes cannot be told apart on paper.

## Pick the question
- **Does this logic or state model hold up?** One self-contained file (HTML or a script) that drives the state through the hard cases and prints the full state after every step.
- **What should this look like?** Three or more radically different variants on one route, switched by a URL parameter.

## Rules
- Name it so a reader sees it is a prototype, and keep it beside the code it informs.
- Start with one command. State lives in memory; persistence is the thing under test, not a dependency.
- No tests, no error handling beyond running, no abstractions.
- Done means the question has an answer: write the verdict and the question in the spec's Decisions, fold the validated decision into real code, commit the prototype to a throwaway branch, and keep it out of the main branch.
