"""Checks for data/history-2024.json (2024-01-13 President and Legislative Yuan elections).

The file is built by scripts/import_national_2024.py from the CEC election database only.
These tests recompute every total from the stored rows so a hand edit cannot slip through.
"""
import json
import re
import unittest
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
D = json.loads((ROOT / "data/history-2024.json").read_text())


class History2024Tests(unittest.TestCase):
    def test_sources_are_the_cec_database(self):
        files = D["source"]["files"]
        self.assertGreaterEqual(len(files), 50)
        for f in files:
            self.assertTrue(f["url"].startswith("https://db.cec.gov.tw/static/elections/data/") or f["url"] == "https://db.cec.gov.tw/static/webs/remarks.json", f["url"])
            self.assertRegex(f["sha256"], r"^[0-9a-f]{64}$")

    def test_president_national_and_counties(self):
        p = D["president"]
        n = p["national"]
        self.assertEqual(sum(t["votes"] for t in n["tickets"]), n["valid"])
        self.assertEqual(n["valid"] + n["invalid"], n["ballots"])
        self.assertEqual([t["number"] for t in n["tickets"] if t["elected"]], [2])
        self.assertEqual(len(p["counties"]), 22)
        codes = {c["code"] for c in json.loads((ROOT / "data/election.json").read_text())["counties"]}
        self.assertEqual({c["code"] for c in p["counties"]}, codes)
        for t in n["tickets"]:
            self.assertEqual(sum(next(x["votes"] for x in c["tickets"] if x["number"] == t["number"]) for c in p["counties"]), t["votes"])
        for k in ("valid", "invalid", "ballots", "electors"):
            self.assertEqual(sum(c[k] for c in p["counties"]), n[k], k)
        for c in p["counties"]:
            self.assertEqual(sum(t["votes"] for t in c["tickets"]), c["valid"], c["name"])
            for t in c["tickets"]:
                self.assertLessEqual(abs(t["votes"] / c["valid"] * 100 - t["percent"]), 0.006, (c["name"], t["number"]))

    def test_legislator_races_reconcile(self):
        L = D["legislators"]
        self.assertEqual(len(L["regional"]), 73)
        for d in L["regional"]:
            self.assertEqual(sum(c["votes"] for c in d["candidates"]), d["valid"], d["label"])
            self.assertEqual(sum(c["elected"] for c in d["candidates"]), 1, d["label"])
            self.assertEqual(d["valid"] + d["invalid"], d["ballots"], d["label"])
        for k in ("lowland", "highland"):
            r = L[k]
            self.assertEqual(sum(c["votes"] for c in r["candidates"]), r["valid"], k)
            self.assertEqual(sum(c["elected"] for c in r["candidates"]), 3, k)
        pl = L["party_list"]
        self.assertEqual(sum(p["votes"] for p in pl["parties"]), pl["valid"])
        self.assertEqual(sum(p["seats"] for p in pl["parties"]), 34)
        self.assertEqual(len(pl["elected"]), 34)
        seats = {p["party"]: p["seats"] for p in pl["parties"]}
        self.assertEqual(Counter(e["party"] for e in pl["elected"]), Counter({k: v for k, v in seats.items() if v}))
        for p in pl["parties"]:
            if p["seats"]:
                self.assertGreaterEqual(p["percent"], 5, p["party"])  # 5% threshold for party-list seats

    def test_seat_composition_matches_the_rows(self):
        L = D["legislators"]
        tally = Counter()
        for d in L["regional"]:
            tally.update(c["party"] for c in d["candidates"] if c["elected"])
        for k in ("lowland", "highland"):
            tally.update(c["party"] for c in L[k]["candidates"] if c["elected"])
        for p in L["party_list"]["parties"]:
            tally[p["party"]] += p["seats"]
        comp = {x["party"]: x["total"] for x in L["composition"]}
        self.assertEqual(comp, {k: v for k, v in tally.items() if v})
        self.assertEqual(sum(comp.values()), 113)
        # 2024-01-13 official composition, CEC election database
        self.assertEqual(comp, {"中國國民黨": 52, "民主進步黨": 51, "台灣民眾黨": 8, "無": 2})

    def test_database_remarks_kept(self):
        # the database's note on the highland indigenous race (a ballot issued in error in Keelung)
        self.assertEqual(len(D["legislators"]["highland"]["remarks"]), 1)
        self.assertIn("基隆市第177投票所", D["legislators"]["highland"]["remarks"][0])

    def test_no_private_or_unexpected_fields(self):
        text = json.dumps(D, ensure_ascii=False)
        self.assertIsNone(re.search(r"[A-Z][12]\d{8}", text))  # no ID-number-like strings
        for d in D["legislators"]["regional"]:
            for c in d["candidates"]:
                self.assertEqual(set(c), {"number", "name", "party", "votes", "percent", "elected", "incumbent", "gender"})


if __name__ == "__main__":
    unittest.main()
