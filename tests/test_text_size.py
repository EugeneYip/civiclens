"""Readers' own text sizes (a minimum font size, a larger font scale, page zoom) do not split words or stack lines (V0.1.177)."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return (ROOT / path).read_text()


class TextSizeTests(unittest.TestCase):
    def test_reader_header_shrinks_to_whole_words(self):
        css = read("assets/reader.css")
        # The title and links shrink to their longest word, not to nothing (中選｜會 at a 20px minimum font size), and the
        # row wraps when even that does not fit; the links reach their full width before the title grows.
        self.assertIn("header{display:flex;flex-wrap:wrap;", css)
        self.assertIn("header strong{flex:1 1 0;", css)
        self.assertIn("header a:not(.back){flex:1000 1 0;max-width:max-content;", css)
        self.assertNotRegex(css, r"header (strong|a:not\(\.back\))\{min-width:0")
        # Flex links are left alone by scripts/phrase.js and would otherwise break between any two characters.
        self.assertIn("html.phrase header a:not(.back){word-break:keep-all}", css)
        self.assertIn(".hd-end{display:flex;align-items:center;justify-content:flex-end;gap:10px;flex:1000 1 0;max-width:max-content", read("assets/history.css"))
        self.assertIn('<span>選舉資料庫 ↗</span></a>', read("history-2024.html"))

    def test_wrapping_links_have_relative_line_heights(self):
        # A fixed 20px line height set the lines of a wrapped link on top of each other at a 20px minimum font size.
        css = read("scripts/style.css")
        for rule in (".ref-links a{", ".profile-fields a,.explorer-links a{", ".t11-law .small a{", ".compare-card a{"):
            body = css[css.index(rule):css.index("}", css.index(rule))]
            self.assertNotRegex(body, r"line-height:\d+px", rule)

    def test_flex_link_titles_sit_in_one_span(self):
        # Flex links (44px targets) are left alone by scripts/phrase.js; their titles sit in one span so they break between words.
        self.assertIn("""noreferrer"><span>'+E(s['title'])+'\\u00a0↗</span></a></li>'""", read("scripts/build.py"))
        results = read("results.html")
        self.assertIn("<span>113年總統副總統及立法委員選舉紀錄 →</span></a>", results)
        self.assertIn('<span class="pw">總統副總統</span><span class="pw">及立法委員</span>', results)
        self.assertIn('"總統副總統","及立法委員","選舉："', read("scripts/results.js"))
        self.assertIn("<span>候選人政見全文（本站轉錄）→</span></a>", read("gazettes.html"))
        page = read("404.html")
        self.assertIn('<a href="/history-2024.html"><span>113年（2024）選舉紀錄</span></a>', page)
        # The note under each link is styled through a child selector, not the span inside the link.
        self.assertIn(".nf-links li>span{display:block", read("assets/reader.css"))
        self.assertNotIn(".nf-links span{", read("assets/reader.css"))
        self.assertIn("more.append(el('span',null,'主文與說明 ↓'))", read("scripts/app.js"))

    def test_phrase_keeps_office_names_and_splits_long_party_name(self):
        js = read("scripts/phrase.js")
        self.assertIn('new Map([["中國國民黨",["中國","國民黨"]]])', js)
        glue = re.search(r"const GLUE=/(.+?)/g;", js).group(1)
        pattern = re.compile(glue)
        for name in ("縣（市）長", "村（里）長", "鄉（鎮、市）長", "縣（市）議員"):
            self.assertTrue(pattern.search(name), name)
        # Years and longer notes in brackets are not glued (113年（2024）總統 still breaks after the bracket).
        for text in ("113年（2024）總統", "政見全文（本站轉錄）候選"):
            self.assertFalse(pattern.search(text), text)

    def test_narrow_and_large_text_layouts(self):
        css = read("scripts/style.css")
        self.assertIn("nav a{display:grid;place-items:center;min-height:44px;min-width:44px;padding:0 8px;text-decoration:none;font-size:.875rem;font-weight:650;white-space:nowrap}", css)
        self.assertIn(".cs-p{flex:1;min-width:0;overflow-wrap:break-word}", css)
        self.assertIn(".cs-body{container-type:inline-size}.cs-body>.cs-bar{margin-top:0}@container (max-width:17.5em){.cs-list{grid-template-columns:minmax(0,1fr)}}", css)
        self.assertIn(".explorer-nav{grid-template-columns:repeat(auto-fit,minmax(min(100%,3.6em),1fr))}", css)
        narrow = css[css.index("@media(max-width:240px){.sectionhead"):]
        narrow = narrow[:narrow.index("}}") + 2]
        for rule in (".county-grid{grid-template-columns:repeat(3,minmax(0,1fr))}", ".source{flex-wrap:wrap}",
                     # The candidate row: the number above the photo, 比較 on its own line (the name column was 4px wide).
                     ".person-open{flex-basis:100%;display:grid;grid-template-columns:auto minmax(0,1fr) auto;",
                     ".person-open>.portrait-slot{grid-column:1;grid-row:2}"):
            self.assertIn(rule, narrow)
        self.assertIn(".county-panel #clear-county{width:44px;flex:none;", css)
        self.assertIn("@media(max-width:240px){[data-theme-choice]{flex-wrap:wrap}", read("assets/reader.css"))
        # The vote count stays with its unit (「票」 alone on the last line at 195px).
        self.assertIn("""f"{t['votes']:,}"+'\\u00a0票</span>""", read("scripts/build.py"))

    def test_home_fits_a_phone_at_200_percent_zoom(self):
        # At 195px the legislator table needs about 200px: it scrolls in its own box, which takes the table's margins so the
        # layout is unchanged where the table fits; scripts/app.js drops the box's tab stop when it does not scroll.
        css = read("scripts/style.css")
        self.assertIn(".t11-wrap{position:relative;overflow-x:auto;margin:4px -5px -5px;padding:0 5px 5px}", css)
        self.assertIn(".t11-table{min-width:0;margin:0;", css)
        index = read("index.html")
        self.assertIn('<div class="t11-wrap" tabindex="0" role="region" aria-label="現任區域立委經標示當選縣市長，可橫向捲動"><table class="t11-table">', index)
        self.assertIn(".tablewrap[role=region],.t11-wrap[role=region]", read("scripts/app.js"))
        # The announcement number breaks after the issuing office's word, nowhere else.
        self.assertIn('<span class="nw">（中選務字</span><span class="nw">第1153150284號）</span>', index)
        # Section links are flex boxes: their text sits in one span and wraps only below 240px.
        self.assertIn('<a class="reader-link" href="results.html"><span>完整結果（含議員） →</span></a>', index)
        self.assertIn('<a class="reader-link" href="history-2024.html"><span>完整紀錄 →</span></a>', index)
        self.assertIn("link.replaceChildren(el('span',null,", read("scripts/app.js"))
        self.assertIn("@media(max-width:240px){.sectionhead{flex-wrap:wrap}.reader-link{white-space:normal}", css)


if __name__ == "__main__":
    unittest.main()
