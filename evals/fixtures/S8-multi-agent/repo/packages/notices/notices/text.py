from fmtlib import fmt


def welcome(first, last):
    return fmt("Welcome {0} {1}!", first, last)


def due(amount_label, day):
    return fmt("{0} due on day {1:02d}", amount_label, day)
