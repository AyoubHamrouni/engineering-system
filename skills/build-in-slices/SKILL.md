---
name: build-in-slices
description: Write code and tests in thin verified slices. Use for Standard or Deep implementation, new logic and parsers of untrusted input. Not for diagnosing a bug (`debug-root-cause`). 
---
# Build in slices

Prevents:
- writing a lot of code before running anything;
- tests written after the code, or tests tied to internals;
- a test that never failed;
- scope creep while building.

## When
- Implementing a plan from `write-spec`, or any change with new logic.
- Fixing a bug.

## Not when
- Light edits where no logic changes. Run the narrowest check and report.

## Process
1. Discover how the repo runs one focused test and the full suite (scripts, Makefile, CI files). Use its own commands, not a default.
   Framework or library code: read the installed version from the dependency file, then the official documentation page for that feature at that version, and follow it. Cite the page in the commit or report. Skip it where the version cannot change the answer.
2. Take the smallest slice that works end to end: one vertical path, not one layer.
3. Write the test first. Run it and confirm it fails for the right reason, not for a typo or a missing import.
4. Write the minimum code that passes.
5. Run the narrowest check, then tidy with the test green.
6. Commit at the green point (`ship-release` for the message format), then take the next slice.
7. For a bug fix, the first slice is a reproduction test that fails on the current code (`debug-root-cause`).

## Rules
- Tests assert observable behavior at the nearest real seam. Prefer the real thing, then a fake, then a stub. Mock only at process boundaries (network, clock, filesystem outside the repo).
- Logic with branches, parsing, money, security or data writes gets a test. Trivial edits need none.
- Keep the build green between slices. Do not merge an incomplete feature; use a flag only if the repo already has one.
- Mixed concerns stay in separate slices: a new component, a refactor and a build-config change are three.
- A test that passes on its first run proves nothing. Break the code once to see it fail.
- Heavy software needs tests that models skip by default:
  - property-based or fuzz tests for any parser of untrusted input (scanner output, HTTP responses, cloud API payloads, model output);
  - contract tests at service boundaries;
  - integration tests through `docker compose` for multi-service flows.

## Done when
- Every new logic path has a test that failed first.
- The full suite passes with the repo's own command.
- Each slice's named check from the plan ran.

## Next
`verify-work`.
