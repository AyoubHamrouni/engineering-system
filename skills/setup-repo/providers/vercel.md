# Operate commands: Vercel

Record these in the repo's AGENTS.md under "Operate", with the project and team the repo uses. Sources read 2026-11-29: https://vercel.com/docs/cli and its pages for deploy, promote, rollback, list, inspect and logs (CLI v64 or later for `logs`). Re-check with `vercel <command> --help` before relying on a flag.

| Need | Command |
|---|---|
| Deploy a preview | `vercel deploy` |
| Deploy to production (ask-first) | `vercel deploy --prod` (add `--skip-domain` to stage it, then promote) |
| Promote a deployment (ask-first for production) | `vercel promote <deployment-id-or-url>` |
| Roll back (ask-first for production) | `vercel rollback <deployment-id-or-url>`; undo with `vercel promote` |
| List deploys | `vercel list --environment production --limit 10` |
| Inspect one | `vercel inspect <deployment-id-or-url>` (`--logs` for build logs) |
| Runtime errors | `vercel logs --environment production --query 'level:error' --since 1h` |

Notes:
- `vercel logs` has no follow mode; re-run with `--since` to poll.
- The agent holds no production credentials. CI or the owner runs the production commands with `VERCEL_TOKEN`; the agent prepares the exact command and the rollback target.
- With the Vercel MCP server connected (https://mcp.vercel.com), runtime errors and logs are also available as tools; the CLI commands above stay the portable record.

Another provider gets its own file in this folder with the same five commands: deploy, promote, roll back, list deploys, read errors and logs.
