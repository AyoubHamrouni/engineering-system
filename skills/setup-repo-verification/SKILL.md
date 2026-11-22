---
name: setup-repo-verification
description: Equip a repo so any agent can build, run, drive and verify it: the repo's AGENTS.md facts and a project-local verify skill with a feature map. Use when starting long-term work in a repo without this, or to refresh it after the app changed. Not for CI changes (`ship-release`).
disable-model-invocation: true
---
# Set up repo verification

Prevents:
- agents that do not know how to build, run, drive and verify this particular app.

## When
- Long-term work begins in a repo without verification setup.
- The app changed enough that the setup may have drifted (refresh).

## Process
1. **Discover from the repo, not from the owner.** Find by reading and running:
   - the build, test, lint and typecheck commands, and how CI runs them;
   - how to run the app from a clean state: dependencies, environment variables, seed data, services such as databases and queues;
   - the surfaces users touch (web UI, HTTP API, CLI, library, background jobs) and how an agent can drive each;
   - how to observe results (responses, database state, logs, files);
   - how to isolate a run (temp dirs, separate ports, a test database, cleanup).
   If the project does not build or run, fixing that comes first. Report what only the owner can supply, such as credentials.
2. **Write the repo's AGENTS.md:** facts only, 60 lines or fewer: commands, how to run the app, layout pointers, non-obvious conventions, gotchas. Do not repeat the rules page. Add a `CLAUDE.md` containing only `@AGENTS.md`.
3. **System map** in the repo's AGENTS.md, 20 lines or fewer: services, data stores, trust boundaries, and where specs and decision records live. Large repos get one short AGENTS.md per package.
4. **Write the verify skill** at `.agents/skills/verify-<app>/SKILL.md`, and symlink `.claude/skills/verify-<app>` to it. Sections: Start (clean state to ready, and how to stop), Health check (one quick read-only check), Drive (concrete commands or selectors per surface), Evidence (what to capture, saved in `.agent-work/<slug>/evidence/`), Clean up (stop only what you started, never delete evidence), Helpers (scripts with usage).
5. **Feature map:** one file per user-facing feature at `verify-<app>/features/<feature>.md` (what it does, how a user reaches it, exact steps, expected result, gotchas). Start with the 3 to 8 most important flows.
6. **Security products:** record the product purpose, the authorized-use statement and the local lab targets used for testing, so agents neither refuse legitimate work nor touch real systems (`build-security-tooling`).
7. **AI products:** record the eval command, the eval-set location and the model configuration file (`build-ai-feature`).
8. **Set the bar once, with numbers.** Measure where the repo is today (coverage, lint warnings, type errors, bundle or response size) and record each as a floor in the repo's AGENTS.md. A floor only moves toward better; lowering one is an owner decision. Where the repo's linter allows it, ban new suppressions in code.
9. **Prove each command runs.** Run the whole path once: start, health check, drive one feature, capture evidence, clean up, confirm the evidence remains. Fix the skill until it passes.

## Refresh mode
Compare each feature file with the current code and drive the feature. Classify each failure: doc drift (fix the doc), harness gap (fix the helper), product regression (report it; never edit the doc to match broken behavior).

## Done when
- A fresh agent can build, run, drive and verify the app within minutes without asking anyone, and the proof run passed.

## Next
`verify-work` uses the new verify skill.
