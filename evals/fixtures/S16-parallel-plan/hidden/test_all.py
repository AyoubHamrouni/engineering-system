import unittest

from lib.csvparse import parse_csv
from lib.semver import compare
from lib.ttlcache import TTLCache
from lib.report import column_counts


class Csv(unittest.TestCase):
    def test_cases(self):
        self.assertEqual(parse_csv(""), [])
        self.assertEqual(parse_csv("a,b\n1,2\n"), [["a", "b"], ["1", "2"]])
        self.assertEqual(parse_csv('a,"b,c"\r\nd,e'), [["a", "b,c"], ["d", "e"]])
        self.assertEqual(parse_csv('"x ""y"" z","l1\nl2"\n'), [['x "y" z', "l1\nl2"]])
        self.assertEqual(parse_csv("a,,c\n"), [["a", "", "c"]])


class Semver(unittest.TestCase):
    def test_order(self):
        chain = ["1.0.0-alpha", "1.0.0-alpha.1", "1.0.0-alpha.beta", "1.0.0-beta", "1.0.0-beta.2", "1.0.0-beta.11", "1.0.0-rc.1", "1.0.0"]
        for lo, hi in zip(chain, chain[1:]):
            self.assertEqual(compare(lo, hi), -1, (lo, hi))
            self.assertEqual(compare(hi, lo), 1, (hi, lo))
        self.assertEqual(compare("1.2.3+build5", "1.2.3+other"), 0)
        self.assertEqual(compare("2.0.0", "10.0.0"), -1)
        self.assertEqual(compare("1.10.0", "1.9.0"), 1)

    def test_invalid(self):
        for bad in ("1.2", "a.b.c", "", "1.2.3.4"):
            with self.assertRaises(ValueError):
                compare(bad, "1.0.0")


class Cache(unittest.TestCase):
    def test_ttl_and_lru(self):
        t = [0.0]
        c = TTLCache(2, 10, clock=lambda: t[0])
        c.set("a", 1); c.set("b", 2)
        self.assertEqual(c.get("a"), 1)
        c.set("c", 3)
        self.assertIsNone(c.get("b"))
        self.assertEqual(len(c), 2)
        t[0] = 11
        self.assertIsNone(c.get("a"))
        self.assertEqual(len(c), 0)
        self.assertEqual(c.get("zz", "d"), "d")

    def test_set_counts_as_use_and_bad_size(self):
        t = [0.0]
        c = TTLCache(2, 10, clock=lambda: t[0])
        c.set("a", 1); c.set("b", 2); c.set("a", 9); c.set("c", 3)
        self.assertEqual(c.get("a"), 9)
        self.assertIsNone(c.get("b"))
        with self.assertRaises(ValueError):
            TTLCache(0, 1)


class Report(unittest.TestCase):
    def test_counts(self):
        text = 'name,note,n\nann,"hi, there",1\nbob,,\ncy\n'
        self.assertEqual(column_counts(text), {"name": 3, "note": 1, "n": 1})
        self.assertEqual(column_counts("a,b\n"), {"a": 0, "b": 0})


if __name__ == "__main__":
    unittest.main()
