# Writing instructions for agents

The maintainer's reference for editing the rules page (the rules page) and the skills.

## The governing rule
A line earns its place only if it does one of two things:
- it corrects something a frontier coding model gets wrong by default;
- it makes the owner's work faster or easier.

Delete textbook definitions, generic best practice, motivation paragraphs and "why this matters" essays. Test every line: would deleting it change what an agent does? If not, delete it. When unsure, leave it out.

## Writing rules
- **The description does the routing.** Start with the action. Say when to use the skill, in words a user or agent would use. Add "Not for ..." wherever a neighbour skill could also match. At most 300 characters. Never describe the contents.
- **Style:** imperative and declarative. No "you should consider", no rationalization tables, no red-flag lists, no emoji, no personas or slogans. Reserve NEVER and ALWAYS for hard limits where a violation does real damage.
- **Be concrete.** Commands, thresholds, formats and templates beat adjectives. Give each step a completion condition.
- **No waiting.** No skill tells the agent to stop and wait for the owner, except to point to the ask-first list in the rules page. The owner-invoked `clarify-intent` (interview) and `audit-repo` (owner picks fixes) are exempt. Turn "stop and ask" into: state the assumption, choose the reversible default, log it under Decisions.
- **Say each thing once.** Each topic has one owner (table below); every other file names the owner in backticks instead of repeating it.
- **Progressive disclosure.** The body holds what every use needs. Detail needed in some cases goes in a sibling file the body names. Never link outside the skill's own folder, since skills are installed one at a time.
- **Names:** a verb plus an object. Do not name outside authors or products in skill text.

## The template
Every `SKILL.md` follows the skill template: frontmatter (`name` equal to the folder, `description`), a title, a `Prevents:` list, then `## When`, `## Not when` (optional), `## Process`, `## Rules` (optional), `## Done when`, `## Next`. Owner-invoked skills set `disable-model-invocation: true`.

## Budgets
- Rules page: 2,300 tokens or fewer (characters divided by 4); lint warns above 2,300 and fails above 2,800.
- Skill body: 150 lines or fewer; supporting files 70 to 250 lines.
- Descriptions: 300 characters or fewer each; the total of model-invoked descriptions stays under 4,500.
- Skill body budgets: `clarify-intent` 60, `write-spec` 120, `build-in-slices` 110, `design-architecture` 100, `build-ui` 100, `build-ai-feature` 120, `build-security-tooling` 120, `verify-work` 100, `debug-root-cause` 90, `review-change` 110, `secure-change` 80, `audit-repo` 110, `ship-release` 110, `migrate-and-refactor` 100, `coordinate-agents` 90, `checkpoint-and-resume` 70, `setup-repo-verification` 90, `improve-the-system` 80.

## Topic owners
| Topic | Owner |
|---|---|
| Authority, ask-first list, reporting format, verdict words, lean ladder | the rules page |
| What "done" means, the spec file, its task plan | `write-spec` |
| Writing code in slices; writing tests | `build-in-slices` |
| Proving a change works; the evidence ladder; measuring performance | `verify-work` |
| Review procedure and finding format | `review-change` |
| Commits, branches, PRs, CI, release, observability | `ship-release` |
| Changes with existing callers or stored data | `migrate-and-refactor` |
| Helper agents and their contract | `coordinate-agents` |
| LLM features: models, prompts, evals, agent tools, prompt injection in AI code | `build-ai-feature` |
| Security products: scope enforcement, lab targets, detection quality, findings data | `build-security-tooling` |
| Threat model and securing any change | `secure-change` |

## Validate every change
- Run `node scripts/lint.mjs`. It checks budgets, the `Prevents:` block, template sections, the phase map, waiting language and copied text.
- **Re-run the harmony review after any skill edit:** read the rules page and all skills together and check that no two files give conflicting instructions, no topic is explained in two places, and every skill pointer names a skill that exists.
- Compare the relevant eval scenarios before and after the change.
