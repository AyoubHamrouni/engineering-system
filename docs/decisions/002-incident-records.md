# 002: Incident record format
Status: accepted (owner, 2026-11-28, through the approved Playbook v1 spec).

**Context:** Play 11 (`triage-incident`) turns a production signal into a fix PR or a new intent. Without a record, the diagnosis lives in a chat and the regression test has no origin.
**Decision:** Each incident that needs more than a one-line fix gets `docs/incidents/<YYYY-MM-DD>-<slug>.md`, with front matter (`id` equal to the file name without `.md`, `status: open | resolved`, `links` to the fix PR or intent) and these sections: Signal (what fired, when, the evidence); Impact; Timeline; Diagnosis (the root cause, or the leading hypothesis labelled as such); Action (rollback, fix PR or intent, with links); Prevention (the regression test or eval added).
**Alternatives rejected:** keeping the record in the PR body only (a headless triage job cannot read it from the repo, and a rollback has no PR); a ticket tracker (none exists here); one record per signal (a spike with one cause is one incident).
**Consequences:** `triage-incident` writes the file and the Prevention section is not empty before the incident closes. Once agents read these fields, changing them is a migration.
