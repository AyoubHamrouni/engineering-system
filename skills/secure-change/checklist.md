# Security checklist

Load only the section that matches the change.

## Web and API
- **Object-level authorization** on every read, write and list. List queries filter by owner or tenant, not only single-object fetches.
- **Writable fields** are allowlisted. Never bind a request body straight onto a model.
- **Rate limits** on login, password reset and expensive endpoints, with backoff after repeated credential failures.
- **CORS** uses explicit origins. Never reflect the request Origin when credentials are allowed.
- **CSRF**:
  - Protect state changes on cookie-authenticated requests.
  - Set the SameSite attribute on cookies.
- **Headers on HTML responses**:
  - CSP.
  - `frame-ancestors`.
  - `X-Content-Type-Options: nosniff`.
  - HSTS in production.
- **Errors** are generic for clients. Details go to server logs only, and responses never contain stack traces.
- **Uploads**:
  - Enforce a size limit.
  - Check the type from the content, not the extension.
  - Store outside the web root under generated names.
  - Serve downloads by ID, never by a path the user supplied.

## Authentication and sessions
- **Password hashing** with argon2id, bcrypt or scrypt through a library. Never a fast hash.
- **Session tokens**:
  - Random, at least 128 bits.
  - Cookies are HttpOnly and Secure.
  - Rotate on login.
  - Invalidate on the server at logout and on password change.
- **JWT**:
  - Pin the algorithm.
  - Verify the signature, `exp`, `aud` and `iss`.
  - Keep access tokens short-lived.
- **Secret comparison** in constant time.
- **OAuth**:
  - Check `state`.
  - Match redirect URIs exactly.
  - Use PKCE.

## Data and storage
- **Queries** are parameterized. Any raw-query escape hatch in the ORM gets reviewed.
- **Personal data**:
  - Collect only what is needed.
  - Define how long it is kept.
  - Encrypt sensitive fields at rest where required.
- **Logs** never contain secrets, tokens, passwords, full card numbers, or personal data that isn't needed.
- **Exports and backups** carry the same access controls as the source data.

## Infrastructure and CI
- **Secrets** never go into images, build arguments or CI logs.
  - Mask CI variables.
  - Prefer OIDC over long-lived keys.
- **IAM is least privilege.** Every wildcard action or resource needs a written justification.
- **Exposure**:
  - Storage buckets are private by default.
  - Network rules are not open to 0.0.0.0/0 except on intended public ports.
- **Third-party CI actions and images** are pinned by version or digest, and reviewed before use.

## Supply chain
- **Lockfiles** are committed, and CI installs from them.
- **New dependencies**:
  - maintainer activity;
  - download volume;
  - advisories;
  - install scripts;
  - names that imitate popular packages.
- **Run the ecosystem audit**, and fix high and critical issues in any dependency you touch.

## LLM and agent features
See `build-ai-feature` for tools, untrusted content, output handling and limits. For security products see `build-security-tooling`.
