# Verified capabilities

Hand-written (not generated). Versions: claude 2.1.327, codex 0.167.0, opencode 2.3.0, pi 1.1.0. "Run" means exercised against the installed CLI in a temporary HOME or project; "Unverified" is stated plainly.

| Agent | Capability | Supported? | How | Source |
|---|---|---|---|---|
| Claude Code | Project skills and agents load from `.claude/skills`, `.claude/agents` | Yes (run) | `claude -p --output-format stream-json --verbose` init event listed all 11 skills and `reviewer`, `investigator` | Run in temp project with `CLAUDE_CONFIG_DIR` set to a temp dir |
| Claude Code | Reads `.agents/skills` | No (run) | A probe skill in project `.agents/skills` was absent from the init event | Same run |
| Claude Code | PreToolUse hook, `permissionDecision: "ask"` | Yes (run) | Hook prints `hookSpecificOutput.permissionDecision` = `ask` and a reason. Under bypassPermissions an `ask` becomes a tool denial | Observed live in eval trials (counted via result.permission_denials); docs https://docs.claude.com/en/docs/claude-code/hooks |
| Claude Code | Stop hook with `{"decision":"block","reason"}`, `stop_hook_active`, `transcript_path` | Yes | `completion-check.mjs` | Same docs. Transcript entry shape checked against a real transcript in `~/.claude/projects/` (`message.content[].tool_use`; `api-request-blob` duplicates are skipped) |
| Claude Code | `@/abs/path` import in CLAUDE.md | Yes | `CLAUDE.md.template` | Claude Code memory docs, https://docs.claude.com/en/docs/claude-code/memory. Not exercised live |
| Codex | Custom agents as TOML in `~/.codex/agents/*.toml` with `name`, `description`, `developer_instructions`, `sandbox_mode` | Yes (run) | `codex debug prompt-input` with `CODEX_HOME` set to a temp dir listed `reviewer` and `investigator` | Run; field names also in codex binary error strings ("must define `developer_instructions`", "must define a non-empty `name`") |
| Codex | Hooks in `~/.codex/hooks.json`, events `PreToolUse`, `Stop` | **Contradictory; re-verify** | Spec-02 run read `PreToolUse` and `Stop` from the binary's schemas; the spec-05 run saw a bare `hooks.json` not fire in `codex exec`. Codex 0.170 `codex features list` shows `hooks  stable  true` and the binary contains `"const": "Stop"`, so the likelier cause is hook trust (new hooks need approval in `/hooks`), not plugin-only loading | `codex features list`, `strings` on `/usr/lib/openai-codex/bin/codex` (0.170.0), 2026-11-19 |
| Codex | PreToolUse can block: `hookSpecificOutput.permissionDecision` of `allow`, `deny` or `ask` | Yes (schema) | `guard-command-codex.mjs` emits `deny`: a hook cannot prompt, so the agent is told to report | JSON schemas embedded in the codex binary (`PreToolUsePermissionDecisionWire`) |
| Codex | Stop hook can block; input has `stop_hook_active`, `transcript_path` | **Contradictory; re-verify** | A `Stop` event constant is present in the 0.170 binary; an earlier row said only `SessionEnd` exists. Not exercised live | `strings` on the codex binary, 2026-11-19 |
| Claude Code | `UserPromptSubmit` hook stdout is added to the model's context | Yes (run) | A hook that printed a marker word was quoted back by the model; the transcript showed `UserPromptSubmit hook success: <marker>`. `skill-hint.mjs` uses it | `claude -p` probe in a temp project (claude 2.1.327), 2026-11-20; docs https://docs.claude.com/en/docs/claude-code/hooks |
| Codex | `UserPromptSubmit` hook | **Not verified; not installed** | The 0.170 binary contains `hooks/src/events/user_prompt_submit.rs` and `UserPromptSubmit`, but Codex hook loading and trust are unverified (rows above), and the context effect was not probed | `strings` on the codex binary, 2026-11-20 |
| Codex | Skills in `$HOME/.agents/skills`, `agents/openai.yaml` with `policy.allow_implicit_invocation` | Yes (string present) | Generated for skills with `disable-model-invocation` | `allow_implicit_invocation` and `.agents/skills` appear in the codex binary. Not exercised live |
| Codex | `~/.codex/AGENTS.md` global instructions | Yes | Symlink to the charter | Existing file in `~/.codex/` and `codex doctor`; not exercised live |
| OpenCode | Plugin format (V2): default export `{id, setup(ctx)}`, auto-loaded from `~/.config/opencode/plugins/*.ts` | Yes (run) | The V1 shape (named export / `server`) was rejected: "Plugin must export a default definition with an id and an effect or setup function". The V2 plugin loaded and `setup` ran (marker file written) | Run with temp HOME and XDG dirs; https://opencode.ai/docs/build/plugins and `/build/plugins/server` |
| OpenCode | Block before a tool: `ctx.tool.hook("execute.before")` and `ctx.permission.hook("evaluate")` (set `effect = "deny"` and `message`) | Yes (binary) | `execute.before` hook runs in `Tool.execute` pipeline `a(v,R,C).pipe(d(_ => f(...)))`; throwing aborts tool execution. In `permission.hook("evaluate")`, setting `event.effect = "deny"` explicitly denies the permission check | `~/.opencode/bin/opencode` binary disassembled Effect-TS pipelines |
| OpenCode | Subagent markdown in `~/.config/opencode/agents/*.md` (`description`, `mode: subagent`, `permission: edit: deny`) | Yes (run) | `opencode debug agents --standalone` showed `reviewer` as `subagent` with `edit` denied | Run with temp HOME |
| OpenCode | Skill locations `~/.claude/skills`, `~/.agents/skills`, `~/.config/opencode/skills`; `disable-model-invocation` honored | Yes (binary) | `ConfigCompatibilityPlugin.refresh` scans `[...F.claude, ...F.agents].map(z => join(z, "skills"))` and populates a Map | `~/.opencode/bin/opencode` binary inspection |
| OpenCode | Same skill name in `~/.claude/skills` and `~/.agents/skills` listed twice | No (binary) | `ConfigCompatibilityPlugin.refresh` uses `R = new Map; R.set(V.skill.id, V.skill)`, deduplicating skills by id | `~/.opencode/bin/opencode` binary inspection |
| Pi | Extension default factory, `pi.on("tool_call")` returns `{block, reason}`; `ctx.hasUI`, `ctx.ui.confirm`; tool names `bash`, `write`, `edit`; `event.input.command` / `.path` | Yes | `engineering-guard.ts` | Pi docs `docs/extensions.md` and `examples/extensions/{protected-paths,permission-gate}.ts` in the installed `@earendil-works/pi-coding-agent` |
| Pi | Extension in `~/.pi/agent/extensions/*.ts` loads | Yes (run) | Extension factory ran (marker file) under `PI_CODING_AGENT_DIR` temp dir | Run: `pi -p "hi" --offline` (stopped at "No API key", after load) |
| Pi | `agent_before_settle` can continue once: return `{entries:[custom_message], continue:true}` | Yes | Completion check in the extension, with a once-per-run guard | `docs/extensions.md` ("can append entries and request one continuation"); entry shape from `pi-durable-subagents/dist/agent/child.js`. Not exercised live |
| Pi | Subagents via `pi-durable-subagents` user agents in `~/.pi/agent/agents/*.md` (`name`, `description`, `tools`) | Yes (run) | `discoverAgents()` returned both agents as `user` source with tools `read, grep, find, ls, bash` | Run against the installed package. `WebFetch`/`WebSearch` have no Pi built-in equivalent and are dropped from `investigator` |
| Pi | Skills in `~/.agents/skills`, `~/.pi/agent/skills`; `AGENTS.md` in `~/.pi/agent` | Yes (docs) | Charter symlinked to `~/.pi/agent/AGENTS.md`; skills via `~/.agents/skills` | Pi docs (`docs/`), not exercised live |
| Antigravity | Global rules `~/.gemini/AGENTS.md` (always on, no frontmatter); skills `~/.gemini/config/skills/<name>/SKILL.md` (one level deep; `name`, `description`) | **Rules and skills** | Installed by `install.mjs --agent antigravity`. No hooks installed, although Antigravity documents `hooks.json` (`PreToolUse` and others); a guard there is future work. Not verified in a live session: the owner's login was not tested | official docs: antigravity.google/docs/rules, /skills, /hooks (read 2026-11-21) |

