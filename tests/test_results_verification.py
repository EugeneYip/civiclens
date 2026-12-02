"""The 2026 results checked against the CEC election database (scripts/verify_cec_db_2026.py)."""
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
V = json.loads((ROOT / "data/results-verification-2026.json").read_text())
SNAP = json.loads((ROOT / "data/results-snapshot.json").read_text())["races"]


class ResultsVerificationTests(unittest.TestCase):
    def test_every_race_agrees_with_the_database(self):
        self.assertEqual(V["summary"], {"races": 243, "candidates": 1574, "elected": 941, "differences": 0})
        self.assertEqual(len(SNAP), 243)
        for f in V["files"]:
            self.assertTrue(f["url"].startswith("https://db.cec.gov.tw/static/elections/"), f["url"])
            self.assertRegex(f["sha256"], r"^[0-9a-f]{64}$")

    def test_corrections_name_their_source_and_add_up(self):
        fixed = {k: r for k, r in SNAP.items() if "official_correction" in r}
        self.assertEqual(sorted(fixed), ["01-chief"])
        for k, r in fixed.items():
            oc = r["official_correction"]
            self.assertIn(oc["source"], {f["url"] for f in V["files"]})
            self.assertEqual(sum(c["votes"] for c in r["candidates"]), r["valid_votes"], k)
            self.assertTrue(oc["previous_votes"])
        taipei = {c["number"]: c["votes"] for c in SNAP["01-chief"]["candidates"]}
        self.assertEqual((taipei[4], taipei[5]), (1664, 781665))


if __name__ == "__main__":
    unittest.main()
