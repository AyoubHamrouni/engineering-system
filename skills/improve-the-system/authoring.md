# Writing instructions for agents

The maintainer's reference for editing the rules page (the rules page) and the skills. What gets in at all: SCOPE.md in the repo root (a skill exists because a play in PLAYBOOK.md needs it).

## The governing rule
A line earns its place only if it does one of two things:
- it corrects something a frontier coding model gets wrong by default;
- it makes the owner's work faster or easier.

Delete textbook definitions, generic best practice, motivation paragraphs and "why this matters" essays. Test every line: would deleting it change what an agent does? That test depends on the model, not the reader. Two people who disagree about a no-op disagree about the default, so settle it by running the eval, not by debate. When a sentence fails, delete the whole sentence. When unsure, leave it out.

## How an agent reads a document
- **A description is a context pointer.** Its wording decides when the skill fires. Put the leading word first, give one trigger per distinct case (synonyms are one case written twice), and cut anything the body already says. A must-have behind a weak pointer is a variance bug: sharpen the wording before inlining the material.
- **Two loads.** Context load is what sits in the window every turn: the rules page and every model-invoked description. Cognitive load is what the owner must remember. An owner-invoked skill costs no context and spends memory; once the owner cannot hold the list, add a router, not descriptions.
- **Disclosure ladder.** In the body: the steps, plus reference every case needs. Behind a pointer to a sibling file: reference only some cases need. Co-locate a concept's definition, rules and caveats under one heading.
- **Completion criteria carry the quality.** Each step ends on a condition. A vague one ("understood") invites ending early; a demanding one ("every caller listed", "a command you ran that went red") forces the work. Make criteria checkable and exhaustive. Hide later steps behind a subagent or handoff only when you observe the rush.
- **Leading words.** Prefer words the model already holds (red, seam, tracer bullet, frontier) over a sentence that spells the idea out, and repeat the token, not the sentence. A coined word costs a definition; define it once.
- **Negation pulls the banned thing into view.** State the target behavior first. Keep a prohibition only as a hard limit, next to the behavior to do instead.
- **Pruning.** One source of truth per meaning. The environment (scripts, config, `--help`) is a source of truth: do not restate it unless the lookup is expensive. Sediment builds when adding feels safe and removing feels risky; every edit session deletes something.

## Invocation kinds
- **Move** (owner-invoked, `disable-model-invocation: true`): the owner types it. Orchestrates or interviews. No description cost. It calls model-invoked skills by name with the Skill tool. Owner-invoked skills cannot call each other.
- **Discipline** (model-invoked): reached by its description or by an explicit call from a move. Carries a checked process.
- **Reference**: shared vocabulary or format that several skills point to. Keep it inside the one skill that owns it; skills are installed one at a time.

Current moves: `clarify-intent`, `chart-the-way`, `setup-repo`, `improve-the-system`. A new move also goes in the move lists in PLAYBOOK.md and QUICKSTART.md. Everything else is a discipline.

## Writing rules
- **The description does the routing.** Start with the action. Say when to use the skill, in words a user or agent would use. Add "Not for ..." wherever a neighbour skill could also match. At most 300 characters. Never describe the contents.
- **Style:** imperative and declarative. No "you should consider", no rationalization tables, no red-flag lists, no emoji, no personas or slogans (unmeasured, see SCOPE.md at the repo root). Reserve NEVER and ALWAYS for hard limits where a violation does real damage.
- **Be concrete.** Commands, thresholds, formats and templates beat adjectives. Give each step a completion condition.
- **No waiting.** No skill tells the agent to stop and wait for the owner, except to point to the ask-first list in the rules page. `clarify-intent` (interview), `audit-repo` (owner picks fixes), `deliver-change` in `step` mode, and `improve-the-system` (owner approves system edits), are exempt. Turn "stop and ask" into: state the assumption, choose the reversible default, log it under Decisions.
- **Say each thing once.** Each topic has one owner (table below); every other file names the owner in backticks instead of repeating it.
- **Progressive disclosure.** Never link outside the skill's own folder, since skills are installed one at a time.
- **Names:** a verb plus an object. Do not name outside authors or products in skill text.

## The template
Every `SKILL.md` follows the skill template: frontmatter (`name` equal to the folder, `description`), a title, a `Prevents:` list, then `## When` (optional), `## Not when` (optional), `## Process`, an example (optional), `## Rules` (optional), `## Done when`, `## Next`. Leave out `## When` if it only repeats the description: the skill has already loaded by the time it is read. Moves set `disable-model-invocation: true`.

## Budgets
- Rules page: 2,400 tokens or fewer (characters divided by 4); lint warns above 2,400 and fails above 2,800.
- Skill body: 150 lines or fewer; supporting files 70 to 250 lines.
- Descriptions: 300 characters or fewer each; the total of model-invoked descriptions stays under 4,500.
- Skill body budgets: `clarify-intent` 70, `deliver-change` 60, `chart-the-way` 60, `challenge-direction` 60, `write-spec` 120, `build-in-slices` 110, `design-architecture` 100, `build-ui` 100, `build-ai-feature` 120, `build-security-tooling` 120, `verify-work` 100, `debug-root-cause` 90, `review-change` 110, `secure-change` 80, `audit-repo` 110, `ship-release` 80, `deploy-release` 100, `triage-incident` 90, `migrate-and-refactor` 100, `coordinate-agents` 90, `checkpoint-and-resume` 70, `setup-repo` 110, `improve-the-system` 80.

## Topic owners
| Topic | Owner |
|---|---|
| Authority, ask-first list, reporting format, verdict words, lean ladder | the rules page |
| What "done" means, the spec file, its task plan | `write-spec` |
| Writing code in slices; writing tests | `build-in-slices` |
| Proving a change works; the evidence ladder; measuring performance | `verify-work` |
| Review procedure and finding format | `review-change` |
| Commits, branches, PRs, CI | `ship-release` |
| Deploy, rollout, rollback, observability, deploy notes | `deploy-release` |
| Incident diagnosis, incident records, regression prevention | `triage-incident` |
| Front matter of intents, specs and records | `write-spec` template |
| Changes with existing callers or stored data | `migrate-and-refactor` |
| Helper agents and their contract | `coordinate-agents` |
| Phase boundaries: continue, subagent, clear, handoff, compact | `checkpoint-and-resume` |
| Run order of the skills for a task | `deliver-change` |
| Terms, glossary and decision records | `design-architecture` |
| LLM features: models, prompts, evals, agent tools, prompt injection in AI code | `build-ai-feature` |
| Security products: scope enforcement, lab targets, detection quality, findings data | `build-security-tooling` |
| Threat model and securing any change | `secure-change` |

## Validate every change
- Run `node scripts/lint.mjs`. It checks budgets, the `Prevents:` block, template sections, the phase map, waiting language and copied text.
- **Re-run the harmony review after any skill edit:** read the rules page and all skills together and check that no two files give conflicting instructions, no topic is explained in two places, and every skill pointer names a skill that exists.
- Compare the relevant eval scenarios before and after the change, with `minus-<skill>` against `system` for a single skill.
