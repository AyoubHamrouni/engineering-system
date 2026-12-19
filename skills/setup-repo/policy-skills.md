# Policy skills

A policy skill carries a written team rule (API conventions, brand, compliance) that a general agent would not know.

For each written policy:
1. Create `.claude/skills/policy-<name>/SKILL.md` (and link it from `.agents/skills/` for other agents). Follow the system's skill template: description first, one trigger per case.
2. Name the policy owner and link the source of truth in the skill; the skill summarizes and never replaces the source.
3. For each rule that must always hold, add a hook, lint rule or test, and name it in the skill. Prose alone does not enforce.

Done when each policy skill names an owner and a source, and each must-hold rule has a check that fails on a violation.
