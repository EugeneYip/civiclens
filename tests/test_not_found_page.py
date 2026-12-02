"""The custom 404 page (served by GitHub Pages at any missing address) links only to pages that exist."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGE = (ROOT / "404.html").read_text()


class NotFoundPageTests(unittest.TestCase):
    def test_root_relative_assets_and_links(self):
        # GitHub Pages serves 404.html at the missing path itself, so relative URLs would break under /a/b/.
        for url in re.findall(r'(?:href|src)="([^"#]+)"', PAGE):
            if url.startswith("https://"):
                continue
            self.assertTrue(url.startswith("/"), url)
            path = url.split("?")[0].lstrip("/") or "index.html"
            self.assertTrue((ROOT / path).exists(), url)

    def test_lists_every_page(self):
        for page in ["/", "/results.html", "/districts.html", "/gazettes.html", "/history-2024.html"]:
            self.assertIn(f'<a href="{page}">', PAGE)
        self.assertIn('<meta name="robots" content="noindex">', PAGE)
        self.assertIn("<h1>找不到此頁面</h1>", PAGE)

    def test_cache_tag_matches_other_pages(self):
        tag = re.search(r'reader\.css\?v=(\d+)', (ROOT / "results.html").read_text()).group(1)
        self.assertIn(f"/assets/reader.css?v={tag}", PAGE)


if __name__ == "__main__":
    unittest.main()
