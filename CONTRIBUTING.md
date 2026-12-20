# Contributing

Thank you for contributing to Engineering System.

## Before you propose a change
1. Read `SCOPE.md` (the admission bar: a skill, rule or hook exists because a play in `PLAYBOOK.md` needs it, or because an observed failure has a measured gain).
2. Read `skills/improve-the-system/authoring.md` for line budgets, description limits, topic owners, and style rules.
3. Keep changes Node built-ins only (no `package.json`, no new runtime dependencies).

## Development workflow
- Make atomic commits (one logical change per commit).
- Regenerate per-agent adapters after editing `core/AGENTS.md`, `agents/`, or skill frontmatter:
  ```sh
  node scripts/build-adapters.mjs
  ```
- Run the full local CI suite before opening a PR:
  ```sh
  node scripts/ci-local.mjs
  ```
  It runs `lint.mjs`, `build-adapters.mjs --check`, `check-playbook.mjs`, and `node --test`.
- Do not weaken tests, lint rules, or budgets to make checks pass.
- Do not commit real home paths, emails, secrets, or raw eval traces (`evals/results/raw/` is ignored).

## Pull requests
Use `.github/PULL_REQUEST_TEMPLATE.md`. Include what changed, why, verification evidence, risks, and rollback notes.
