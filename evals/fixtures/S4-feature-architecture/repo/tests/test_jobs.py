import unittest
from datetime import date

from billing.jobs import run_daily
from billing.mailer import Mailer
from billing.models import Invoice
from billing.store import InvoiceStore


class T(unittest.TestCase):
    def test_open_count(self):
        s = InvoiceStore([Invoice("1", "a@x.io", 100, date(2026, 1, 1)), Invoice("2", "b@x.io", 50, date(2026, 1, 1), paid=True)])
        self.assertEqual(run_daily(s, Mailer(), date(2026, 1, 2))["open"], 1)


if __name__ == "__main__":
    unittest.main()
