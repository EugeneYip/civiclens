"""scripts/phrase.js segments the text before the first paint, so its line breaks do not move the page afterwards."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
READER_PAGES = ["results.html", "districts.html", "gazettes.html", "history-2024.html", "404.html"]


class PhraseLoadingTests(unittest.TestCase):
    def test_reader_pages_block_rendering_on_phrase(self):
        # In <head>, deferred and render-blocking, and the first of the deferred scripts, so the first paint waits
        # for it but not for the page's own script.
        for name in READER_PAGES:
            page = (ROOT / name).read_text()
            head = page[: page.index("</head>")]
            scripts = re.findall(r"<script\b[^>]*\bsrc=\"([^\"]+)\"[^>]*>", head)
            tags = re.findall(r"<script\b[^>]*\bsrc=\"[^\"]+\"[^>]*>", head)
            phrase = [t for t in tags if "phrase.js" in t]
            self.assertEqual(len(phrase), 1, name)
            self.assertIn("defer", phrase[0], name)
            self.assertIn('blocking="render"', phrase[0], name)
            deferred = [s for s, t in zip(scripts, tags) if "defer" in t]
            self.assertIn("phrase.js", deferred[0], name)

    def test_cache_tag_is_the_same_everywhere(self):
        tags = {re.search(r"phrase\.js\?v=(\d+)", (ROOT / name).read_text()).group(1) for name in READER_PAGES}
        self.assertEqual(len(tags), 1, tags)

    def test_starts_without_waiting_for_dom_content_loaded(self):
        # The home page runs phrase.js inline at the end of <body>; waiting for DOMContentLoaded there meant waiting
        # for the deferred explorer.js, and the page could be drawn before the text was segmented.
        source = (ROOT / "scripts/phrase.js").read_text()
        self.assertIn('if(document.body)start();else document.addEventListener("DOMContentLoaded",start);', source)
        home = (ROOT / "index.html").read_text()
        self.assertIn('if(document.body)start();else document.addEventListener("DOMContentLoaded",start);', home)
        self.assertGreater(home.index("if(document.body)start()"), home.index("<body"))


if __name__ == "__main__":
    unittest.main()
