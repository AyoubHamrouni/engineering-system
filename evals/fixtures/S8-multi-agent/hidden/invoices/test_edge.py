import unittest
from invoices.render import line, header


class T(unittest.TestCase):
    def test_negative(self):
        self.assertEqual(line("Refund", -5), "Refund      $-5.00")

    def test_header_braces(self):
        self.assertEqual(header("{x}"), "Invoice for {x}")
