# Project hooks

## Protected paths
Create `.agent-protected-paths` at the repo root: gitignore-style globs, one per line, `#` for comments, `!` to re-allow. The `guard-edit` hook asks before an agent edits a match. Find the real paths by reading the repo, then list:
- generated code (`src/generated/`, `*.pb.go`, lockfiles);
- frozen or vendored packages;
- applied migrations (`migrations/`);
- infrastructure and deploy config (infra and terraform folders);
- CI config (`.github/workflows/`) when the owner wants changes reviewed first.

Without the file the hook only blocks secrets in new content. Done when each glob matches at least one real path in the repo (`git ls-files | grep` it).

## Formatter after edit (optional)
Run the repo's formatter on the changed file only, in `.claude/settings.json`:
```json
{ "hooks": { "PostToolUse": [ { "matcher": "Edit|Write|MultiEdit", "hooks": [ { "type": "command", "command": "jq -r '.tool_input.file_path' | xargs -r <repo formatter command>" } ] } ] } }
```
Replace `<repo formatter command>` with the command from the repo's AGENTS.md. Add it only when the repo has a formatter and CI checks formatting. Done when editing a file leaves it formatted and the hook touches no other file.
