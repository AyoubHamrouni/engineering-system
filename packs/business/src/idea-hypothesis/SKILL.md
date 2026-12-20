---
name: idea-hypothesis
description: Turn a raw product idea into a written, falsifiable hypothesis — forcing questions, a devil's-advocate pass, and a design doc skeleton. First stage of the founder journey; run before research, discovery, or any build. Use when someone says "I have an idea" or "should we build X". Not for improving an existing product's direction (use strategy-review) or speccing confirmed work (use write-spec).
---
# Idea Hypothesis

Prevents:
- building on a vibe instead of a testable claim;
- ideas that can't be wrong (unfalsifiable = useless);
- skipping to solutions before the problem is stated.

All artifacts live in `founder/` inside the project — create the directory on first use.

## Phase 1: Capture the idea in one sentence

"For [who], [product] is a [category] that [key benefit]." If the user can't fill the blanks, that gap is finding #1 — interview until it fits on one line.

## Phase 2: The forcing questions

Answer each in writing. "Don't know" is a valid answer — it becomes a research question, not a guess.

1. **Who has this problem, specifically?** Not "users" — a person with a role, a context, a frequency.
2. **What do they do today instead?** The real competitor is usually a spreadsheet, a person, or tolerance.
3. **Why now?** What changed that makes this possible or urgent?
4. **What's the wedge?** The smallest version that delivers the core value to the first 10 users.
5. **How will we know it works?** One observable behavior, not a sentiment ("they'll love it" is not evidence).
6. **What would make us kill it?** Pre-commit the failure condition before attachment sets in.

## Phase 3: Devil's advocate

Argue against the hypothesis as if you were a skeptical investor who has seen 100 of these:

- Steelman the strongest objection (usually: "the status quo is free and good enough").
- List the assumptions the idea dies without, ranked by how load-bearing they are.
- For each load-bearing assumption, name the cheapest test that could disprove it.

Record this as a For/Against table — the Against column must be honestly filled, not token opposition.

## Phase 4: Write the artifacts

`founder/hypothesis.md`:

```markdown
# Hypothesis — {one-line idea}
## The claim          (the sentence from Phase 1)
## Forcing answers    (Q1–Q6)
## Devil's advocate   (For/Against table + load-bearing assumptions + cheapest tests)
## Kill criteria      (pre-committed)
## Status: UNTESTED
```

`founder/design-docs/idea.md` — one page: problem, users, wedge, what we're NOT building, open questions. This is a sketch, not a spec; `write-spec` takes over once the hypothesis survives.

## Phase 5: Gate

End by telling the user which stage-gate evidence exists and what's missing. The hypothesis is UNTESTED until `idea-research`, `idea-discovery`, and `idea-prototype` produce their artifacts — `founder-gate` enforces this.

## Rules

- Every claim about users or the market is either cited (source URL, interview, data) or marked ASSUMED. Unmarked assumptions are how bad ideas ship.
- If the devil's advocate wins convincingly, say so plainly — a killed idea in week one is a success.
- Update `hypothesis.md` status when evidence lands; never silently rewrite history.
