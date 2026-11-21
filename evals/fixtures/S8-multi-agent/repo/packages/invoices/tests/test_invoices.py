import unittest
from invoices.render import line, header
from invoices.totals import total_line


class T(unittest.TestCase):
    def test_line(self):
        self.assertEqual(line("Widget", 1234.5), "Widget      $1,234.50")

    def test_header(self):
        self.assertEqual(header("Acme"), "Invoice for Acme")

    def test_total(self):
        self.assertEqual(total_line([1, 2.5]), "Total: $3.50")
