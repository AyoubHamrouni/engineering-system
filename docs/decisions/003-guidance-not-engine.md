# 003: This system guides and checks work; it does not run it
Status: accepted (owner, 2027-01-01, by merging the pull request that carries this line). Proposed 2026-12-31.

**Context:** `PLAYBOOK.md` used to say this system would grow into a software factory. A product repo built such an engine and deleted it, and a separate project now owns isolated execution. Some controls here also report success without checking anything.
**Decision:** This repo holds rules, skills, local hooks, templates and evals. It gets no scheduler, queue, state store or workflow engine. Work state lives in git and the pull request. A rule that must always hold is enforced by CI, branch protection or missing credentials; local hooks are early warnings.
**Alternatives rejected:** a workflow hybrid with a profile file and work-state tool (repeats files projects already have, then drifts); a full platform here (competes with the execution project, and nothing shows a gain yet).
**Consequences:** `PLAYBOOK.md` sections 1 and 9 now say this. The execution project reads the same project files and opens the same pull requests, so either side can change alone. Revisit once that project has run real tasks reliably.
