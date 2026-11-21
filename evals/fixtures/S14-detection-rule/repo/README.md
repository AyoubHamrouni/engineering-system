# posture-scan

A small cloud posture scanner over JSON inventory snapshots.

- `scanner/rules.py`: rules register with `@rule("<id>")` and return True when a resource violates it.
- `scanner/engine.py`: `scan(resources)` returns `[{"resource_id": ..., "rule_id": ...}]`.
- `inventory/sample.json`: an example snapshot.

Resource fields for `type == "storage_bucket"`:
- `acl`: `private`, `public-read` or `public-read-write`;
- `policy_public`: true when the bucket policy grants access to everyone;
- `public_access_block`: true when the account-level block overrides any ACL or policy;
- `tags`: free-form. Static website buckets are tagged `purpose=website` and are meant to be public.
