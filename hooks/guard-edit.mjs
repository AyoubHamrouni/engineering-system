#!/usr/bin/env node
// Claude Code PreToolUse hook for Edit, Write, MultiEdit and NotebookEdit:
// protected paths ask, secret-shaped content is denied. Fails open on internal errors.
import { classifyEdit } from './guard-edit-core.mjs';

let data = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => (data += c));
process.stdin.on('end', () => {
  try {
    const r = classifyEdit(JSON.parse(data));
    if (r.decision !== 'allow') {
      process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: r.decision, permissionDecisionReason: r.reason } }));
    }
  } catch (e) {
    process.stderr.write(`guard-edit: ignored internal error: ${e?.message}\n`);
  }
});