## Skill placement
- Claude Code: `~/.claude/skills`. It does not read `~/.agents/skills`.
- Codex and Pi: `~/.agents/skills` (shared, so one link per skill).
- OpenCode: reads both `~/.claude/skills` and `~/.agents/skills`, deduplicating by id. If it is the only agent installed, `~/.config/opencode/skills`.
- Duplicate resolution: OpenCode's Map-based discovery eliminates duplicate entries across `.claude/skills` and `.agents/skills`.

## Not smoke-tested
Live hook firing inside real model sessions for Codex and Pi; OpenCode and Pi model execution (blocked by API credits and expired OAuth token respectively); Codex transcript parsing.

## Support tiers (decided by the author, applied in Spec 11)
| Agent | Tier | Installed by default? |
|---|---|---|
| Claude Code | Full: rules, skills, agents, guard hook, completion hook (including the spec-criteria check) | Yes |
| Codex | Rules, skills, agents and the guard hook. Hook loading is unverified until `/hooks` lists the hook as trusted. The Stop-based completion and spec-criteria checks are not installed: the Codex Stop event is rated "contradictory; re-verify" above, so it counts as unsupported | Yes |
| OpenCode | Rules and skills only. Generated plugin and agent files stay in `adapters/opencode/` as experimental and are not installed | No (`--agent opencode`) |
| Pi | Rules and skills only. Generated extension and agent files stay in `adapters/pi/` as experimental and are not installed | No (`--agent pi`) |

The spec-criteria Stop check (an unchecked `- [ ]` line under `Acceptance criteria` in a spec this session wrote) is implemented in `hooks/completion-check.mjs` for Claude Code only. Codex and Pi: unsupported until a blocking stop event is confirmed.
