---
name: coordinate-agents
description: Split work across subagents or parallel sessions and integrate their results. Use for independent parts that can run in parallel, bulk reading that would flood your context, or delegated implementation or review. Not for tightly coupled changes.
---
# Coordinate agents

Prevents:
- flooding the main context;
- briefs without a contract;
- trusting worker reports;
- two workers editing the same files.

## When
- Independent investigations or units that touch disjoint files.
- Bulk reading (logs, large codebases, many documents) where you only need a summary: use the `investigator` agent.
- An independent perspective such as a review (`review-change`).

## Not when
- Tightly coupled changes to the same files, tasks smaller than their brief, or decisions that need the whole picture. One owner with full context beats a team.

## Process
1. Isolate parallel writers: each gets its own git worktree and branch (`git worktree add ../<repo>-<slug> -b <branch>`), or a disjoint file set declared up front. One writer per file set. Run `node ~/.engineering-system/bin/workspace status` to see existing worktrees; after integrating, `workspace sweep` removes only clean merged worktrees/branches.
2. Write each brief for a capable engineer with none of your context:
   ```
   First read <absolute path to this skill folder>/worker-contract.md.
   Worktree: <absolute path>   Branch: <name>   Base: <branch>
   Goal: <overall goal, one line>. Your part: <specific outcome>.
   Context: <file paths and spec sections to read; do not paste their content>.
   Done when: <checkable criteria>. Verify with: <commands>.
   Boundaries: <what you may change; what you must not touch>.
   Return: <exact shape, e.g. verdict + evidence + files changed, max 200 words>.
   ```
3. Pass pointers, not pasted files. Load context just in time. Ask workers to summarize bulk output instead of returning it.
4. Integrate: you own every result. Read the diff yourself and rerun the decisive check; do not trust the report.
5. A report without evidence, or one that claims success while checks fail, is NOT VERIFIED. Send it back once with the specific gap; if it fails again, take the work over or re-scope it.
6. Settle conflicting results by running the check that decides, never by vote.
7. Retry a worker at most twice, each time with a changed brief (more context or narrower scope). After that, re-plan.
8. Use a fresh agent per unit. Continue one only when it holds state that is expensive to rebuild. When executing a plan of independent tasks, review each returned task before starting the next: first does it match the task's contract, then is the code sound (`review-change`).

## Rules
- Without subagents, run the same units one after another, using `checkpoint-and-resume` between large units.

## Done when
- Every unit's result was verified by you, and the integrated whole passes the decisive check.

## Next
`verify-work`.
