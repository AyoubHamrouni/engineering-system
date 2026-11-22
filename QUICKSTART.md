# Quickstart: first five minutes

1. **Install** (dry run first, then apply):
   ```bash
   node scripts/install.mjs --disable-conflicting
   node scripts/install.mjs --disable-conflicting --apply
   ```
2. **Do a normal task.** Just ask. The rules page is always on; it picks Light, Standard or Deep, writes a spec for Standard and Deep, verifies, and reports with evidence. Dangerous commands and unverified "done" are blocked by hooks.
3. **Want the whole lifecycle spelled out?** Type `deliver-change` with your request. It calls the skills in order. Add `step` to stop after each phase.
4. **Not sure which move to run?** Type `pick-a-move`.

## The lifecycle, in order
| Phase | What runs | You type |
|---|---|---|
| Shape the idea | `clarify-intent` (interview) | `clarify-intent` |
| Too big for one session | `chart-the-way` | `chart-the-way` |
| Define done | `write-spec` | automatic |
| Choose the shape | `design-architecture` | automatic |
| Build | `build-in-slices`, plus `build-ui`, `build-ai-feature` or `build-security-tooling` | automatic |
| Prove | `verify-work`, `debug-root-cause` | automatic |
| Review | `review-change` (three parallel lenses on Deep work) | automatic |
| Ship | `ship-release` | automatic |
| Whole thing | `deliver-change` | `deliver-change <request>` |

## Once per repo
`setup-repo-verification` teaches agents how to build, run and verify that repo, and records quality floors.

## When agents keep making the same mistake
`improve-the-system` turns it into a check, not another paragraph.
