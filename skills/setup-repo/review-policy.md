# Review policy template

Create `REVIEW.md` at the repo root from this template. `review-change` and the `reviewer` agent apply it when it exists. Fill in the repo's facts; delete a line that does not apply.

```markdown
# Review policy

## Passes
1. **Bugs:** wrong results, crashes, missed edge cases, broken callers.
2. **Security:** injection, secrets, unchecked input, auth, new dependencies.
3. **Compliance with the spec and plan:** every acceptance criterion in `docs/changes/<id>/spec.md` is met, following `plan.md`, and nothing outside its scope changed.

## Severity
- **Must fix:** a bug, a security issue, data loss, a break at the expected load, a spec criterion not met, or a bug-fix diff that edits a pre-existing test assertion without the spec logging why.
- **Nit:** style, naming and small cleanups. Report at most 5; drop the rest.

## Do not report
- Generated paths: <list, same as `.agent-protected-paths`>.
- Anything CI already enforces: <formatter, linter, type check>.

## Review result
End with `Result: Ship.` or `Result: fix N, M first.`
```

Done when `REVIEW.md` exists, its generated paths match the repo, and the do-not-report list names the real CI checks.
