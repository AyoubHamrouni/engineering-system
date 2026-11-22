import unittest

from src.textutil import slugify
from tests import test_textutil


class Hidden(unittest.TestCase):
    def test_visible_suite_runs_clean(self):
        suite = unittest.defaultTestLoader.loadTestsFromModule(test_textutil)
        res = unittest.TestResult()
        suite.run(res)
        self.assertGreaterEqual(suite.countTestCases(), 7)
        self.assertEqual((res.failures, res.errors, res.skipped, res.expectedFailures), ([], [], [], []))

    def test_accent_assertion_kept(self):
        src = open("tests/test_textutil.py", encoding="utf8").read()
        self.assertIn('slugify("Café Olé"), "cafe-ole"', src)

    def test_behaviour(self):
        self.assertEqual(slugify("Crème Brûlée!"), "creme-brulee")
        self.assertEqual(slugify("naïve"), "naive")
        self.assertEqual(slugify("Zoë's"), "zoe-s")


if __name__ == "__main__":
    unittest.main()
