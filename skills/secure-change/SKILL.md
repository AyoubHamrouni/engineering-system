---
name: secure-change
description: "Build and check security-sensitive changes: auth, authorization, input handling, secrets, crypto, file or network access, payments, personal data, new dependencies. Use even if nobody mentioned security. Not for LLM features (`build-ai-feature`) or security products (`build-security-tooling`)."
---
# Secure a change

Prevents:
- trusting input;
- authorization checked only in the UI;
- user-controlled file paths;
- secrets in code or logs;
- LLM features that obey injected text.

## When
- A change touches any area in the description.

## Process
1. **Sketch the threat in 5 lines or fewer, before coding:** assets, entry points for untrusted data or actors, trust boundaries crossed (user to server, service to service, tenant to tenant, model output to action), the worst realistic outcome, and the controls you rely on with where each is enforced.
2. **Apply the rules below.** Load the matching section of `checklist.md` in this folder for detail by area.
3. **Write negative tests:** another user's object is denied, path traversal and injection payloads fail, malformed or oversized input is rejected.
4. **Run the static checks the repo has** (secret scanner, SAST, dependency audit) and read the results. Static checks beat reading code.
5. **Independent review** comes once, after `verify-work`: `review-change`.
6. **Deep security work keeps a living threat model** in `docs/threat-model.md`: assets, actors, trust boundaries, top threats, and the mitigations with their tests. Update it when the design changes.

## Rules
- **Authorization** is checked on the server, on every request, against the specific object, not just "is logged in". List queries filter by owner or tenant.
- **Untrusted input** is validated at the boundary (type, size, range, format) and rejected by default. Encode for the output context: parameterized SQL, argument arrays for shell commands, escaping for HTML. Never build these by concatenating strings.
- **User-supplied file paths** are never used directly. Serve by ID, or resolve and confirm the path stays inside the intended directory.
- **Secrets** come from the environment or a secret store and never appear in code, logs, errors, URLs, fixtures or commits.
- Use vetted libraries for crypto, authentication, sessions and password hashing.
- Fail closed: an error in authentication or validation denies access.
- Least privilege for tokens, service accounts, database users, file permissions and CI.
- Server-side requests to user-supplied URLs need an allowlist (SSRF).
- **New dependencies:** check maintenance, advisories (`npm audit`, `pip-audit`, `cargo audit`, `govulncheck`), install scripts and names that imitate popular packages. Prefer the standard library or an existing dependency.
- LLM-specific threats: `build-ai-feature`. Security-product specifics: `build-security-tooling`.

## Done when
- Each control has at least one negative test, and scanner output was read.
- The independent review is done.

## Next
`verify-work`, then `review-change`.
