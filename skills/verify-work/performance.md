# Measuring performance

Use this when a claim rests on a measured number: speed, size, memory, cost or throughput.

Prevents:
- optimizing without a baseline;
- benchmarking the cache instead of the work;
- noisy single runs;
- several changes at once.

## Process
1. **Workload.** Use a realistic one: cold start, varied inputs, production-like data size. A warm cache, a debug build or one repeated input measures something else.
2. **Baseline.** Run the current code several times with one command in one environment. Report the median and the spread, not one run.
3. **Target.** Write a numeric target before changing code. Include it in the report.
4. **Find the bottleneck.** Profile; do not guess. For database work, read the query plan (`EXPLAIN ANALYZE`) before and after any index.
5. **One change per measurement.** Re-measure with the baseline's exact command.
6. **Explain the number.** Say why it moved, and rule out artifacts: cache state, different input, background load, a changed build mode.
7. **Keep or revert.** Keep a change only when the gain exceeds the run-to-run noise and the target is closer. Revert the rest, and log every attempt (kept and reverted) in the spec or the report so a dead idea is not rerun.
8. **Guard.** Leave a test, budget or CI check that fails when the number regresses, where the repo has a place for one.

## Report
- The target, the baseline (median and spread), the result (median and spread), and the command.
- What you changed, and why the number moved.
- Anything not measured, such as production traffic.

## Rules
- Never change a test, threshold or workload to make a number look better.
- A "win" inside the noise is not a win.
- Frontend work: use the browser's performance tools (page load, layout shift, long tasks) and the same rules above.
