---
name: idea-prototype
description: Design the cheapest test that produces behavioral evidence for a product hypothesis — fake doors, concierge tests, landing pages, Wizard-of-Oz — with pre-registered success and failure criteria. Produces founder/prototype/ artifacts. Run after idea-hypothesis, parallel to research/discovery. Use when the question is "will anyone actually do/use/pay for this" before building the real thing. Not for prototyping implementation details of confirmed work.
---
# Idea Prototype

Prevents:
- building the real product to answer a question a fake door could answer;
- tests with no pre-registered criteria (results get rationalized after);
- prototypes that test "do they like it" instead of "do they do it."

## Phase 0: Read the evidence

`founder/hypothesis.md` + whatever exists in `founder/research/` and `founder/discovery/`. The prototype should test the **most load-bearing untested assumption**, not the most exciting feature.

## Phase 1: Choose the cheapest test that could fail

Order by cost — pick the first that can actually produce signal:

1. **Concierge / Wizard-of-Oz** — do the service manually for 1–5 users. Highest signal per dollar; tests demand before any software exists.
2. **Fake door** — a landing page or button for the thing that doesn't exist; measure clicks/signups, then deliver manually or explain.
3. **Landing page + waitlist** — tests interest at scale, weaker on commitment.
4. **Throwaway prototype** — real UI, fake backend (hours of work, still cheap vs. production).

Reject tests that only measure opinions ("would you use this?"). The metric must be a **behavior**: signed up, clicked, showed up, paid, came back.

## Phase 2: Pre-register the test

Write it down BEFORE running — this is the contract that prevents rationalization:

```markdown
# Prototype test — {name}
## Hypothesis under test   (the specific assumption, quoted from hypothesis.md)
## Test                    (what users experience, step by step)
## Audience                (who, how many, where recruited)
## Success criteria        (e.g. "≥30% of visitors click AND ≥5 complete the flow")
## Failure criteria        (e.g. "<5% click-through after 200 visits")
## Budget                  (money + hours cap)
## What we do on each outcome  (success → next stage; fail → pivot or kill, named in advance)
## Ethics                  (what users are told; no dark patterns; how we fulfill promises manually)
```

Save under `founder/prototype/<name>.md`.

## Phase 3: Run it

Execute within budget. For web tests, `design-html` + `make-pdf`/`browser` skills produce the page; analytics or even manual click-counting is fine at this scale. Log everything: traffic sources, drop-off points, verbatim user reactions.

## Phase 4: Verdict

Report against the pre-registered criteria only:

- **PASS** — criteria met; document what it does and doesn't prove (a fake door proves interest, not retention).
- **FAIL** — criteria missed; the honest output is "this assumption is weakened," plus which pivot the pre-registration named.
- **INCONCLUSIVE** — underpowered (not enough traffic/users); say what sample size would settle it.

Update `founder/journey-map.md` and link the test doc from `hypothesis.md`.

## Rules

- Never move the goalposts after seeing results. If criteria were wrong, write a NEW test doc — keep the old one.
- A concierge test that users love but won't pay for still failed — price is part of the hypothesis.
- Ethics are not optional: fake doors must deliver or clearly disclose; don't burn the user's trust for a metric.
