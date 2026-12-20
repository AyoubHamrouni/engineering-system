---
name: chart-the-way
description: Plan work too big for one session as a map of decision tickets, then resolve them one per fresh session until the way is clear. The owner types it with a loose, large idea. Not for work one session can hold (`write-spec`).
disable-model-invocation: true
---
# Chart the way

Prevents:
- charging at a large goal before the decisions that shape it are made;
- one decision buried across many sessions' context;
- a plan nobody can resume.

## When
- The owner has a large, foggy goal: a migration, a new subsystem, a product area.
- The work will outlast one session's context.

## Not when
- One session can hold it: `write-spec`.
- The need itself is unclear: `clarify-intent` (owner-invoked, so tell the owner to run it).

## Process
1. Name the destination in one or two lines: a spec to hand off, a decision to lock, or a change made in place. Done when a stranger could tell whether the map reached it.
2. Create `.agent-work/<slug>/map.md`: Destination, Notes (domain, standing preferences), Decisions so far (one line each, pointing at its ticket), Open tickets.
3. Make each unresolved decision a ticket file in `.agent-work/<slug>/tickets/`: the question, what is known, options if any, which tickets block it. One decision per ticket; a ticket with no blockers can start now.
4. Resolve one ticket at a time, each in a fresh session or subagent that reads the map and that ticket only. Resolving means a recorded decision with its reason, a new ticket for anything it uncovered, and a one-line gist on the map. Plan, do not build.
5. A decision lives in one place, its ticket; the map only gists and points. Refer to tickets by title, never by bare number. When a piece is ready, copy each decision it needs into that piece's spec (Decisions table) or, for a one-way door, a record in `docs/decisions/`; the map is scratch and does not survive the work.
6. Stop when no open ticket blocks the destination. Hand off to `write-spec` for each piece that is ready to build, and `checkpoint-and-resume` for the boundary.

## Rules
- The pull to just do the work signals the edge of the map: hand it to the build skills.
- A decision the owner must make goes to them as a numbered question with a recommendation; the rest proceed on stated assumptions.

## Done when
- The map lists every decision made, no open ticket blocks the destination, and each ready piece has a named next skill.

## Next
`write-spec` per ready piece.
