---
name: setup-repo
description: "Equip a repo for agents: build, run and verify facts, a verify skill, review policy, protected paths, CI and operate commands. Use when starting long-term work in a repo without this, or to refresh it. Not for one CI fix in a PR (`ship-release`)."
disable-model-invocation: true
---
# Set up a repo

Prevents:
- agents that do not know how to build, run, drive and verify this particular app;
- a repo with no review policy, protected paths, CI or operate commands for agents to rely on.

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
9. **Prove each command runs.** Run the whole path once from a fresh clone outside the repo folder (a worktree inside it borrows the main checkout's dependencies, build output and ignored files): start, health check, drive one feature, capture evidence, clean up, confirm the evidence remains. Fix the skill until it passes.

10. **Review policy:** create `REVIEW.md` from `review-policy.md` in this folder.
11. **Project hooks:** create `.agent-protected-paths` and, if wanted, a formatter hook, per `project-hooks.md`.
12. **CI:** the repo's own deterministic CI, plus the read-only agent jobs, per `ci.md`. List the owner actions; do not perform them.
13. **Policy skills:** one project skill per written team policy, per `policy-skills.md`.
14. **Operate commands:** record how to deploy, promote, roll back, list deploys and read runtime errors and logs in the repo's AGENTS.md, per `providers/vercel.md` (the provider in use; another provider gets its own file in the same shape when first used). `deploy-release` and `triage-incident` read these.

## Refresh mode
Compare each feature file with the current code and drive the feature. Classify each failure: doc drift (fix the doc), harness gap (fix the helper), product regression (report it; never edit the doc to match broken behavior).

## Done when
- A fresh agent can build, run, drive and verify the app within minutes without asking anyone, and the proof run passed.
- The kit files exist, and every owner action (secrets, branch protection, CODEOWNERS) is listed as an owner action, not done.

## Next
`verify-work` uses the new verify skill.
