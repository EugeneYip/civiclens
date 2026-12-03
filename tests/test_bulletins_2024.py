"""Checks for the 2024 election bulletins and the records history-2024.html shows beside them.

data/bulletins-2024/ is built by scripts/import_bulletins_2024.py from the CEC open-data archive 〈113選舉公報.zip〉;
data/legislators-term11.json by scripts/import_ly_term11.py from 立法院 open data; data/history-2024-media.json lists
the CEC televised presentations and the referendum statement. The page matches bulletin records to the election
database (data/history-2024.json) by number and name, and LY members to winners by the Han characters of the name,
so these tests hold the files to exactly that.
"""
import json
import re
import unittest
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parents[1]
B = ROOT / "data/bulletins-2024"
H = json.loads((ROOT / "data/history-2024.json").read_text())
L = H["legislators"]
TERM = json.loads((ROOT / "data/legislators-term11.json").read_text())["members"]
MEDIA = json.loads((ROOT / "data/history-2024-media.json").read_text())
COUNTIES = sorted({r["county"] for r in L["regional"]})
WITHHELD = "〔本項指涉可辨識之第三人違法，依本站原則不刊登全文，請見公報原文〕"
ARCHIVE = "https://data.cec.gov.tw/113%E5%B9%B4%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1/113%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1.zip"
HAN = re.compile(r"[\u3400-\u9fff\uf900-\ufaff]")
# The importer's privacy patterns (scripts/import_bulletins_2024.py), plus bare domain names.
PRIVATE = [
    (re.compile(r"[A-Z][12]\d{8}"), "ID-like string"),
    (re.compile(r"(?<!\d)0\d{1,2}[-－)）\s]?\d{3,4}[-－\s]?\d{3,4}(?!\d)|(?<!\d)09\d{2}[-－\s]?\d{3}[-－\s]?\d{3}(?!\d)"), "phone number"),
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+"), "e-mail"),
    (re.compile(r"https?://|www\.|\b[a-z0-9-]+\.(?:com|org|net|gov|edu|tw)\b", re.I), "web address"),
]


def han(s):
    return "".join(HAN.findall(s))


def load(name):
    return json.loads((B / name).read_text())


def strings(x, skip=("source", "file")):
    """Every string in a record, leaving out source and file metadata (archive paths and URLs)."""
    if isinstance(x, str):
        yield x
    elif isinstance(x, list):
        for v in x:
            yield from strings(v, skip)
    elif isinstance(x, dict):
        for k, v in x.items():
            if k not in skip:
                yield from strings(v, skip)


def all_files():
    names = ["president.json", "indigenous.json", "party-list.json"] + [f"regional-{c}.json" for c in COUNTIES]
    return {n: load(n) for n in names}


