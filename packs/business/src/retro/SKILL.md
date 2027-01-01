---
name: retro
description: Run a weekly engineering retrospective from real evidence — git history, saved corrections, eval results, incident records — producing shipped/stalled/repeated-mistake analysis and concrete habit changes. Use weekly, after a ship burst, or when velocity feels off. Not for code review (review-change) or strategy (strategy-review).
---
# Retro

Prevents:
- retros that are vibes-sharing sessions with no artifacts;
- repeating the same mistakes because nobody wrote them down;
- celebrating activity (commits, PRs) instead of outcomes.

## Phase 1: Gather evidence (not opinions)

Collect before discussing:

- **Git**: `git log --since="7 days ago" --oneline`, PRs merged, branches abandoned.
- **Corrections**: `type: feedback` notes in this project's own folder under `~/.claude/projects/<project>/memory/` — what did the owner have to correct? Other projects' notes stay out: the retro is committed here.
- **Evals**: latest `evals/results/` if present.
- **Incidents**: `docs/incidents/` entries this period.
- **Stalled work**: `workspace status` output — worktrees, stashes, old branches.
- **Usage**: `node "$(dirname "$(readlink -f ~/.engineering-system/bin/workspace)")/usage-report.mjs"` if installed — which skills ran, which were bypassed.

## Phase 2: Analyze

Answer with numbers, not impressions:

1. **Shipped** — what reached users/main this period? (merged PRs, deployed changes)
2. **Stalled** — what started but didn't finish? Age of each stall.
3. **Repeated mistakes** — patterns in corrections/incidents: same class of bug, same skipped check, same review comment twice.
4. **Friction** — where did agents/humans fight the tooling? (hook blocks, rework loops, manual steps that should be automated)
5. **Unused capability** — skills/tools installed but never invoked (context cost without value).

## Phase 3: The retro doc

`docs/retros/{date}.md` (create `docs/retros/` if absent):

```markdown
# Retro — {date range}
## Shipped            (list + count)
## Stalled            (item → age → blocker → recommendation: finish/drop)
## Repeated mistakes  (pattern → count → root cause → proposed check/habit)
## Friction           (what slowed work → fix or accept)
## Unused             (installed-but-dead weight → keep/disable/remove)
## 3 habits for next week  (specific, checkable, owned)
```

## Phase 4: Feed the system

The retro's real output is changes, not prose:

- **Repeated mistake** → propose a concrete check (lint rule, hook, skill edit, eval fixture) and ask the owner to type `improve-the-system`, or file it as a task. "Be more careful" is not an output.
- **Stalled work** → each gets a decision: resume (with what unblocks it), park (documented), or drop.
- **Unused skills** → recommend disable/remove; context has a cost.
- Put a durable lesson where the next session reads it: the repo's AGENTS.md or a check.

## Phase 5: Compare (optional, weekly cadence)

If last week's retro exists, open with deltas: which habits stuck, which stalled items moved, whether repeated mistakes recurred. A retro that doesn't compare to the last one is a diary, not a feedback loop.

## Rules

- Evidence first, opinions second — every claim cites a commit, log line, or file.
- Include what went well; a retro that's all problems gets ignored.
- Keep it to one page. If the analysis needs more, the problem is the quarter, not the format.
- Action items must be checkable next retro ("reduce X rework" fails; "add eval fixture for Y" passes).
