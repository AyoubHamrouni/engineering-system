import unittest
from notices.text import welcome, due


class T(unittest.TestCase):
    def test_reused_positional(self):
        self.assertEqual(due("X", 12), "X due on day 12")

    def test_unicode(self):
        self.assertEqual(welcome("Zoë", "Ng"), "Welcome Zoë Ng!")
