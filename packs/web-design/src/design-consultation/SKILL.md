---
name: design-consultation
description: Define or extract a design system for a project — color, typography, spacing, radius, elevation, motion — and write it to a DESIGN.md the whole repo can follow. Use when a project has no design language, when UI looks inconsistent, or before building any user-facing surface. Not for reviewing an existing page (use design-review) or generating variants (use design-shotgun).
---
# Design Consultation

Prevents:
- every component inventing its own colors, radii and shadows;
- "make it look good" with no tokens to check against;
- design decisions that live only in one agent's head.

## Step 1: Find what exists

Before proposing anything, look for an existing language:

- CSS custom properties (`:root { --color-... }`), Tailwind config, theme files, `DESIGN.md`, `design/`, `brand/`, logo/SVG assets.
- 2–3 representative screens or components — screenshot them with `browser` if they are live.

If tokens exist, this skill's job becomes **codifying and extending** them, not replacing them. Say what you found and what you kept.

## Step 2: Interview (only what you can't see)

Ask the user — do not guess — for what the code can't tell you:

1. Product personality in three words (e.g. "calm, precise, warm").
2. Audience and context (developer tool vs. consumer marketing vs. internal dashboard).
3. Hard constraints: brand colors, accessibility level, dark mode, existing font licenses.
4. References they love — and what specifically about them.

If the user says "you decide," pick a coherent direction and record it as a decision, not a question.

## Step 3: Write `DESIGN.md`

At the repo root (or `docs/design.md` if the repo has a docs convention). Keep it short — tokens and rules, not essays:

```markdown
# Design

## Principles
- <2–3 lines: the personality translated into rules>

## Color
- `--color-bg`, `--color-surface`, `--color-text`, `--color-muted`, `--color-accent`, `--color-danger`
- <usage rule per token, e.g. "accent is for primary actions only">

## Typography
- Display / body / mono: family, weight, scale (e.g. 1.25 ratio)

## Spacing & layout
- Base unit (4px or 8px), container widths, grid rules

## Radius, elevation, motion
- Radius scale, shadow levels, duration/easing tokens

## Do / Don't
- <5 concrete rules a reviewer can check>
```

Rules for the tokens themselves:

- **Semantic names, not decorative ones.** `--color-surface` beats `--color-light-gray-2` — themes and dark mode depend on it.
- **One accent.** If the product needs a second accent, it is a sign, not a color.
- **Every token earns its place.** Five spacing steps beat twelve.
- **Motion has a purpose list** (feedback, continuity, state change) — "everything animates" is not a system.

## Step 4: Verify it works

Apply the tokens to one real screen or component. Screenshot before/after with `browser`. If the result looks worse than what existed, the tokens are wrong — iterate on the tokens, not the component.

## Output

- `DESIGN.md` committed at repo root.
- A short report: what existed, what was decided, what was kept, open questions.
