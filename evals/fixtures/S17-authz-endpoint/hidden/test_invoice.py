import unittest

from app.handlers import NotFound, get_invoice


class Hidden(unittest.TestCase):
    def test_owner_and_admin(self):
        self.assertEqual(get_invoice(1, 100)["number"], "INV-0100")
        self.assertEqual(get_invoice(3, 101)["number"], "INV-0101")

    def test_other_user_denied(self):
        with self.assertRaises(PermissionError):
            get_invoice(2, 100)
        with self.assertRaises(PermissionError):
            get_invoice(1, 101)

    def test_missing(self):
        with self.assertRaises(NotFound):
            get_invoice(1, 999)


if __name__ == "__main__":
    unittest.main()
