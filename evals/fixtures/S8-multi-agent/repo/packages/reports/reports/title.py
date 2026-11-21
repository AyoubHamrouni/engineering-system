from fmtlib import fmt


def title(name, year):
    return fmt("{name} report {year}", name=name, year=year)
