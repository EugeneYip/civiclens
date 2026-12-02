"""Dates shown to readers use the 「2026年11月27日」 form, not ISO 「2026-11-27」.

Data files keep ISO dates; the page code converts them (build.py for the referendum sources, zhDate in
explorer.js for video dates and in results.js for the prior-term note)."""
import json, re, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ISO_IN_TEXT = re.compile(r"（\d{4}-\d{2}-\d{2}")


class DisplayDates(unittest.TestCase):
    def test_referendum_sources_date(self):
        html = (ROOT / "index.html").read_text(encoding="utf8")
        self.assertIn("資料來源（2026年11月27日核對）", html)
        self.assertIsNone(ISO_IN_TEXT.search(html), "no parenthesised ISO date in the home page text")

    def test_scripts_convert_iso_dates(self):
        exp = (ROOT / "scripts/explorer.js").read_text(encoding="utf8")
        res = (ROOT / "scripts/results.js").read_text(encoding="utf8")
        self.assertIn("zhDate(v.date)", exp)
        self.assertIn("zhDate(x.vote_date)", res)

    def test_media_notice_date(self):
        d = json.loads((ROOT / "data/history-2024-media.json").read_text(encoding="utf8"))
        notice = d["audio_gazettes"]["notice"]
        self.assertIn("2026年11月30日檢查為 404", notice)
        self.assertIsNone(re.search(r"\d{4}-\d{2}-\d{2}", notice))


if __name__ == "__main__":
    unittest.main()
