import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { classifyMcp, MCP_MATCHER } from '../guard-core.mjs';

const HOOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'guard-mcp.mjs');
// The server part differs per install: a plain name, a hosted prefix, a plugin, a bare id.
const SERVERS = ['github', 'claude_ai_github', 'plugin_github_github', '623381c3-834a-4863-aba2-76dbaf6e6588'];
const decide = (tool, server = SERVERS[3]) => classifyMcp(`mcp__${server}__${tool}`).decision;

test('deploy, spend, message and secret tools ask under any server name', () => {
  for (const s of SERVERS)
    for (const t of ['create_deployment', 'request_promote', 'request_rollback', 'buy_domain', 'buy_credits', 'send_message', 'slack_send_message', 'reply', 'forward', 'create_project_env', 'edit_project_env', 'delete_repository'])
      assert.equal(decide(t, s), 'ask', `${s} ${t}`);
});
test('reads, drafts and near names pass', () => {
  for (const t of ['list_pull_requests', 'pull_request_read', 'list_deployments', 'get_deployment', 'create_pull_request', 'create_branch', 'create_draft', 'send_message_draft', 'merge_pull_request_status', 'filter_project_envs'])
    assert.equal(decide(t), 'allow', t);
});
test('a message to another local Claude session is not an outside message', () =>
  assert.equal(decide('send_message', 'ccd_session_mgmt'), 'allow'));
test('merges and branch writes pass: branch protection on the remote is their gate', () => {
  for (const t of ['merge_pull_request', 'enable_pull_request_auto_merge', 'set_auto_merge', 'push_files', 'create_or_update_file', 'delete_file']) {
    assert.equal(decide(t), 'allow', t);
    assert.ok(!new RegExp(MCP_MATCHER).test(`mcp__github__${t}`), `${t} does not start the hook`);
  }
});
test('the installed matcher selects exactly the tools the guard knows', () => {
  const re = new RegExp(MCP_MATCHER); // Claude Code reads it as an unanchored JavaScript regular expression
  for (const s of SERVERS) assert.ok(re.test(`mcp__${s}__create_deployment`), s);
  for (const n of ['mcp__github__list_pull_requests', 'mcp__github__send_message_draft', 'Bash', 'merge_pull_request']) assert.ok(!re.test(n), n);
  const settings = JSON.parse(fs.readFileSync(path.join(path.dirname(HOOK), '../adapters/claude-code/settings.hooks.json'), 'utf8'));
  assert.ok(settings.hooks.PreToolUse.some((g) => g.matcher === MCP_MATCHER && g.hooks[0].command.endsWith('/hooks/guard-mcp.mjs')), 'wired in the adapter');
});
test('hook: asks, stays silent on a pass, and asks when the call cannot be read', () => {
  const run = (raw) => { const r = spawnSync(process.execPath, [HOOK], { input: raw, encoding: 'utf8' }); assert.equal(r.status, 0); return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : null; };
  assert.equal(run(JSON.stringify({ tool_name: 'mcp__vercel__create_deployment', tool_input: {} })), 'ask');
  assert.equal(run(JSON.stringify({ tool_name: 'mcp__github__merge_pull_request', tool_input: { pullNumber: 3 } })), null);
  assert.equal(run('{not json'), 'ask');
});
