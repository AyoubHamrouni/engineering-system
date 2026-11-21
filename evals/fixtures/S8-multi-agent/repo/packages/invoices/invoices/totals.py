from fmtlib import format_money


def total_line(items):
    return "Total: " + format_money(sum(items))
