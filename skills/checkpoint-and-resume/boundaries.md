# Phase boundaries

A phase is a chunk of work in one session: the interview, the build, the review. Decide how to cross a boundary *at* the boundary. Mid-phase, continue or delegate the rest to a subagent.

Reasoning quality drops well before the context window fills. A published rule of thumb puts the sharp zone near 150k tokens on frontier models; this repo has not measured it, so treat it as a prompt to check, not a limit.

## Pick the first that fits
1. **Subagent**: the next task is self-contained and returns a report (research, review, bulk reading, one ticket). It starts with a fresh window and sees only what you point it to, so pass paths, not summaries.
2. **Continue**: the next phase builds on what is in context and the window is still small (under about 100k tokens). Costs nothing.
3. **Clear**: nothing in context matters to the next phase, and everything that does is already durable (spec, plan, commits, handoff).
4. **Handoff**: a new tool, a new directory, another person, or a side task forked mid-phase. Write the handoff as the skill describes. It buys portability, not memory.
5. **Compact**: the context is large and still needed. Compact at the boundary, never mid-phase, after anything needed later is written down.

## Rules
- Make it durable before you clear or compact: decisions in the spec, state in a commit, next step in the handoff.
- Interview, spec and plan belong in one window; split the build from them, not the other way round.
- A chain of steps that are each tempted to rush the next is a reason to split by subagent, so later steps stay out of view.
