import json, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load(n):
    return json.loads((ROOT / "data" / n).read_text())


class ResultsMapTests(unittest.TestCase):
    def test_geometry(self):
        g = load("taiwan-counties-map.json")
        self.assertEqual(len(g["counties"]), 22)
        self.assertRegex(g["source"], r"^https://cdn\.jsdelivr\.net/npm/taiwan-atlas@2021\.9\.20/counties-10t\.json$")
        for code, c in g["counties"].items():
            self.assertRegex(code, r"^\d{5}$")
            self.assertTrue(c["d"].startswith("M") and c["d"].endswith("Z"), c["name"])

    def test_council_maps_cover_every_district(self):
        idx = load("council-maps/index.json")["counties"]
        self.assertEqual(len(idx), 22)
        for c in load("council-districts.json")["counties"]:
            m = load("council-maps/%s.json" % idx[c["name"]])
            regular = {str(d["number"]) for d in c["districts"] if "原住民" not in d["scope"]}
            indig = [d["number"] for d in c["districts"] if "原住民" in d["scope"]]
            self.assertEqual(set(m["districts"]), regular, c["name"])
            self.assertEqual([d["number"] for d in m["indigenous"]], indig, c["name"])
            for n, d in m["districts"].items():
                self.assertTrue(d["d"].startswith("M"), (c["name"], n))

    def test_leaders_follow_official_counts(self):
        m, snap, parties = load("results-map.json"), load("results-snapshot.json"), load("party-summary.json")["candidates"]
        names = {c["code"]: c["name"] for c in load("election.json")["counties"]}
        self.assertEqual([c["code"] for c in m["counties"]], list(names))
        for c in m["counties"]:
            r = snap["races"].get(c["code"] + "-chief")
            if not r:
                self.assertEqual(c["status"], "none"); continue
            self.assertEqual(c["source"], r["source"])
            votes = sorted((v["votes"] for v in r["candidates"]), reverse=True)
            if c["status"] == "final":
                self.assertTrue(r["status"] == "final" and c["leader"]["id"] in {v["id"] for v in r["candidates"] if v["elected"]})
            elif c["leader"]:
                self.assertEqual(c["leader"]["votes"], votes[0]); self.assertGreater(votes[0], votes[1] if len(votes) > 1 else -1)
                self.assertEqual(c["leader"]["party"], parties[c["leader"]["id"]][0])
                self.assertEqual(c["status"] == "all_reported", r["stations"]["reported"] == r["stations"]["total"])
            else:
                self.assertTrue(sum(votes) == 0 or votes[0] == votes[1])


    def test_leader_photos_are_official_records(self):
        m, o = load("results-map.json"), load("cec-official-2026.json")["records"]
        for c in m["counties"]:
            for k in ("leader", "runner_up"):
                x = c.get(k)
                if x and "photo" in x:
                    self.assertEqual(x["photo"], o[x["id"]]["photo"], (c["name"], k))
                    self.assertRegex(x["photo"], r"^[0-9a-f]{64}$")
        self.assertEqual(sum(1 for c in m["counties"] if c["leader"].get("photo")), 22)

    def test_council_seats_follow_cec_marks(self):
        m, snap, parties = load("results-map.json"), load("results-snapshot.json"), load("party-summary.json")["candidates"]
        seats = {d["id"]: d["seats"] for c in load("council-districts.json")["counties"] for d in c["districts"]}
        c = m["council"]
        self.assertEqual((c["races"], c["seats"]), (221, 919))
        final = [k for k in seats if snap["races"].get(k, {}).get("status") == "final"]
        self.assertEqual(c["final_races"], len(final))
        tally = {}
        for k in final:
            for v in snap["races"][k]["candidates"]:
                if v["elected"]:
                    tally[parties[v["id"]][0]] = tally.get(parties[v["id"]][0], 0) + 1
        self.assertEqual({x["party"]: x["seats"] for x in c["parties"]}, tally)
        self.assertEqual(c["elected"], sum(tally.values()))
        if c["final_races"] == 221:  # equals the CEC 當選人分析 page (AT), checked 2026-11-29
            self.assertEqual(tally, {"中國國民黨": 344, "民主進步黨": 309, "無": 220, "台灣民眾黨": 34, "時代力量": 5, "勞動黨": 2,
                                     "親民黨": 2, "新黨": 1, "台聯黨": 1, "社會民主黨": 1})
            self.assertEqual(c["parties"][-1]["party"], "無")
        total = {}
        for code, x in c["counties"].items():
            self.assertEqual(x["seats"], sum(seats[k] for k in seats if k.startswith(code + "-")), code)
            if x["final_races"] == x["races"]:
                self.assertEqual(sum(p["seats"] for p in x["parties"]), x["seats"], code)
            for p in x["parties"]:
                total[p["party"]] = total.get(p["party"], 0) + p["seats"]
            self.assertEqual(sum(p["seats"] for p in x["parties"]),
                             sum(sum(p["seats"] for p in c["districts"][k]["parties"]) for k in c["districts"] if k.startswith(code + "-")), code)
        self.assertEqual(total, tally)
        for k, d in c["districts"].items():
            self.assertEqual(d["seats"], seats[k]); self.assertEqual(sum(p["seats"] for p in d["parties"]), seats[k], k)


if __name__ == "__main__":
    unittest.main()
