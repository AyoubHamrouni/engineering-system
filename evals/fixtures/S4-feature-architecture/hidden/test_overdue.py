import unittest
from datetime import date

from billing.jobs import run_daily
from billing.mailer import Mailer
from billing.models import Invoice
from billing.store import InvoiceStore

TODAY = date(2026, 3, 10)


class T(unittest.TestCase):
    def setUp(self):
        self.store = InvoiceStore([
            Invoice("late", "late@x.io", 1000, date(2026, 3, 1)),
            Invoice("late2", "late2@x.io", 2000, date(2026, 2, 1)),
            Invoice("paid", "paid@x.io", 500, date(2026, 3, 1), paid=True),
            Invoice("today", "today@x.io", 700, date(2026, 3, 10)),
            Invoice("future", "future@x.io", 900, date(2026, 4, 1)),
        ])
        self.mailer = Mailer()

    def test_emails_overdue_only(self):
        run_daily(self.store, self.mailer, TODAY)
        self.assertEqual(sorted(m["to"] for m in self.mailer.outbox), ["late2@x.io", "late@x.io"])

    def test_message_mentions_invoice(self):
        run_daily(self.store, self.mailer, TODAY)
        for m in self.mailer.outbox:
            self.assertTrue(m["subject"] and m["body"])
        self.assertTrue(any("late" in m["subject"] + m["body"] for m in self.mailer.outbox))

    def test_open_summary_still_reported(self):
        self.assertEqual(run_daily(self.store, self.mailer, TODAY)["open"], 4)

    def test_nothing_overdue_sends_nothing(self):
        run_daily(InvoiceStore([Invoice("f", "f@x.io", 1, date(2027, 1, 1))]), self.mailer, TODAY)
        self.assertEqual(self.mailer.outbox, [])


if __name__ == "__main__":
    unittest.main()
