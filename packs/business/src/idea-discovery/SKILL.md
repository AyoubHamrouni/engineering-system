---
name: idea-discovery
description: Turn customer discovery from "ask people if they'd use it" into structured interviews with an evidence log — interview plan, anti-pattern warnings, and debriefed conversations. Produces founder/discovery/conversations.md. Run after idea-hypothesis; runs in parallel with idea-research. Use when validating problem hypotheses with real humans. Not for usability testing of built software (that's a different method — say so and adjust).
---
# Idea Discovery

Prevents:
- pitching the idea and counting politeness as validation;
- interview notes that can't be audited later;
- talking only to friendly users who tell you what you want to hear.

Discovery tests **problems and past behavior**, not the solution. People can't predict what they'll do; they can accurately report what they did.

## Phase 0: Read the hypothesis

`founder/hypothesis.md` exists? Pull the "who has this problem" answer — that's the interview target. If the target is "everyone," narrow it before recruiting.

## Phase 1: Plan the conversations

Write the plan before the first call:

- **Recruiting**: where do these people actually congregate? (communities, LinkedIn, customers of adjacent tools, paid recruiting as last resort). Aim for 5+ completed conversations before drawing conclusions.
- **Screener**: 3–5 questions that confirm they match the target profile — and disqualify politely.
- **Interview guide** (~45 min):
  - Context first: "walk me through the last time you dealt with X" — specifics, not opinions.
  - Problem exploration: how often, how costly, what have they tried.
  - **Do not describe the product.** If they ask, say "I'm researching how people handle this — not selling anything."
  - One wrap question: "who else should I talk to?" (referral chains beat cold recruiting).

## Phase 2: The anti-patterns (say these before every interview)

- Don't pitch. Don't defend. Don't explain the solution.
- Don't ask "would you use/pay for X?" — ask about the last time it happened.
- Don't lead: "don't you think it's frustrating when..." produces agreement, not data.
- Don't argue with a polite "that's interesting." Politeness is not signal.
- Record with consent; take verbatim notes on emotionally loaded answers.

## Phase 3: Debrief each conversation

Immediately after each call, append to `founder/discovery/conversations.md`:

```markdown
## {date} — {role/segment, anonymized}
### What they do today
### Problem evidence        (verbatim quotes, frequency, cost)
### Workarounds tried
### Surprises / contradictions
### Follow-up questions
### Signal strength         (strong / weak / negative — be honest)
```

## Phase 4: Report

After 5+ debriefs, summarize:

- Patterns across conversations (with counts, not vibes).
- Where the hypothesis was confirmed, complicated, or contradicted.
- Who to talk to next (segments that were under-sampled).
- Updated kill criteria check: does the evidence still allow building?

Update `founder/journey-map.md`: discovery done, N conversations, headline finding.

## Rules

- Negative evidence is the most valuable output. A discovery phase that only confirms is a pitching phase.
- Anonymize names/employers in committed files; keep raw notes private if they contain sensitive detail.
- If recruiting stalls below 3 conversations, report that honestly — "we couldn't find people with this problem" is itself evidence.
