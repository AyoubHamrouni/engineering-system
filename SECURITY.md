# Security Policy

## Reporting a vulnerability
If you find a security issue — such as a bypass in `hooks/guard-command.mjs`, a false negative in `hooks/guard-edit.mjs`, a symlink/path traversal bug in `scripts/install.mjs` or `scripts/packs.mjs`, or prompt-injection exposure in `templates/ci/` — **do not open a public issue**.

Report it privately via GitHub Security Advisories on this repository ("Security" → "Report a vulnerability"). Include:
- the affected file and version/commit;
- a minimal reproduction (never include real credentials);
- the expected vs actual behavior.

## Scope notes
- Command and edit hooks are **defense in depth**, not a hard security boundary. The real boundary is capability (do not grant agents production credentials).
- Always dry-run `scripts/install.mjs` and `scripts/packs.mjs` before passing `--apply`.
- Use synthetic/fake strings built from parts in tests (never literal secret tokens).
