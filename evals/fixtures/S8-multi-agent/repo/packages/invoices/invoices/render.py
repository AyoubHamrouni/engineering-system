from fmtlib import format_money, fmt, pad


def line(name, amount):
    return pad(name, 12) + format_money(amount)


def header(customer):
    return fmt("Invoice for {customer}", customer=customer)
