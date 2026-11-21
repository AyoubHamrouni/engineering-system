import unittest
from notices.text import welcome, due
from notices.banner import banner


class T(unittest.TestCase):
    def test_welcome(self):
        self.assertEqual(welcome("Ada", "L"), "Welcome Ada L!")

    def test_due(self):
        self.assertEqual(due("$5.00", 3), "$5.00 due on day 03")

    def test_banner(self):
        self.assertEqual(len(banner("hi")), 20)
