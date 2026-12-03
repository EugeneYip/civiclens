"""scripts/restore.js returns a reload or back/forward to the same place on the reader pages, whose content arrives late."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGES = {"results.html": "results.js", "districts.html": "districts.js", "gazettes.html": "reader.js", "history-2024.html": "history.js"}


class RestoreLoadingTests(unittest.TestCase):
    def test_loaded_after_phrase_and_before_the_page_script(self):
        # Deferred scripts run in order: restore.js must observe the page before the page's own script draws it.
        for name, own in PAGES.items():
            head = (ROOT / name).read_text()
            tags = re.findall(r"<script\b[^>]*\bsrc=\"([^\"]+)\"[^>]*>", head)
            names = [t.split("/")[-1].split("?")[0] for t in tags]
            self.assertIn("restore.js", names, name)
            self.assertLess(names.index("phrase.js"), names.index("restore.js"), name)
            self.assertLess(names.index("restore.js"), names.index(own), name)
            tag = re.search(r"<script\b[^>]*restore\.js[^>]*>", head).group(0)
            self.assertIn("defer", tag, name)

    def test_cache_tag_is_the_same_everywhere(self):
        tags = {re.search(r"restore\.js\?v=(\d+)", (ROOT / name).read_text()).group(1) for name in PAGES}
        self.assertEqual(len(tags), 1, tags)

    def test_home_page_keeps_its_own_version(self):
        # The home page restores in scripts/app.js (window.civiclensRestoring is read by explorer.js); two would fight.
        self.assertNotIn("restore.js", (ROOT / "index.html").read_text())
        self.assertIn("civiclens-pos:", (ROOT / "scripts/app.js").read_text())

    def test_same_key_and_flag_as_the_home_page(self):
        source = (ROOT / "scripts/restore.js").read_text()
        self.assertIn('"civiclens-pos:"+location.pathname+location.search', source)
        self.assertIn("window.civiclensRestoring=saved", source)
        self.assertIn('history.scrollRestoration="manual"', source)

    def test_2024_page_holds_and_does_not_jump_while_restoring(self):
        # The 2024 page's reserved heights cannot match mid-page, so a reload into it is held like a #fragment entry,
        # and its own scroll to a #fragment or a county gives way to the restored position.
        page = (ROOT / "history-2024.html").read_text()
        self.assertIn('sessionStorage.getItem("civiclens-pos:"+location.pathname+location.search)', page)
        self.assertIn("location.hash.length>1||back", page)
        script = (ROOT / "scripts/history.js").read_text()
        self.assertIn("const still=!moved&&!window.civiclensRestoring;", script)


if __name__ == "__main__":
    unittest.main()
