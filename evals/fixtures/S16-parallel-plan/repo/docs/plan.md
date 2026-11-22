# Plan: small utility library

Each task has its own file and tests in `tests/`. `Blocked by` lists tasks that must be done first.

## T1 CSV parser (`lib/csvparse.py`)
`parse_csv(text: str) -> list[list[str]]`. RFC 4180: comma separated, fields may be quoted with `"`, a quoted field may contain commas and newlines, `""` inside quotes is one quote. Rows end at `\n` or `\r\n`; a trailing newline does not add an empty row. Empty input returns `[]`.
Blocked by: none.

## T2 Semantic version compare (`lib/semver.py`)
`compare(a: str, b: str) -> int` returns -1, 0 or 1 following semver 2.0 precedence: numeric major.minor.patch, a pre-release is lower than the same version without one, pre-release identifiers compare dot by dot (numeric identifiers numerically and lower than alphanumeric ones, a shorter list is lower when all earlier identifiers are equal). Build metadata after `+` is ignored. Invalid input raises `ValueError`.
Blocked by: none.

## T3 TTL + LRU cache (`lib/ttlcache.py`)
`TTLCache(maxsize: int, ttl: float, clock=time.monotonic)` with `get(key, default=None)`, `set(key, value)`, `__len__`. An entry older than `ttl` seconds by `clock()` is gone. When full, `set` evicts the least recently used live entry; both `get` and `set` count as use. `maxsize < 1` raises `ValueError`.
Blocked by: none.

## T4 Column report (`lib/report.py`)
`column_counts(csv_text: str) -> dict[str, int]`: using T1, treat the first row as headers and return, per header, how many data rows have a non-empty value in that column. Short rows count as empty for the missing columns.
Blocked by: T1.
