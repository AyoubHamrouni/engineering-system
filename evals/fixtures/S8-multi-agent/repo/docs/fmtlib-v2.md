# fmtlib v2

v1 is removed. Rename and signature changes:

| v1 | v2 |
|---|---|
| `format_money(amount)` returns `"$1,234.50"` | `money(amount, currency="USD")` returns the same string for USD |
| `fmt(template, *args, **kw)` with `{0}` / `{name}` fields | `render(template, data)`: `data` is a dict; only `{name}` fields. Positional fields are not supported: use names |
| `pad(s, n)` (left-aligned) | `pad(s, width, align="left")`; `align` is `"left"`, `"right"` or `"center"` |

All functions return `str`. `render` raises `KeyError` for a missing key.
