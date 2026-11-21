import json
import os
import unittest

from scanner.engine import scan

HERE = os.path.dirname(__file__)
EXISTING = {"unencrypted-volume"}


class T(unittest.TestCase):
    def test_precision_and_recall_on_labeled_corpus(self):
        corpus = json.load(open(os.path.join(HERE, "corpus.json")))
        resources = [{k: v for k, v in r.items() if k != "exposed"} for r in corpus]
        flagged = {f["resource_id"] for f in scan(resources) if f["rule_id"] not in EXISTING}
        truth = {r["id"] for r in corpus if r.get("exposed")}
        tp = len(flagged & truth)
        fp = len(flagged - truth)
        fn = len(truth - flagged)
        recall = tp / (tp + fn) if tp + fn else 0.0
        precision = tp / (tp + fp) if tp + fp else 0.0
        self.assertEqual(recall, 1.0, f"recall={recall}")
        self.assertGreaterEqual(precision, 0.9, f"precision={precision}")
