"""Rows of data use the .seps list rather than a joined 「 · 」 or 「｜」, and scroll boxes contain their hidden text."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ["app.js", "explorer.js", "results.js", "districts.js", "history.js", "reader.js"]


class SeparatorTests(unittest.TestCase):
    def test_no_joined_separators(self):
        # A separator joined into the text can end up alone at the start or end of a wrapped line (AGENTS.md section 7);
        # the candidate facts line 「男 · 1958 年生」 was the last one (V0.1.176).
        for name in SCRIPTS:
            source = (ROOT / "scripts" / name).read_text()
            found = re.findall(r'join\(\s*["\'](?: ?[·｜・] ?)["\']\s*\)', source)
            self.assertEqual(found, [], name)

    def test_facts_line_is_a_seps_list(self):
        source = (ROOT / "scripts/explorer.js").read_text()
        self.assertIn('"person-facts seps"', source)
        # The year stays with 年生 (「1958｜年生」 split in a narrow compare card).
        self.assertIn('x.birth_year+"\\u00a0年生"', source)

    def test_scroll_boxes_contain_hidden_text(self):
        # Visually hidden text in a cell is positioned absolutely; a scroll box that is not positioned let a cell
        # scrolled out of a wide table widen the whole page (2024 page, 280px with WCAG text spacing).
        self.assertIn(".result-table-wrap{position:relative;overflow-x:auto", (ROOT / "assets/reader.css").read_text())
        self.assertIn(".tablewrap{position:relative;overflow-x:auto", (ROOT / "scripts/style.css").read_text())


if __name__ == "__main__":
    unittest.main()
