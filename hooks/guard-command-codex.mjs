#!/usr/bin/env node
// Codex PreToolUse hook. Codex cannot prompt the user from a hook, so "ask" becomes a block.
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
      process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `Blocked: ${r.reason} is an ask-first action under the engineering rules. Do not retry it. Continue with other work and request owner approval in your report.` } }));
    }
  } catch (e) {
    process.stderr.write(`guard-command-codex: ignored internal error: ${e?.message}\n`);
  }
});
