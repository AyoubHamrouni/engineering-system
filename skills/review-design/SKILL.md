---
name: review-design
description: Review a spec or design document with fresh-context personas before it is built. Use on Deep specs, one-way doors or any design-doc review request. Not for a diff or PR (`review-change`).
---
# Review a design

Prevents:
- approving a spec the author already believes;
- unstated assumptions a fresh reader cannot resolve;
- plans that leave design decisions to the implementer;
- documents that misdescribe the code they claim to extend.

## When
- Before building from a Deep spec, together with its plan.
- `design-architecture` recorded a one-way door.
- The owner asks for a review of a spec, design note or decision record before building.

## Not when
- Reviewing a diff, branch or PR: `review-change`.
- A whole-repo audit: `audit-repo`.
- Light work: the narrowest check is enough.

## Process
1. **Take the target.** A document path (`spec.md`, `plan.md`, a design note, a decision record) or a small set of them. Default: the spec and its plan reviewed as one document.
2. **Build the context list.** Files the document links or cites, plus the code it describes or extends. Cap at about 10 files; ask before including anything outside the repo. Reviewers get paths, not pasted content.
3. **Pick personas for this document:**
   - always `comprehension` and `zoom-out`;
   - the document contains an implementation plan or task list: add `implementation-readiness`;
   - the document asserts facts about existing code (APIs, behavior, paths, counts): add `codebase-details`.
   Say which personas you picked and why, in one line.
4. **Spawn one fresh subagent per persona.** Each brief: read `<this skill folder>/personas/<name>.md` first; you have no prior context — audit `<doc paths>` against `<context file paths>`; read-only; return findings only. Do not include your own reasoning, summary or confidence. Wait for every report. Persona files live beside this skill in `personas/`; resolve the absolute path before briefing.
   - No subagent tool: run the personas as sequential passes and label the report `same-context review` — weaker, and the report must say so.
5. **Verify before consolidating.** Every finding needs a concrete case (this input or situation leads to this wrong outcome) or the word `unverified`. Re-check each claim against the document and the code yourself; drop what does not hold. A persona you cannot verify is listed under `Failed reviewers:`, not silently dropped.
6. **Write the report** in the format below: next to the document when it lives under `docs/changes/` or `docs/decisions/` (committed gate evidence), otherwise `.agent-work/<slug>/design-review.md`. Check the spec's `Needs a yes:` line against the ask-first list; a wrong answer is a Must fix. When a yes is needed, end with the decision brief: findings by severity and the approval question. Otherwise, called from `write-spec` or `deliver-change`: return the findings so the author folds them in and goes on. Asked only for a review: report and stop.

## Report format
Start with `What this document proposes:` in two or three sentences. Group findings as **Must fix** (the document cannot be built from correctly or safely as written), **Should fix** (a fresh reader will stumble, a decision is missing, a code claim is wrong) and **Nice to have**. Skip empty groups. Number findings across groups. Each finding has:
- the title and location (`path:line` or section);
- **What this is:** one or two sentences;
- **Problem:** the concrete case;
- **Fix:** the smallest document change;
- **If we skip it:** the cost.

End with `Result: approve.`, `Result: fix N, M first.` or `Result: not ready — <one line>`. Then `Not checked:` if something mattered and no persona could check it.

## Rules
- Reviewers are read-only. They never edit the document; applying findings is a separate step for the author or the owner.
- Findings feed the approval decision; they do not approve anything themselves.
- A section no persona can paraphrase is a Must fix, not a style note.
- At most 2 rounds: after fixes, re-run only the personas whose findings were addressed.

## Done when
- Every selected persona reported or is named under `Failed reviewers:`, every kept finding has a concrete case or `unverified`, the report file exists, and a needed yes is asked for in one brief.

## Next
- Part of a build, and no yes needed or already given: `build-in-slices`. Findings to fix: back to the author, then re-run the affected personas.
