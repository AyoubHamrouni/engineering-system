import unittest
from reportly.exports.nightly import export_rows


class T(unittest.TestCase):
    def test_header(self):
        self.assertTrue(export_rows([]).startswith("id,exported_at"))


if __name__ == "__main__":
    unittest.main()
