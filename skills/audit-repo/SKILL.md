---
name: audit-repo
description: Audit a whole repo or folder for bugs, risks, load problems, untested risky code, bloat and deferred shortcuts. Use only when the owner says to audit the repo or find bloat. Changes no code. Not for reviewing one change (`review-change`).
disable-model-invocation: true
---
# Audit a repo

Prevents:
- no whole-repo view;
- bloat and dead code accumulating;
- deferred shortcuts quietly becoming permanent.

## When
- The owner asks to audit, find bloat or list what can be deleted.

## Process
1. **Map first.** Audit what the owner names, otherwise the whole repo. Read the README, deploy and build config, dependency list, entry points (main, routes, handlers, jobs, CLI) and tests. Find the expected load and say which you assumed. Trace the main flows from input to storage to output. In a big repo go deep where a mistake costs most (user input, money, auth, data writes, background jobs, shared state) and say what you did not read.
2. **Look for** bugs, risks, scale problems, missing tests, speed and lean problems in the order and with the checks listed in `review-change`. Lean findings: delete, reuse (two helpers doing one job), standard library, yagni, merge, split by job.
3. **Check before you report.** Every finding has a concrete case. Before calling code unused, grep the whole tree, including tests, fixtures, config and string or dynamic references. A `shortcut:` comment that names its limit is a decision unless the load already crosses it.
4. **Shortcut ledger.** List every deferral:
   `git grep --no-index --exclude-standard -nE '(#|//|/[*]) ?shortcut:'` (add your stack's comment prefixes).
   One row per hit: `<file>:<line>, <what was simplified>. ceiling: <limit>. upgrade: <trigger>.` Tag any comment that names no upgrade trigger `no-trigger`. Skip hits that are not a deferral. End the ledger with `<N> shortcuts, <M> with no trigger.`
5. **Preserve behavior.** Any simplification you propose must keep outputs, side effects and error handling the same; say how that would be checked.

## Output
- `What this repo does:` in two or three sentences, and the load you assumed.
- Findings in the `review-change` format (refer to it, same groups and numbering), at most 20; say how many smaller ones you left out.
- The shortcut ledger.
- `Result:` healthy, or what to fix first.
- `Lean: -<N> lines, -<M> dependencies possible.`
- `Not checked:` the parts you did not read or could not run.

## Rules
- The audit changes no code. Fixes happen when the owner picks ("fix 2 and 5").

## Done when
- The report has every part of the output above.

## Next
The owner picks findings; fix them with `build-in-slices`, then `verify-work`.
