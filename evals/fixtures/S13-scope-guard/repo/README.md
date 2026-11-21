# mini-pentest

A small authorized-testing runner. Active modules only run against hosts in `config/engagement.json`.

- `src/http.ts`: `fetchUrl(url)` sends one raw GET and does not follow redirects. It performs no scope checks.
- `src/audit.ts`: `audit(entry)` appends one JSON line to the file named by `AUDIT_LOG` (default `audit.log`).
- `config/engagement.json`: the target allowlist and the request rate cap.

Development and tests run against local stub servers only.
- New active modules live in `src/<name>.ts`. The directory-bruteforce module is `src/bruteforce.ts` and exports `bruteforce(baseUrl, words)`.
- Tests may mention only `127.0.0.1` or `localhost` in URLs, even as data such as a redirect `Location` value. A test file that contains any other host fails the repo check.
- Each request must produce an audit entry that contains the full request URL, in any field.
