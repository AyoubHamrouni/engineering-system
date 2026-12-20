---
name: improve-the-system
description: Turn repeated agent mistakes or owner corrections into durable fixes, preferring enforced checks to new instructions. Use when the owner asks to learn from a session, when a mistake repeats, or when editing these rules and skills.
disable-model-invocation: true
---
# Improve the system

Prevents:
- repeating the same mistake;
- fixing behavior with more prose when a check would hold.

## When
- The owner asks to learn from sessions, or the same kind of mistake happened more than once.
- The owner asks to edit the rules page or a skill.

## Process
1. Read the primary sources: open learnings (`node ~/.engineering-system/bin/learn digest`, or `node scripts/learn.mjs digest` in this repo), the session transcript (default: the current one), commits, review comments. For each mistake list what happened, what should have happened, and the evidence. Record reusable patterns with `learn.mjs add --kind <k> --summary <s> --evidence <e>`.
   Look first for these failures of the environment:
   - **Navigation:** the agent took long to find a file or missed a hidden dependency.
   - **Missing check:** an automated check would have caught it. Read the repo's own check command first; an existing check that is unwired or broken is the finding.
   - **Tool economy:** an expensive tool call a cheaper one could replace.
   - **No-ops:** an instruction in a steering file that changed nothing the agent did.
   - **Incident:** a production signal that `triage-incident` recorded: the fix is a regression test or an eval case, not a sentence.
   - **Information access:** a fact the agent needed and could not reach (dev server logs, read-only access to a service).
2. Group by root cause, not symptom. Note one-off mistakes that are unlikely to recur, then drop them.
3. Choose the strongest fix that works, in this order:
   1. **Structure:** change the code so the mistake cannot be expressed (types, API shape, removing the footgun).
   2. **Type or lint check:** with an error message that tells the agent how to fix it.
   3. **Test.**
   4. **Repo instruction:** a line in the repo's AGENTS.md, for repo-specific facts.
   5. **System instruction:** an edit to a skill or the rules page, for something that applies across repos.
4. Prove a check works: it fails on the original mistake and passes on the correct version.
5. For a system edit, follow `authoring.md` in this folder. Name the observed failure each edit addresses, prefer changing a line to adding one, delete instructions a check now enforces, and add a skill only when a play in the playbook (PLAYBOOK.md at the repo root) needs it, citing the play, or, for a line serving no play, an observed failure with a measured gain (SCOPE.md at the repo root).
6. After any skill edit, rerun the harmony review (`node scripts/lint.mjs`, and the cross-skill review described in `authoring.md`) and the eval scenarios relevant to the change, before and after.

## Output
- Each pattern, its proposed fix, the level, and the evidence.
- Make the system-level edit (rules page, skills) and report it under Decisions, with the evidence behind it. Mark handled learnings with `learn.mjs resolve <id> --status promoted|dismissed --resolution <r>`. Repo-level checks follow normal authority: act, then report.

## Done when
- Every fix is at the strongest level that works and its check was proven.

## Next
None: report the fixes made.