class BulletinShapeTests(unittest.TestCase):
    def check_sections(self, rec, where):
        for key in ("policy", "intro", "record"):
            self.assertIsInstance(rec[key], list, where)
            for s in rec[key]:
                self.assertTrue(s["heading"] is None or isinstance(s["heading"], str) and s["heading"], where)
                self.assertTrue(s["group"] is None or isinstance(s["group"], str) and s["group"], where)
                self.assertTrue(all(isinstance(i["text"], str) and i["text"] for i in s["items"]), where)
        self.assertTrue(rec["headline"] is None or isinstance(rec["headline"], str), where)
        self.assertIsInstance(rec["image_policy"], bool, where)
        for k in ("omitted",):
            if k in rec:
                self.assertTrue(rec[k] and all(x in ("私人姓名", "網址") for x in rec[k]), where)
        if "low_resolution" in rec:
            self.assertIs(rec["low_resolution"], True, where)

    def check_person(self, p, where):
        for k in ("education", "experience"):
            self.assertIsInstance(p[k], list, where)
            self.assertTrue(all(isinstance(x, str) and x for x in p[k]), where)

    def check_source(self, src, where):
        self.assertEqual(src["archive"]["url"], ARCHIVE, where)
        self.assertRegex(src["archive"]["sha256"], r"^[0-9a-f]{64}$", where)
        self.assertGreater(src["archive"]["bytes"], 200_000_000, where)

    def check_file(self, f, where):
        self.assertTrue(f["path"].startswith("113/") and f["path"].endswith(".pdf"), where)
        self.assertRegex(f["sha256"], r"^[0-9a-f]{64}$", where)

    def test_every_county_file_exists(self):
        self.assertEqual(len(COUNTIES), 22)
        for c in COUNTIES:
            self.assertTrue((B / f"regional-{c}.json").is_file(), f"regional-{c}.json")

    def test_president_tickets_match_the_database(self):
        j = load("president.json")
        self.check_source(j["source"], "president")
        self.check_file(j["source"]["file"], "president")
        self.assertTrue(j["source"]["csv"]["url"].startswith("https://data.cec.gov.tw/"))
        want = [(t["number"], t["president"], t["vice"]) for t in H["president"]["national"]["tickets"]]
        got = [(t["number"], t["president"]["name"], t["vice"]["name"]) for t in j["tickets"]]
        self.assertEqual(got, want)
        for t in j["tickets"]:
            self.check_sections(t, t["president"]["name"])
            self.check_person(t["president"], t["president"]["name"])
            self.check_person(t["vice"], t["vice"]["name"])
            self.assertGreater(t["page"], 0)
            self.assertTrue(t["policy"], "every ticket printed a platform")

    def check_race(self, cands, recs, where):
        for c in cands:
            hits = [r for r in recs if r["number"] == c["number"] and r["name"] == c["name"]]
            self.assertEqual(len(hits), 1, f"{where} {c['number']} {c['name']}")
        self.assertEqual(len(recs), len(cands), where)
        for r in recs:
            self.check_sections(r, f"{where} {r['name']}")
            self.check_person(r, f"{where} {r['name']}")
            self.assertGreater(r["page"], 0)

    def test_indigenous_candidates_match_the_database(self):
        j = load("indigenous.json")
        self.check_source(j["source"], "indigenous")
        for key in ("lowland", "highland"):
            self.check_file(j[key]["file"], key)
            self.check_race(L[key]["candidates"], j[key]["candidates"], key)

    def test_regional_candidates_match_the_database(self):
        for code in COUNTIES:
            with self.subTest(county=code):
                j = load(f"regional-{code}.json")
                self.assertEqual(j["county"], code)
                self.check_source(j["source"], code)
                rows = [r for r in L["regional"] if r["county"] == code]
                self.assertEqual(j["county_name"], rows[0]["county_name"])
                self.assertEqual(sorted(d["number"] for d in j["districts"]), sorted(r["number"] for r in rows))
                for r in rows:
                    (d,) = [d for d in j["districts"] if d["number"] == r["number"]]
                    self.check_file(d["file"], f"{code}-{r['number']}")
                    self.check_race(r["candidates"], d["candidates"], f"{r['county_name']}第{r['number']}選舉區")

    def test_party_lists_match_the_database(self):
        j = load("party-list.json")
        self.check_source(j["source"], "party-list")
        self.check_file(j["source"]["file"], "party-list")
        pl = L["party_list"]
        self.assertEqual([(p["number"], p["party"]) for p in j["parties"]], [(p["number"], p["party"]) for p in pl["parties"]])
        for p in j["parties"]:
            self.check_sections(p, p["party"])
            self.assertTrue(p["pages"] and all(n > 0 for n in p["pages"]), p["party"])
            self.assertEqual(len(p["nominees"]), pl["list_size"][p["party"]], p["party"])
            self.assertEqual(sorted(n["rank"] for n in p["nominees"]), list(range(1, len(p["nominees"]) + 1)), p["party"])
            for n in p["nominees"]:
                self.check_person(n, f"{p['party']} {n['name']}")
        for e in pl["elected"]:
            (p,) = [p for p in j["parties"] if p["party"] == e["party"]]
            (n,) = [n for n in p["nominees"] if n["rank"] == e["rank"]]
            self.assertEqual(n["name"], e["name"], f"{e['party']} 第{e['rank']}名")

    def test_no_private_details(self):
        for name, j in all_files().items():
            for s in strings(j):
                for rx, what in PRIVATE:
                    self.assertIsNone(rx.search(s), f"{name}: {what} in {s[:80]}")

    def test_withheld_entries_are_exact_and_counted(self):
        seen = 0
        for name, j in all_files().items():
            recs = []
            if "tickets" in j:
                recs = j["tickets"]
            elif "parties" in j:
                recs = j["parties"]
            elif "districts" in j:
                recs = [c for d in j["districts"] for c in d["candidates"]]
            else:
                recs = j["lowland"]["candidates"] + j["highland"]["candidates"]
            for r in recs:
                texts = list(strings(r))
                for s in texts:
                    if "〔本項" in s:
                        self.assertEqual(s, WITHHELD, f"{name}: a withheld entry replaces the whole item")
                n = texts.count(WITHHELD)
                self.assertEqual(r.get("withheld", 0), n, f"{name} {r.get('name') or r.get('party')}")
                seen += n
        self.assertGreater(seen, 0)

    def test_flags_used_by_the_page_occur(self):
        files = all_files()
        recs = [c for n, j in files.items() if n.startswith("regional-") for d in j["districts"] for c in d["candidates"]]
        self.assertTrue(any(r.get("low_resolution") for r in recs), "low_resolution")
        self.assertTrue(any(r.get("omitted") for r in recs), "omitted")
        (hou,) = [c for d in files["regional-01.json"]["districts"] if d["number"] == 1 for c in d["candidates"] if c["number"] == 4]
        self.assertEqual(hou["name"], "侯漢廷")
        self.assertEqual(hou["experience"].count(WITHHELD), 2, "the smoke test expects 侯漢廷's two withheld items")


