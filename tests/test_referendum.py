import json, math, re, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class ReferendumTests(unittest.TestCase):
    def setUp(self):
        self.r = json.loads((ROOT / "data/referendum.json").read_text())

    def test_question_and_case(self):
        self.assertEqual(self.r["case"], 22)
        self.assertEqual(self.r["question"], "你是否支持政府使用「核電」振興經濟，以廢除「非核家園」的能源政策？")
        self.assertEqual(self.r["proposer"]["body"], "立法院")

    def test_threshold_matches_official_electorate(self):
        electors = json.loads((ROOT / "data/electors.json").read_text())
        n = electors["totals"][electors["labels"].index("全國性公投第22案")]
        self.assertEqual(self.r["electorate"]["count"], n)
        self.assertEqual(self.r["threshold"]["votes_needed"], math.ceil(n / 4))
        self.assertIn("四分之一以上", self.r["threshold"]["text"])

    def test_reason_is_clean(self):
        paras = self.r["reason"]["paragraphs"]
        self.assertGreaterEqual(len(paras), 20)
        for p in paras:
            self.assertIn(p["kind"], ("heading", "item", "para"))
            self.assertIsNone(re.search(r"[。：」]\d$", p["text"]), p["text"][-20:])  # no stray page numbers
        self.assertTrue(paras[-1]["text"].startswith("綜上，"))

    def test_hearings_match_official_videos(self):
        media = json.loads((ROOT / "data/election-media.json").read_text())["national_videos"]
        h = self.r["hearings"]
        self.assertEqual([x["no"] for x in h], [1, 2, 3, 4, 5])
        self.assertEqual([x["video"] for x in h], [v["video"] for v in media])
        for x in h:
            self.assertRegex(x["video"], r"^[A-Za-z0-9_-]{11}$")
            self.assertTrue(x["pro"] and x["con"] and x["host"])

    def test_voting_notes_follow_gazette(self):
        self.assertIn("投票當日，戶政事務所不受理換補發國民身分證", self.r["bring"])
        notes = self.r["notes"]
        self.assertEqual(len(notes), 4)
        self.assertIn("公民投票法第43條", notes[2]["text"])
        self.assertEqual(len(notes[2]["items"]), 3)
        self.assertTrue(notes[3].endswith("依公民投票法第41條規定，處1年以下有期徒刑、拘役或科新臺幣1萬5千元以下罰金。"))
        self.assertEqual([p["law"] for p in self.r["penalties"]], ["公民投票法第42條", "公民投票法第44條", "刑法第143條"])
        self.assertEqual(len(self.r["invalid"]), 9)

    def test_live_count_is_consistent(self):
        f = ROOT / "data/referendum-result.json"
        if not f.exists():
            self.skipTest("no official count yet")
        r = json.loads(f.read_text())
        self.assertRegex(r["source"], r"^https://vote\.cec\.gov\.tw/2026-ref/")
        self.assertEqual(r["agree"] + r["disagree"], r["valid"])
        self.assertEqual(r["valid"] + r["invalid"], r["ballots"])
        self.assertEqual(r["electorate"], self.r["electorate"]["count"])
        self.assertEqual(r["votes_needed"], self.r["threshold"]["votes_needed"])
        self.assertLessEqual(r["stations"]["reported"], r["stations"]["total"])
        self.assertLessEqual(r["ballots"], r["electorate_reported"])
        self.assertEqual("meets_threshold" in r, r["status"] == "complete")
        self.assertEqual(r["status"] == "complete", r["stations"]["reported"] == r["stations"]["total"])
        if "cec_result" in r:  # the CEC's own verdict must agree with the Art. 29 computation
            self.assertIn(r["cec_result"], ("通過", "不通過"))
            self.assertEqual(r["cec_result"] == "通過", r["meets_threshold"])

    def test_threshold_paragraphs_and_hearing_times(self):
        # V0.1.167: the failing rule is 第29條第2項 (it cites 「前項」), labelled apart from 第1項; times are 24-hour.
        page = (ROOT / "index.html").read_text()
        t = self.r["threshold"]
        self.assertEqual((t["law"], t["fail_law"]), ("公民投票法第29條第1項", "同條第2項"))
        self.assertIn("有效同意票數多於不同意票", t["text"])
        self.assertTrue(t["fail_text"].startswith("有效同意票未多於不同意票") and "前項" in t["fail_text"])
        self.assertIn("<strong>" + t["law"] + "</strong>：" + t["text"] + "<strong>" + t["fail_law"] + "</strong>：" + t["fail_text"], page)
        self.assertIn("本案由立法院提出，公報未載政府機關意見書；正反雙方意見見「正反方意見發表會」。", page)
        for h in self.r["hearings"]:
            self.assertRegex(h["date"], r"^\d{1,2}月\d{1,2}日（星期[一二三四五六日]）\d\d:\d\d$")

    def test_count_source_mentions_the_correction(self):
        # V0.1.167: the 計票網站 card must not say nothing changed after 11/29, since 臺北市長 was corrected on 12/2.
        e = json.loads((ROOT / "data/election.json").read_text())
        s = next(x for x in e["sources"] if x["id"] == "CEC-06")
        self.assertIn("臺北市長得票已於 12/2 依中選會選舉資料庫正式結果更正", s["description"])
        self.assertIn('<span class="tag">11/24、11/29、12/2 查核</span>', (ROOT / "index.html").read_text())

    def test_sources_are_official(self):
        for s in self.r["sources"]:
            self.assertRegex(s["url"], r"^https://(web\.cec\.gov\.tw|bulletin\.cec\.gov\.tw|law\.moj\.gov\.tw)/")


if __name__ == "__main__":
    unittest.main()
