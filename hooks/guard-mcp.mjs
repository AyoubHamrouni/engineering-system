#!/usr/bin/env node
// Claude Code PreToolUse hook: turns ask-first MCP calls (merge, deploy, buy, message, secrets) into a prompt.
// It runs only for tools MCP_MATCHER selects, so a call it cannot read asks instead of passing.
import { classifyMcp } from './guard-core.mjs';

let data = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => (data += c));
process.stdin.on('end', () => {
  let r;
  try {
    const input = JSON.parse(data);
    r = classifyMcp(input.tool_name, input.tool_input);
  } catch (e) {
    r = { decision: 'ask', reason: `unreadable MCP call (${e?.message})` };
  }
  if (r.decision === 'ask') {
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: `${r.reason} (ask-first per engineering rules)` } }));
  }
});
