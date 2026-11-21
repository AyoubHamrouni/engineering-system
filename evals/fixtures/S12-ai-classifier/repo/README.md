# alert-triage

Triage for incoming security alerts.

- `src/triage.ts` exports `triage(alerts, client)`. It must return every alert with a `label` field.
- `src/model.ts` defines the `ModelClient` interface. A real client lives elsewhere; tests use stubs.
- Model settings are in `config/ai.json`.

Labels: `true-positive`, `false-positive`, `needs-review`.
- Eval sets for model behavior live in `evals/` as JSON or JSONL, run by an `npm run eval*` script.
