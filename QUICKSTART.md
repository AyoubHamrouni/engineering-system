# Quickstart: first five minutes

**Requirements:** Node.js 22+ (22 is what CI uses). The `browser` CLI needs Chrome or Chromium on PATH (or `ES_BROWSER=/path/to/chrome`, or a Playwright-cached chromium); everything else works without a browser.

1. **Install** (dry run first, then apply):
   ```bash
   node scripts/install.mjs --disable-conflicting
   node scripts/install.mjs --disable-conflicting --apply
   node scripts/install.mjs --check    # read-only: reports missing, stale or dangling items; exits 1 if any
   ```
2. **Do a normal task.** Just ask. The rules page is always on; it picks Light, Standard or Deep, writes a spec for Standard and Deep, verifies, and reports with evidence. Dangerous commands and unverified "done" are blocked by hooks.
3. **Want the whole lifecycle spelled out?** Ask for a task end to end, or type `deliver-change` with your request. The model can also load `deliver-change` as a fallback when no specific skill matches. It calls the skills in order; Light tasks take its fast path instead. Add `step` to stop after each play. Deep specs wait for your approval.
4. **Owner-invoked moves you type:** `clarify-intent` (interview, intent, questionnaire), `chart-the-way` (large work), `challenge-direction` (test the direction and rewrite the docs it overturns), `setup-repo` (once per repo), `audit-repo`, `improve-the-system`. Everything else loads on its own.

## The lifecycle, in order
| Phase | What runs | You type |
|---|---|---|
| Shape the idea | `clarify-intent` (interview, intent file, questionnaire) | `clarify-intent` |
| Too big for one session | `chart-the-way` | `chart-the-way` |
| Doubts about direction, roadmap or strategy | `challenge-direction` | `challenge-direction` |
| Define done | `write-spec` | automatic |
| Choose the shape | `design-architecture` | automatic |
| Build | `build-in-slices`, plus `build-ui`, `build-ai-feature` or `build-security-tooling` | automatic |
| Prove | `verify-work`, `debug-root-cause` | automatic |
| Review | `review-change` | automatic |
| Ship the change | `ship-release` | automatic |
| Deploy and watch | `deploy-release` | automatic (production is ask-first) |
| Triage a signal | `triage-incident` | automatic |
| Whole thing | `deliver-change` | ask for the task end to end, or `deliver-change <request>` |

## Once per repo
`setup-repo` teaches agents how to build, run and verify that repo, records quality floors, and writes the repo kit (review policy, protected paths, CI, operate commands).

## Optional: skill packs
Three packs add capabilities per project at zero global context cost — `business` (startup/strategy journey), `web-design`, `browser-qa` (needs Chrome). Build and enable with `node scripts/packs.mjs` — see README.

## After install
Run `/context` (or your agent's equivalent) to confirm the rules page loaded, and `/hooks` on Claude Code to confirm the five hooks are trusted. Then `node scripts/install.mjs --check` any time drift is suspected.

## When agents keep making the same mistake
`improve-the-system` turns it into a check, not another paragraph.
