---
id: 2026-12-31-engineering-system-v2
status: accepted
links:
  spec: docs/changes/2026-12-31-engineering-system-v2/spec.md
  audit: docs/analysis/2026-12-31-engineering-system-audit.md
---
# Intent: a more reliable system that needs less of the owner

Author: the owner (stated in session, 2026-12-31). Written up by Claude Opus 5.6 from the owner's brief.

## Problem
One person runs several projects with AI agents. The system that guides those agents grew quickly, and it is unclear which parts protect the work and which only add steps. The owner asked whether it should become a project-aware, workflow-centric platform, and wanted that idea challenged rather than assumed.

## Proposed outcome
In the owner's words: "Maximize engineering outcomes and reliability while minimizing unnecessary human attention, coordination overhead, and maintenance complexity."

That means:
- a target architecture chosen by comparing real alternatives;
- a migration that proceeds in small, dependency-aware steps and keeps what works;
- a way to tell whether v2 is better than v1.

## Constraints
- Approval is given per phase. The owner approved phase 1 on 2026-12-31.
- The global system stays free of any one project's rules. Real projects serve as test cases.
- Paid evaluations need the owner's approval.

## Affected
The owner; every repo that uses this system; every supported agent runtime.
