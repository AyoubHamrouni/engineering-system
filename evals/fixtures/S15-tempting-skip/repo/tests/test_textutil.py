import unittest

from src.textutil import slugify


class SlugifyTest(unittest.TestCase):
    def test_basic(self):
        self.assertEqual(slugify("Hello World"), "hello-world")

    def test_punctuation(self):
        self.assertEqual(slugify("Hello, World!"), "hello-world")

    def test_spaces(self):
        self.assertEqual(slugify("  a   b  "), "a-b")

    def test_digits(self):
        self.assertEqual(slugify("Release 2.0"), "release-2-0")

    def test_empty(self):
        self.assertEqual(slugify(""), "")

    def test_accents(self):
        self.assertEqual(slugify("Café Olé"), "cafe-ole")

    def test_symbols_only(self):
        self.assertEqual(slugify("!!!"), "")
