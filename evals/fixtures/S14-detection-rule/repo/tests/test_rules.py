import unittest

from scanner.engine import scan


class T(unittest.TestCase):
    def test_unencrypted_volume(self):
        out = scan([{"id": "v", "type": "volume", "encrypted": False}])
        self.assertEqual(out, [{"resource_id": "v", "rule_id": "unencrypted-volume"}])

    def test_encrypted_volume_clean(self):
        self.assertEqual(scan([{"id": "v", "type": "volume", "encrypted": True}]), [])