class Term11Tests(unittest.TestCase):
    def winners(self):
        w = [(c["name"], None) for r in L["regional"] for c in r["candidates"] if c["elected"]]
        w += [(c["name"], None) for k in ("lowland", "highland") for c in L[k]["candidates"] if c["elected"]]
        w += [(e["name"], e["party"]) for e in L["party_list"]["elected"]]
        return w

    def test_every_winner_is_a_member(self):
        w = self.winners()
        self.assertEqual(len(w), 113)
        for name, party in w:
            hits = [m for m in TERM if han(m["name"]) == han(name) and (party is None or m["party"] == party)]
            self.assertEqual(len(hits), 1, name)
            self.assertIs(hits[0]["elected_2024"], True, name)
        self.assertEqual(sum(1 for m in TERM if m.get("elected_2024") is True), 113)
        self.assertEqual(len({han(m["name"]) for m in TERM}), len(TERM), "Han names identify members")

    def test_later_members_are_listed_nominees_of_their_party(self):
        pl = load("party-list.json")
        elected = {(e["party"], han(e["name"])) for e in L["party_list"]["elected"]}
        later = [m for m in TERM if m.get("elected_2024") is not True]
        self.assertTrue(later)
        for m in later:
            self.assertEqual(m["area"], "全國不分區及僑居國外國民", m["name"])
            (p,) = [p for p in pl["parties"] if p["party"] == m["party"]]
            self.assertEqual(len([n for n in p["nominees"] if han(n["name"]) == han(m["name"])]), 1, m["name"])
            self.assertNotIn((m["party"], han(m["name"])), elected)
            self.assertGreater(m["onboard"], "2024-02-01")

    def test_member_records(self):
        for m in TERM:
            self.assertRegex(m["onboard"], r"^\d{4}-\d\d-\d\d$")
            self.assertTrue(m["page"].startswith("https://www.ly.gov.tw/"), m["name"])
            if m["left"]:
                self.assertRegex(m["leave_date"], r"^\d{4}-\d\d-\d\d$")
                self.assertTrue(m["leave_reason"], m["name"])
                self.assertGreaterEqual(m["leave_date"], m["onboard"])
            else:
                self.assertIsNone(m["leave_date"])


class MediaTests(unittest.TestCase):
    def test_seven_cec_presentations(self):
        p = MEDIA["presentations"]
        self.assertEqual(len(p), 7)
        self.assertEqual([x["date"] for x in p], sorted(x["date"] for x in p))
        for x in p:
            u = urlparse(x["video"])
            self.assertEqual((u.scheme, u.netloc, u.path), ("https", "www.youtube.com", "/watch"), x["video"])
            self.assertRegex(parse_qs(u.query)["v"][0], r"^[\w-]{11}$")
            self.assertIn(x["election"], ("president", "lowland", "highland", "party_list"))
            self.assertRegex(x["time"], r"^\d\d:\d\d$")
            self.assertTrue("2023-12-01" <= x["date"] < "2024-01-13", x["date"])
            self.assertTrue(x["title"] and x["broadcaster"])
        self.assertEqual(len({x["video"] for x in p}), 7)
        s = MEDIA["presentation_sources"]
        for k in ("schedule", "press_release", "media_index"):
            self.assertTrue(s[k].startswith("https://2024.cec.gov.tw/"), k)
        self.assertIn("區域立委", s["notice"])
        self.assertIn("尚未收錄", s["notice"])
        self.assertEqual(MEDIA["audio_gazettes"]["status"], "尚未取得")

    def test_referendum_statement(self):
        r = MEDIA["referendum"]
        self.assertIs(r["held"], False)
        self.assertEqual(r["statement"], "113年1月13日未舉行全國性公民投票。")
        self.assertTrue(r["law"].startswith("https://law.moj.gov.tw/") and "lnndate=20190621" in r["law"])
        self.assertTrue(r["cec_list"].startswith("https://db.cec.gov.tw/"))
        self.assertIn("第23條", r["basis"])
        page = (ROOT / "history-2024.html").read_text()
        # The intro follows 「投票日：2024年1月13日」, so it says 「同日」 rather than repeat the date in the other calendar.
        self.assertIn("同日未舉行全國性公民投票。", page, "the page intro carries the statement")


if __name__ == "__main__":
    unittest.main()
