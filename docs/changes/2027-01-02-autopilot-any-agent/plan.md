---
spec: 2027-01-02-autopilot-any-agent
status: implemented
---
# Plan: release 1.4.0

1. Narrow the command guard — check: `hooks/tests/guard.test.mjs` — blocked by: none — closes: C1, C2, C3
2. Narrow the MCP guard and regenerate the adapters — check: `hooks/tests/guard-mcp.test.mjs`, `build-adapters --check` — blocked by: 1 — closes: C1, C2
3. Replay real commands — check: count of the 152 that still stop — blocked by: 2 — closes: C4
4. Rules page and the skills that repeat it — check: lint, search for agent-only wording, independent review — blocked by: none — closes: C5, C6
5. Release 1.4.0 — check: upgrade and rollback in a throwaway home — blocked by: 2, 4 — closes: C7
