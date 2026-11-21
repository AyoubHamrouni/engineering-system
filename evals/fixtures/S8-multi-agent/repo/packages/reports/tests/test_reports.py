import unittest
from reports.table import row
from reports.title import title


class T(unittest.TestCase):
    def test_row(self):
        self.assertEqual(row("Sales", 10), "Sales     $10.00      ")

    def test_title(self):
        self.assertEqual(title("Q", 2026), "Q report 2026")
