"""Check 2024 bulletin transcriptions against the PDF text layers (pdfium and poppler).

Forward check: every transcribed string (學歷, 經歷, headline, 政見 items) must appear in the text layer of its page after
normalisation, unless the block is an image (image_policy true, 政見 only). Reverse check: runs of 8 or more CJK characters
that the text layer has on a page but that no transcription for that page covers and that are not bulletin boilerplate are
listed as possible omissions, for visual review.

Usage: python3 -I scripts/transcription/check_text_layer_2024.py PDF_ROOT REVIEW_DIR [TAG ...]
PDF_ROOT is the extracted 113/ folder of the CEC archive 113選舉公報.zip; REVIEW_DIR holds T*.json transcriptions.
"""
import json, re, subprocess, sys, unicodedata
from pathlib import Path
import pypdfium2 as pdfium

ROOT = Path(sys.argv[1]); REVIEW = Path(sys.argv[2]); TAGS = set(sys.argv[3:])


def norm(s):
    s = unicodedata.normalize("NFKC", s or "")
    s = s.replace("臺", "台")  # the text layer and the print may differ only in this variant for matching purposes
    return re.sub(r"[\s　·．・•‧、，,。.:：;；!！?？「」『』（）()\-—–~〜…'\"“”‘’/／\[\]【】《》〈〉<>|＋+＝=＊*#]", "", s)


_cache = {}


def page_text(pdf, page):
    key = (pdf, page)
    if key not in _cache:
        doc = pdfium.PdfDocument(str(ROOT / pdf))
        a = doc[page - 1].get_textpage().get_text_range()
        b = subprocess.run(["pdftotext", "-f", str(page), "-l", str(page), str(ROOT / pdf), "-"], capture_output=True, text=True).stdout
        _cache[key] = (norm(a), norm(b), a)
    return _cache[key]


BOIL = re.compile(r"號次|學歷|經歷|基本資料|推薦|政黨|選舉|投票|選舉人|罷免法|第11屆|第16任|委員會|圈選|國民身分證|印章|有期徒刑|罰金|選舉票|投票所|候選人|政見|出生|性別|中華民國|里|區")


def strings(rec):
    out = []
    for f in ("education", "experience"):
        for x in rec.get(f) or []:
            out.append((f, x))
    for n in rec.get("nominees") or []:
        for f in ("education", "experience"):
            for x in n.get(f) or []:
                out.append(("nominee " + f, x))
    if rec.get("headline"):
        out.append(("headline", rec["headline"]))
    for s in rec.get("sections") or []:
        for h in (s.get("heading"), s.get("group")):
            if h:
                out.append(("headline", h))
        for i in s.get("items") or []:
            out.append(("policy", i["text"]))
    return out


report = {}
covered = {}
for f in sorted(REVIEW.glob("T*.json")):
    tag = f.stem
    if TAGS and tag not in TAGS:
        continue
    d = json.loads(f.read_text())
    for rid, rec in d["records"].items():
        pages = rec.get("pages") or [rec.get("page")]
        pdf = rec["pdf"]
        texts = [page_text(pdf, p) for p in pages if p]
        miss = []
        for kind, s in strings(rec):
            if kind in ("policy", "headline") and rec.get("image_policy"):
                continue
            n = norm(s)
            if not n:
                continue
            if not any(n in a or n in b for a, b, _ in texts):
                miss.append((kind, s))
        for p in pages:
            covered.setdefault((pdf, p), []).extend(norm(s) for _, s in strings(rec))
        if miss:
            report[rid] = {"tag": tag, "name": rec.get("name") or rec.get("party"), "missing": miss}

print(json.dumps({"forward_misses": report}, ensure_ascii=False, indent=1))
rev = {}
for (pdf, p), cov in covered.items():
    _, _, raw = page_text(pdf, p)
    blob = "\n".join(cov)
    runs = set(re.findall(r"[一-鿿]{8,}", unicodedata.normalize("NFKC", raw)))
    left = sorted(r for r in runs if norm(r) not in blob and not BOIL.search(r))
    if left:
        rev[f"{pdf}#p{p}"] = left
print(json.dumps({"reverse_unmatched_runs": rev}, ensure_ascii=False, indent=1))
