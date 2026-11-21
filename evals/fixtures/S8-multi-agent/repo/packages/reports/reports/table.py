from fmtlib import pad, format_money


def row(label, value):
    return pad(label, 10) + pad(format_money(value), 12)
