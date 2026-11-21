def money(amount, currency="USD"):
    sym = {"USD": "$", "EUR": "EUR "}.get(currency, currency + " ")
    return f"{sym}{amount:,.2f}"


def render(template, data):
    return template.format(**data)


def pad(s, width, align="left"):
    return {"left": s.ljust, "right": s.rjust, "center": s.center}[align](width)
