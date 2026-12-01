"""Checks for data/term11-status.json (built by scripts/build_term11_status.py from official data)."""
import json
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
S = json.loads((ROOT / "data/term11-status.json").read_text())
LY = json.loads((ROOT / "data/legislators-term11.json").read_text())


class Term11StatusTests(unittest.TestCase):
    def test_up_to_date(self):
        r = subprocess.run([sys.executable, "-I", str(ROOT / "scripts/build_term11_status.py"), "--check"], capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_current_seats(self):
        self.assertEqual(S["current"]["total"], 113)
        self.assertEqual(sum(p["seats"] for p in S["current"]["by_party"]), 113)
        self.assertEqual(sum(p["elected_2024"] for p in S["current"]["by_party"]), 113)

    def test_changes_come_from_ly(self):
        left = [m for m in LY["members"] if m["left"]]
        joined = [m for m in LY["members"] if not m.get("elected_2024")]
        self.assertEqual(sum(c["kind"] == "離職" for c in S["changes"]), len(left))
        self.assertEqual(sum(c["kind"] == "遞補" for c in S["changes"]), len(joined))
        for c in S["changes"]:
            self.assertTrue(c["page"].startswith("https://www.ly.gov.tw/Pages/List.aspx?nodeid="))

    def test_elected_2026_are_current_members_with_official_marks(self):
        snap = json.loads((ROOT / "data/results-snapshot.json").read_text())
        current = {m["name"] for m in LY["members"] if not m["left"]}
        self.assertEqual(len(S["elected_2026"]), 8)
        for e in S["elected_2026"]:
            self.assertIn(e["name"], current)
            race = snap["races"][e["race"]]
            self.assertTrue(any(c["name"] == e["name"] and c["elected"] for c in race["candidates"]), e["name"])
            self.assertTrue(e["source"].startswith("https://vote.cec.gov.tw/"))
        # a same-name 2026 councillor of another party is not taken for the legislator
        self.assertIn("李柏毅", [x["name"] for x in S["excluded_same_name"]])

    def test_law_and_no_predicted_dates(self):
        self.assertTrue(S["law"]["url"].startswith("https://law.moj.gov.tw/"))
        self.assertIn("三個月內完成補選投票", S["law"]["text"])
        for b in S["by_elections"]:
            self.assertRegex(b["source"], r"^https://[a-z0-9.]*cec\.gov\.tw/")


if __name__ == "__main__":
    unittest.main()
