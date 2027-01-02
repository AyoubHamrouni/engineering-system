#!/usr/bin/env node
// Claude Code PreToolUse hook: turns the shell actions in guard-core's list into a confirmation prompt.
import { classify, commandOf, SHELL_TOOLS } from './guard-core.mjs';

let data = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => (data += c));
process.stdin.on('end', () => {
  try {
    const input = JSON.parse(data);
    if (!SHELL_TOOLS.has(input.tool_name)) return;
    const cmd = commandOf(input);
    if (!cmd) return;
    const r = classify(cmd, { cwd: input.cwd, env: process.env });
    if (r.decision === 'ask') {
      process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: `${r.reason} (ask-first per engineering rules)` } }));
    }
  } catch (e) {
    process.stderr.write(`guard-command: ignored internal error: ${e?.message}\n`);
  }
});
