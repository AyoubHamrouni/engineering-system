# Observability

Use this when instrumenting new or changed code. Do it alongside the build, not afterwards.

Prevents:
- log noise;
- unstructured logs;
- metrics nobody can act on;
- alerts on causes instead of on what users experience;
- personal data in logs.

## Rules
- **Logs** are structured (key-value or JSON) and carry a correlation ID that follows the request across calls. Log at decisions and failures, not on every line.
- **Never log** secrets or personal data (see `secure-change`).
- **Metrics:** for each request path, record rate, errors and duration.
- **Traces:** propagate trace context across service hops where the stack supports it.
- **Alerts** fire on symptoms users feel (error rate, latency, failed jobs), not on causes (CPU, one pod). Every alert has a one-line runbook: what it means and the first check.
- **LLM calls:** trace the prompt version, model, tokens, latency, cost and tool calls, with secrets and personal data redacted.

## Verify
- Trigger the path and confirm the log line, metric or trace actually appears.
- Trigger a failure and confirm the error is logged once, with its correlation ID.
- Read a sample of log output for secrets and personal data.

## Done when
- Each new request path, job and external call has its signals, and you have seen them appear.
