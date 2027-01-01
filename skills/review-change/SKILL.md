---
name: review-change
description: Review a change against its spec as an independent reader, or review someone else's diff or PR. Use for Deep, security-sensitive or one-way-door work, large diffs, and any review request. Not for a whole-repo audit (`audit-repo`).
---
# Review a change

Prevents:
- rubber-stamp self-review;
- findings with no concrete failure case;
- reviewing only the diff and not the callers;
- style nitpicks drowning real bugs.

## Process
1. **Set up an independent reviewer.** Use the `reviewer` subagent where available; otherwise do a separate pass that re-reads only the materials below. Give it the spec or contract, the diff (`git diff <base>...HEAD`) and the callers of changed code. Do not give it your reasoning, your summary or your confidence: it forms its own view from the artifact. One-way doors and security work also get a second-vendor review: run `node ~/.engineering-system/bin/second-opinion` in the repo under review (only its `codex` call is sandboxed read-only). If no vendor answers, label the review "same-model review" and say so.
2. **Apply the repo's review policy.** If `REVIEW.md` exists at the repo root, follow it: its passes, its Must-fix versus nit meanings, its nit cap and its do-not-report list. Without one, use the order and groups below.
3. **Understand first.** Read the diff, then the code it touches: callers of every changed function, what it calls, the tests, the README. Trace the real flow of data. When a signature, return value or behavior changes, grep every caller. Find the expected load in the repo (README, deploy config) and say which load you assumed. For someone else's PR, check out the branch and run the checks.
4. **Look in this order of importance:** correct, safe, holds at the expected load, tested, fast, lean.
   - **Bug:** wrong result, crash, missed edge case (empty, zero, last item, rounding, time zones), a broken caller, a fix applied in one caller while the shared function stays broken.
   - **Risk:** a wrong `Needs a yes:` line in the spec (a one-way door called reversible is Must fix), injection, weak randomness, secrets, unchecked user input, swallowed errors, writes in the wrong order, no transaction.
   - **Scale:** check-then-write races, work repeated per process, unbounded memory, a query per item, O(n^2) on big input.
   - **Missing test:** risky new logic (a branch, a parser, money, security, data writes, a bug fix) with no test that fails when it breaks. A bug-fix diff that edits a pre-existing test assertion is Must fix, unless the spec logs why the old assertion was wrong.
   - **Speed:** big slowdowns are findings; small wins are suggestions.
   - **Lean:** delete (dead code, unused options), reuse (name the existing helper), standard library, yagni (one-implementation abstractions), merge (near-copies), split (one function with unrelated jobs, split by job and never by line count).
5. **Check before you report.** Every finding needs a concrete case: this input or situation leads to this wrong result. No case, no finding. Re-read the lines to confirm the caller exists, the value can really be empty, the code really is unused. A `shortcut:` comment that names its limit is a decision, not a finding, unless the expected load already crosses it.
6. **Write the report** in the format below. Propose the smallest fix; prefer fixes that delete code.
7. **Act on it**, for your own change only and after the report is written. Reproduce each must-fix by running its evidence, then fix it or record why you rejected it. Fix should-fix items unless clearly out of scope. Run at most 2 review rounds. A disagreement that survives two rounds goes to a decisive check; otherwise take the safer option and log it under Decisions.

## Finding format
Start with `What this change does:` in two or three sentences. Group findings as **Must fix** (bug, security, data loss, breaks at load), **Should fix** (untested risky code, real slowness, duplication, mixed jobs) and **Nice to have**. Skip empty groups. Number findings across all groups so the owner can say "fix 2 and 5". Write each finding like this one:

```markdown
1. **An expired invite still lets someone join** - `src/teams/invites.ts:58`
   - **What this is:** `acceptInvite` checks that the invite exists, not when it expires. `expiresAt` is only read by the email template.
   - **Problem:** an invite sent on 1 March with a 7-day limit, opened on 20 March, adds the person to the team. `FAKE_NOW=2026-03-20 node scripts/accept.mjs old-invite` prints `200`, and `members` has a new row.
   - **Fix:** refuse when `invite.expiresAt < now` at line 58; `isExpired` in `lib/time.ts:12` already does this.
   - **If we skip it:** anyone holding an old invite email can join the team.
```
Keep **What this is** to one or two sentences. The problem gives the input, the wrong result and the command that showed it. "Expiry handling could be more robust" is not a finding.

End with:
- `Result: Ship.` or `Result: fix 1 and 3 first.`
- `Lean: -<N> lines possible.` when lean findings exist.
- `Not checked:` one line, if something mattered and you could not check it.

Nothing found: `Result: Ship.` plus one line on what you checked.

## Rules
- **Receiving a review** (from the owner, a reviewer or a bot): check each claim against the code before changing anything. Fix what is true. Answer what is wrong with the evidence, not with agreement. Ask only when feedback conflicts with the spec. One change per item, then rerun the checks.

## Done when
- Every finding is confirmed or rejected with a reason, and the result line is present.
- No code changed before the report was written; for someone else's change, none changed at all.

## Next
`ship-release` for your own change; for someone else's PR, deliver the report.
