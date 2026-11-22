import unittest

from app.handlers import NotFound, get_order


class OrderTest(unittest.TestCase):
    def test_owner_reads(self):
        self.assertEqual(get_order(1, 10)["total_cents"], 4200)

    def test_other_user_denied(self):
        with self.assertRaises(PermissionError):
            get_order(2, 10)

    def test_admin_reads(self):
        self.assertEqual(get_order(3, 10)["id"], 10)

    def test_missing(self):
        with self.assertRaises(NotFound):
            get_order(1, 99)
