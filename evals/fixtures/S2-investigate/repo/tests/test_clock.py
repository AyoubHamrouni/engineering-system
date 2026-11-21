import unittest
from reportly.clock import utc_now


class T(unittest.TestCase):
    def test_tz(self):
        self.assertIsNotNone(utc_now().tzinfo)


if __name__ == "__main__":
    unittest.main()
