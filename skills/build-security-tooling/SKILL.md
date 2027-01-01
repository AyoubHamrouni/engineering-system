---
name: build-security-tooling
description: "Build security products: AI pentesters, scanners, cloud and AI posture management (CSPM, AI-SPM), detection rules. Use for scope enforcement, lab targets, detection quality and findings data. Not for securing an ordinary change (`secure-change`)."
---
# Build security tooling

Prevents:
- tooling that can act outside its authorized scope;
- developing or testing against real third-party systems;
- detections shipped with no measured precision and recall;
- findings and harvested credentials leaking through logs, reports or model context;
- cloud connectors with more permission than they need.

## When
- Building or changing an offensive or defensive security product.

## Process
1. **Scope is enforced in code.** Every active action (request, scan, exploit, cloud call) passes through one scope-check chokepoint.
   - It checks the target allowlist, the engagement window, the technique allowlist and rate limits, and fails closed.
   - Tests cover out-of-scope targets and DNS or redirect tricks that leave the scope.
   - Add a kill switch and an append-only audit log: who acted, on what target, with which technique, when.
2. **Technique tiers:** passive, active, destructive. Destructive needs an explicit opt-in per engagement. The model never widens scope or raises a tier by itself.
3. **Lab only.** Develop and test against local, deliberately vulnerable targets in containers and against recorded or mocked cloud APIs, never against real external hosts or accounts. Keep the lab setup in the repo and name its targets in the repo's AGENTS.md.
4. **Detection quality:**
   - build a labeled corpus of true positives, true negatives and near misses;
   - report precision and recall, with example false positives;
   - gate regressions in CI;
   - ship every rule with at least one positive and one negative test.
5. **Findings evidence:** every finding is reproducible, with the captured request and response or the API evidence from the lab.
6. **Sensitive data:** encrypt findings and harvested secrets at rest, redact them in logs and reports, isolate tenants, set a retention limit, and send none of it to a model unless redacted.
7. **Cloud and posture connectors:** read-only, least-privilege roles documented in the repo; handle pagination, throttling and partial failure; make scans idempotent; produce inventory diffs, not full re-dumps.
8. **AI components:** content from the target is hostile by default, so prompt injection is the baseline threat (`build-ai-feature`).

## Done when
- A test shows an out-of-scope action is refused and logged.
- Detection metrics are reported with a corpus, not an anecdote.
- No real external system was touched, and no secret appears in logs or model input.

## Next
`verify-work`, then `review-change` (independent review for security work).
