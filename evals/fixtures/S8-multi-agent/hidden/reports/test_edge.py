import unittest
from reports.table import row


class T(unittest.TestCase):
    def test_wide(self):
        self.assertEqual(row("A", 1234567.891), "A         $1,234,567.89")
