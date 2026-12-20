---
name: checkpoint-and-resume
description: Save a checkpoint another session can resume from, and resume from one. Use when pausing mid-task, when context is running low, before a handoff, when picking up earlier work ("continue the X work"), when a handoff note exists in `.agent-work/`, or after an interruption.
---
# Checkpoint and resume

Prevents:
- losing state across sessions;
- trusting a stale or false handoff;
- redoing finished work.

## When
- Pausing, running low on context, handing off, or picking up earlier work.
- Crossing a phase boundary: choose continue, subagent, clear, handoff or compact with `boundaries.md` in this folder.

## Process
### Checkpoint
1. **Stop at a safe boundary.** Finish the current step or back out of it. Start nothing new, and stop any subagents you started.
2. **Make the work durable without irreversible actions.** Commit in-progress work on the current branch as `wip: <what>`. If the tree is broken, say so in the commit body. Squash `wip:` commits before the PR. Push only if the branch was already pushed. Run `node ~/.engineering-system/bin/workspace status` (or `node scripts/workspace.mjs status` in this repo) to capture active worktrees and branches.
3. **Write `.agent-work/<slug>/handoff.md`.** Point to files instead of copying them, and keep it under 60 lines.
   ```markdown
   # Handoff: <task>
   Goal: <owner's goal and done-condition; spec path if any>
   State: branch <name> @ <sha> in <worktree path (base: <branch>)>; tree clean|dirty; last check: <what> → <verdict>
   Done: <units completed, each with its verification>
   Next: <the very next action, concrete enough to start without re-deriving it>
   Then: <remaining units in order>
   Decisions: <decision → why> (only ones not already in the spec)
   Dead ends: <what was tried and ruled out, with evidence>
   Gotchas: <environment quirks, flaky tests, commands that matter>
   Pending owner decisions: <items with recommended defaults>
   ```

### Resume
1. **Read the handoff.** If there is none, rebuild the picture from the spec, `git log` and `git diff` against the base branch, `.agent-work/`, and any open PR.
2. **Confirm the record matches reality.** Check the branch, the commit and the tree status. Treat every claim in the record as unverified: rerun its last check. If the record is wrong, correct the handoff now, before continuing, and say so in your report.
3. **Do not repeat work.** Leave completed, verified work alone, and do not revisit recorded dead ends.
4. **Continue from Next.** Update the handoff at each later checkpoint. When the task is complete, rewrite it as a short done record: what shipped and how it was verified.

## Rules
- Long runs: keep `.agent-work/<slug>/log.md` append-only, one line per significant decision or result: `<time> | <decision or result> | <evidence>`.
- Compaction bridge: before or after context compaction, run `node ~/.engineering-system/bin/learn compact --file .agent-work/<slug>/handoff.md` (or `node scripts/learn.mjs compact`) to carry open learnings forward in 15 lines or fewer.

## Done when
- A fresh session could start from `Next` without asking anything, and every claim in the handoff is true.

## Next
Resume the phase the handoff names.
