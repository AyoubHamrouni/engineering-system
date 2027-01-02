---
id: 2027-01-02-autopilot-any-agent
status: implemented
approved_by: owner (chat, 2027-01-02)
links:
  plan: docs/changes/2027-01-02-autopilot-any-agent/plan.md
---
# Spec: release 1.4.0, one yes per job, in any agent

Tier: **Deep**. It loosens a guard and lets agents merge their own work.
Needs a yes: given. The owner approved fewer prompts and a standing permission to merge, and asked for a design that favors no agent or harness. Undone by installing 1.3.0.

## Goal
The owner approves a job once and the agent finishes it, in whichever agent or harness runs it. Until now the system worked against this.

| Finding, 35 days to 2 January | Evidence |
|---|---|
| Guard prompts caught nothing the owner wanted stopped | 152 traced from prompt to result: 152 allowed, 0 refused |
| They asked twice | 37 of 58 merge prompts followed a message that approved something or named the merge |
| They ignored the permission mode the owner had chosen | A hook's `ask` prompts in every Claude Code mode, and is a refusal in Codex and in any run without a person |
| The system leaned toward one agent | 266 of 275 recorded trials ran on Claude Code; the other agents have no working guard |

## Acceptance criteria
- [x] **C1** The guard stops only what cannot be undone and no other gate catches: wiping a disk, the home folder or a folder directly in it, a path outside home, or a repo holding work that is pushed nowhere; force-pushing over or deleting a protected branch; merging past branch protection with `--admin`; deleting a repo; changing secrets, access or branch protection; production deploys and package publishing through the tools `hooks/guard-core.mjs` names; destroying data in a database that is not local; purchases; outside messages. — `hooks/tests/guard-cases.json`, `guard-mcp.test.mjs`
- [x] **C2** Merges, ordinary pushes, `sudo`, local git discards, local databases and deletes deeper inside home (except a repo with unpushed work) no longer prompt. A command that hides a C1 action behind one of these, a variable, a `cd`, a loop or an earlier checkout still stops. — same table, including the strings from two independent reviews
- [x] **C3** The guard reads no agent's permission mode, so every agent that runs it gets the same answer. — test "the answer does not depend on the permission mode"; the Claude Code and Codex entry points agree
- [x] **C4** Replaying the 152 commands that prompted leaves at most 10 that still would. — 7 remain: 2 commands, 5 edits to paths a repo protects itself. Over 11,574 distinct commands from the same 35 days, 8 stop. Replayed on one machine; the commands are private and not in the repo
- [x] **C5** The rules page lets an agent merge its own pull request only when the required checks passed on that commit, the review its tier needs is clean, a revert undoes it, neither merge nor tag publishes or deploys, and nobody reserved the merge. With no required checks it asks. — read by the independent reviewer. No agent has been watched following it yet
- [x] **C6** The rules page says one yes covers a job to its end. It names no agent, and no instruction about this exists only in one agent's own file. — independent review; search for agent names in `core/`
- [x] **C7** Upgrading from 1.3.0 and rolling back leave the guards wired once each, and the owner's own hooks untouched. — 1.3.0, 1.4.0, 1.3.0, 1.4.0 in a throwaway home with all seven agents; the install check passes

## Out of scope
- New guards for agents that have none. Their own permissions and GitHub's branch protection are the gate there.
- Product repos' own rules. A repo that reserves merging for its owner still does.
- Running unattended from a queue.
- Commands built to evade the guard, symlinked targets, and provider commands it does not name. It catches slips; credentials and branch protection are the boundary.

## Decisions
| Decision | Default chosen | Why | Reversible? |
|---|---|---|---|
| Where the merge gate lives | GitHub branch protection plus the rules page | It holds for every agent. Both of the owner's repos require checks on `main`, with admins included | Yes |
| A repo with work pushed nowhere | Still stops | It is the only copy. Scratch under `.agent-work` is exempt | Yes |
| `--force-with-lease` to a branch the guard cannot read | Allowed | A lease refuses when the remote moved, and branch protection covers `main` | Yes |
| `rm -r` without `-f` | Same list as `rm -rf` | It deletes just as much | Yes |
| Read the permission mode | No | Only Claude Code sends it, and one short list needs no modes | Yes |
| Production deploys and publishing | Still stop | They cannot be taken back, and caused none of the 152 prompts | Yes |
| `.agent-protected-paths` | Still asks | A repo opts in and chooses the paths | Yes |
| Approval trial | Count from 1.4.0 | The approval rules changed again | Yes |
