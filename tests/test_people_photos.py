"""Checks for data/people-2024-photos.json and the photo files of the 2024 history page."""
import json
import struct
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
D = json.loads((ROOT / "data/people-2024-photos.json").read_text())


class PeoplePhotoTests(unittest.TestCase):
    def test_every_photo_is_credited_and_present(self):
        names = {p["person"] for p in D["photos"]}
        self.assertEqual(names, {"賴清德", "蕭美琴", "柯文哲", "吳欣盈", "侯友宜", "趙少康", "朱立倫"})
        for p in D["photos"]:
            self.assertTrue(p["commons_page"].startswith("https://commons.wikimedia.org/wiki/File:"), p["person"])
            self.assertTrue(p["author"] and p["license"], p["person"])
            f = ROOT / p["file"]
            self.assertTrue(f.exists(), p["file"])
            raw = f.read_bytes()
            self.assertEqual(raw[:4], b"RIFF"); self.assertEqual(raw[8:12], b"WEBP")
            self.assertLess(len(raw), 20000, p["file"])

    def test_share_alike_photo_names_its_licence(self):
        sa = [p for p in D["photos"] if "SA" in p["license"]]
        for p in sa:
            self.assertTrue(p.get("license_url"), p["person"])


if __name__ == "__main__":
    unittest.main()
