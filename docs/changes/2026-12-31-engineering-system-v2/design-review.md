# Design review, 2026-12-31

**What this document proposes:** fix the controls that report success without checking, let projects run tagged releases, then tie approval to the decision instead of the Deep label, and judge that change on real work.

Four fresh-context reviewers of the same vendor read the first draft of the spec, plan and decision 003: comprehension, zoom-out, implementation readiness and codebase facts. All four reported. Findings that overlapped are merged below. Each was checked against the documents and the code before it was applied.

## Must fix (all applied)

| # | Problem | Change |
|---|---|---|
| 1 | "Changing auth" stayed ask-first, while a login-code fix was said to need no yes | Section 3 separates changing who has access from fixing code |
| 2 | Unclear what a yes to the spec starts | Approval is per phase |
| 3 | The MCP guard would miss connectors registered under an id | It matches the tool name under any server name |
| 4 | The stricter check rejected `./gradlew test`, `timeout 60 npm test`, `poetry run pytest` and others | Wrappers are stripped and more runners are known; `npm install jest` no longer counts |
| 5 | Phase 3 was never installed, so the pilot would have judged the old rules | New slice 18 tags and installs it first |
| 6 | The keep-or-revert rule had no baseline or definitions | Section 9 defines three counts, a baseline and a waiting period; slice 15 records it |
| 7 | An older installer cannot clean up after a newer release | The newest installer always does the switch |
| 8 | `review-design` would still force an approval stop | Added to "What this replaces" |

## Should fix (all applied)

| # | Problem | Change |
|---|---|---|
| 9 | Tiers were not redefined | One line per tier in section 3 |
| 10 | Reverting the approval model also undid decision 003 | The direction change is its own slice, 13 |
| 11 | "This is reversible" left no trace | Every Deep spec states whether it needs a yes, and why |
| 12 | Three new evaluation fixtures fed no decision, and the harness could not run two of them | Moved to phase 5; criterion C17 removed |
| 13 | The `needs-owner` label and part of `setup-repo` had no slice | Label dropped; the `setup-repo` text corrected |
| 14 | Second opinion might have missed uncommitted work | It is included, and untracked files are named |
| 15 | Result reading did not cover new lines, background runs or output formats | Covered in slice 7 and its tests |
| 16 | Several slices had checks that could pass with the work undone | Checks rewritten in slices 14, 16, 17 and 19 |
| 17 | `VERSION`, the update instructions, `QUICKSTART.md` and `GAPS.md` were missing | Added |
| 18 | The audit overstated what S11 to S13 show | Corrected |

## Nice to have
Applied: naming PR 3, the lint budget for descriptions, the force-push wording, and decision 003 blaming "hooks" for faults in other controls.

Result: approve phase 1. Phases 2 to 4 each wait for their own yes.

Not checked: figures from private projects, live hook behavior, and a second review round on the corrected text. No second-vendor design review was run.
