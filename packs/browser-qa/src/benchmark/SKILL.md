---
name: benchmark
description: Measure real page-load and interaction performance in the browser — navigation timing, resource sizes, Core Web Vitals proxies — and compare before/after a change. Use for "benchmark", "page speed", "performance regression", or "how fast is this page".
---
# Benchmark

Prevents:
- performance claims without numbers;
- measuring once and calling it a trend;
- optimizing the wrong metric (bundle size when the bottleneck is a slow API).

## When

Before/after a performance-sensitive change, or on request to measure a page. Requires the `browse` skill's `browser` CLI and a reachable URL.

## Method

1. **Define the metric before measuring.** Pick what matters: `load` (navigation to `loadEventFired`), `domContentLoaded`, `firstContentfulPaint`-ish (via Performance API), key-request latency, or total resource bytes. State the target (e.g. "LCP-ish < 2.5s") before changing anything.
2. **Warmup + measure.** `browser open <url>` once to warm caches, then for N runs (default 3, report median): `browser js` the Performance API:
   ```js
   JSON.stringify({
     nav: performance.getEntriesByType('navigation')[0],
     paints: performance.getEntriesByType('paint'),
     resources: performance.getEntriesByType('resource').map(r => ({name: r.name.split('/').pop(), dur: r.duration, size: r.transferSize})),
     mem: performance.memory ? performance.memory.usedJSHeapSize : null
   })
   ```
   Extract `duration`, `domContentLoadedEventEnd`, `loadEventEnd`, paint timings, and total `transferSize`.
3. **Compare honestly.** Same URL, same viewport (`browser viewport` to fix it), same run count, median not mean. If comparing before/after a change, measure baseline *before* editing — or use two URLs/environments explicitly labeled.
4. **Report** a table: metric, before, after, delta %, target met? Plus the top 3 resource timings by duration — that's where the time goes.

## Rules

- **Numbers or nothing.** Every claim carries the measured value, run count, and the exact `js`/command used to get it.
- **Cold vs warm is a real distinction.** Say which you measured; don't mix them in one median.
- **Local vs deployed.** A localhost number does not predict production — label the environment in the report.
- **One variable at a time.** If you changed code AND the viewport AND the URL between runs, the comparison is meaningless — redo it.
- Headless Chrome numbers are directional, not gospel: no GPU rasterization differences, no real network variance. Note that caveat once, don't hedge every line.
