---
name: build-ai-feature
description: Build features that call LLMs or run agents: models, prompts, evals, structured output, tools, budgets. Use whenever code sends input to a model. Not for general security review (`secure-change`) or non-AI code. A security product that calls a model also needs `build-security-tooling`.
---
# Build an AI feature

Prevents:
- "verifying" LLM behavior with one manual run, ignoring non-determinism;
- changing a prompt or model with no regression eval;
- model IDs and SDK calls written from stale training memory;
- unvalidated model output driving actions, with unbounded cost, latency or agent loops;
- attacker-controlled content reaching a model that can call tools.

## When
- Code calls a model API, builds a prompt, parses model output, or defines tools or agent loops.
- A prompt or model changes.

## Process
1. **Current facts first.** Look up model IDs and the API shape in the installed SDK or the official docs. Pin model IDs in config, never inline.
2. **Prompts are code.** Keep them in files under version control, with their eval set beside them.
3. **Build the eval set before tuning:** 20 to 50 labeled cases, including edge cases and adversarial ones.
   - Deterministic checks first: schema, required fields, exact values.
   - Use an LLM judge only for fuzzy criteria, with a written rubric, and spot-check the judge against human labels.
   - Where outputs vary, run each case at least 3 times and report the pass rate and the spread.
   - Gate: no regression against the stored baseline. Every prompt or model change reruns the evals.
4. **Structured output:** validate against a schema, retry a bounded number of times on invalid output, then take a defined fallback.
5. **Set budgets in code and test them:** max tokens, timeouts, retries with backoff, a maximum number of steps for agent loops, measured cost per request, caching where inputs repeat.
6. **Tools and agents:**
   - least-privilege tools; a side-effecting tool needs a gate (allowlist, confirmation or dry run);
   - tool results and retrieved content are untrusted data;
   - a component that reads untrusted content gets no tool that can act or widen permissions;
   - encode model output before rendering or executing it;
   - delimiters and "ignore instructions" text are not a defense. When untrusted input can change a decision (label, severity, allow), add a code-side guard (detect instruction-like input and fail safe, or never let the model alone downgrade risk) and an injection case in the evals with an obedient stub.
7. **Tests:** unit tests stub the model at the client boundary with recorded responses. The live-model eval suite is a separate command, because it costs money.
8. **Tracing:** per the observability guidance in `deploy-release`.

## Done when
- The eval suite ran, with pass rate, spread and baseline comparison in the report.
- Budgets and the invalid-output fallback have tests.
- No model ID is inline, and no tool can act on untrusted content unguarded.

## Next
`verify-work`, then `review-change` (independent review is required when tools can act on untrusted content).
