"""The home page summarises both elections from the data files, rendered by scripts/build.py (no fetch)."""
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGE = (ROOT / "index.html").read_text()
H = json.loads((ROOT / "data/history-2024.json").read_text())
S = json.loads((ROOT / "data/term11-status.json").read_text())
M = json.loads((ROOT / "data/results-map.json").read_text())
R = json.loads((ROOT / "data/referendum-result.json").read_text())


def section(sid):
    m = re.search(r'<section id="' + sid + r'"[^>]*>(.*?)</section>', PAGE, re.S)
    assert m, sid
    return m.group(1)


def text(html):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html))


class HomeHistoryTests(unittest.TestCase):
    def test_order_of_sections(self):
        ids = re.findall(r'<section id="([a-z0-9-]+)"', PAGE)
        self.assertEqual(ids[:4], ["overview", "results", "y2024", "directory"])
        self.assertNotIn('class="history-card"', PAGE)
        nav = re.search(r'<nav aria-label="主要導覽">(.*?)</nav>', PAGE).group(1)
        self.assertEqual(re.findall(r'href="#([a-z0-9-]+)"', nav), ["results", "y2024", "directory", "referendum", "statistics", "sources"])
        for sid in re.findall(r'href="#([a-z0-9-]+)"', nav):
            self.assertIn('id="' + sid + '"', PAGE)

    def test_overview_cards(self):
        ov = section("overview")
        self.assertEqual(ov.count('class="ov-card"'), 2)
        cards = re.findall(r'<article class="ov-card".*?</article>', ov, re.S)
        c26, c24 = (text(c) for c in cards)  # most recent first
        self.assertIn("115年地方公職人員選舉暨公投第22案", c26)
        self.assertIn("2026年11月28日", c26)
        n = {}
        for c in M["counties"]:
            n[c["leader"]["party"]] = n.get(c["leader"]["party"], 0) + 1
        self.assertEqual(n, {"中國國民黨": 11, "民主進步黨": 10, "無": 1})
        for party, k in n.items():
            self.assertIn(("無推薦政黨" if party == "無" else party) + " " + str(k), c26)
        self.assertIn("縣市長 22 席", c26)
        self.assertIn(f'{M["council"]["seats"]:,} 席・{M["council"]["races"]} 個選區', c26)
        self.assertIn("全部 941 席當選", c26)
        self.assertEqual(22 + M["council"]["seats"], 941)
        self.assertIn("通過", c26)
        self.assertIn(f'同意 {R["agree"] / R["valid"] * 100:.2f}%', c26)
        self.assertIn('href="results.html"', cards[0])
        self.assertIn('href="#results"', cards[0])
        self.assertIn("113年總統副總統及立法委員選舉", c24)
        self.assertIn("2024年1月13日", c24)
        self.assertIn("賴清德・蕭美琴（民主進步黨）當選｜得票率 40.05%", c24)
        self.assertIn("立法委員 113 席", c24)
        for party, seats in [("中國國民黨", 52), ("民主進步黨", 51), ("台灣民眾黨", 8), ("無推薦政黨", 2)]:
            self.assertIn(f"{party} {seats}", c24)
        self.assertIn('href="history-2024.html"', cards[1])

    def test_2024_block(self):
        y = section("y2024")
        t = text(y)
        self.assertIn("113年總統副總統及立法委員選舉結果", t)
        for k in H["president"]["national"]["tickets"]:
            self.assertIn(f'{k["number"]}號{k["president"]}・{k["vice"]}', t)
            self.assertIn(f'{k["votes"]:,} 票', t)
            self.assertIn(f'{k["percent"]:.2f}%', t)
        self.assertEqual(y.count('class="elected-tag"'), 1)
        self.assertIn("投票率 71.86%", t)
        for r in H["legislators"]["composition"]:
            self.assertIn(f'{r["total"]} 席區域 {r["regional"]}・原住民 {r["indigenous"]}・不分區 {r["party_list"]}', t)
        self.assertEqual(y.count('<div class="cs-bar" aria-hidden="true">'), 1)
        # 11th Legislative Yuan today
        self.assertIn("中國國民黨 52 席、民主進步黨 51 席、台灣民眾黨 8 席、無黨籍 2 席，與 2024 年選舉結果相同", t)
        # V0.1.167: the parties are 立法院 membership, and 無黨籍 is tied to the 無推薦政黨 shown just above it
        self.assertIn("現有 113 席依立法院資料之黨籍：", t)
        self.assertIn("與 2024 年選舉結果相同（無黨籍於選舉結果為「無推薦政黨」）。", t)
        self.assertIn("全國不分區立委 10 位離職、10 位依政黨登記名單遞補", t)
        rows = re.findall(r'<tr><th scope="row" class="t11-n">(.*?)</th><td>(.*?)</td><td><a href="([^"]+)"[^>]*>(.*?)<span', y)
        self.assertEqual([(a, b, c, d) for a, b, c, d in rows], [(e["name"], e["ly_area"], e["source"], e["office"]) for e in S["elected_2026"]])
        self.assertEqual(len(rows), 8)
        self.assertIn("如其立委職務出缺，依公職人員選舉罷免法第73條，區域立委應於出缺之日起三個月內完成補選；所遺任期不足一年時不予補選。補選日期以中選會公告為準，本站將於公告後更新。", t)
        self.assertIn(S["law"]["text"], t)
        self.assertIn(S["law"]["name"], t)
        self.assertIn('href="' + S["law"]["url"].replace("&", "&amp;") + '"', y)
        # no predicted by-election date and no claim that a seat is vacant
        self.assertEqual(S["by_elections"], [])
        self.assertNotRegex(t, r"補選(投票)?日[為是]|已出缺|出缺之日為")
        for anchor in ["president", "regional", "indigenous", "party-list", "term11"]:
            self.assertIn(f'href="history-2024.html#{anchor}"', y)

    def test_candidate_entries(self):
        d = section("directory")
        self.assertIn("候選人與政見（歷史資料）", d)
        self.assertEqual(d.count('class="dir-tile'), 2)
        self.assertIn('id="explorer"', d)
        for anchor in ["president", "regional", "party-list"]:
            self.assertIn(f'href="history-2024.html#{anchor}"', d)
        self.assertIn("政見、學歷、經歷", d)

    def test_static_and_shared_with_the_count_rules(self):
        # rendered at build time: nothing left to fill in, and the statistics table keeps its own row headers
        for ph in ["<!--OVERVIEW-->", "<!--Y2024-->", "<!--DIR_PICK-->"]:
            self.assertNotIn(ph, PAGE)
        self.assertEqual(PAGE.count('<tr><th scope="row">'), 10)


if __name__ == "__main__":
    unittest.main()
