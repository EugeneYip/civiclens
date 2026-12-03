"""Text sizes follow the reader's browser font size setting (V0.1.178).

Every text size is in rem, which is 16px at the browser's default, so the layout at that default is unchanged while a
reader who chose a larger default (Chrome or Firefox: Large 20px, Very large 24px) gets larger text. Only the text
inside SVG maps and charts keeps px, which there are map units scaled with the drawing.
"""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SHEETS = ["scripts/style.css", "assets/reader.css", "assets/history.css"]
SVG_TEXT = re.compile(r"\.(cm-label|rm-inset-label|pm-inset-label|hemi)")


def rules(css):
    for m in re.finditer(r"([^{}]*)\{([^{}]*)\}", css):
        yield m.group(1).split("*/")[-1].strip(), m.group(2)


class FontUnitTests(unittest.TestCase):
    def test_text_sizes_are_rem_outside_svg(self):
        for name in SHEETS:
            css = (ROOT / name).read_text()
            for sel, decls in rules(css):
                if SVG_TEXT.search(sel):
                    continue
                self.assertNotRegex(decls, r"font-size:[^;}]*\d px".replace(" ", ""), name + " " + sel)
                self.assertNotRegex(decls, r"\bfont:\s*[\d.]+px", name + " " + sel)
                self.assertNotRegex(decls, r"line-height:[\d.]+px", name + " " + sel)

    def test_base_size_follows_the_browser(self):
        self.assertIn("font:1rem/1.5 system-ui", (ROOT / "scripts/style.css").read_text())
        self.assertIn("font:1rem/1.5 system-ui", (ROOT / "assets/reader.css").read_text())
        for name in SHEETS:
            self.assertNotRegex((ROOT / name).read_text(), r"(^|[}\s])(html|:root)\{[^}]*font-size", name)
        # Text sized from scripts uses rem as well.
        for path in (ROOT / "scripts").glob("*.js"):
            self.assertNotRegex(path.read_text(), r"\.style\.fontSize\s*=\s*[\"'][\d.]+px", path.name)

    def test_svg_text_keeps_map_units(self):
        css = (ROOT / "assets/reader.css").read_text()
        self.assertIn(".cm-label{font-size:11px;", css)
        for name in ("scripts/style.css", "assets/history.css"):
            self.assertIn("font-size:min(12px,calc(11px / var(--k,1)))", (ROOT / name).read_text())


if __name__ == "__main__":
    unittest.main()
