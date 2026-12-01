"""Build data/bulletins-2024/ from the CEC 2024 election bulletins (選舉公報).

Sources (official CEC open data, 政府資料開放授權條款):
  - https://data.cec.gov.tw/113年選舉公報/113選舉公報.zip : the 77 bulletin PDFs (president, 73 regional, two indigenous,
    party list). Their 政見 are transcribed word for word by the batch workflow in docs/playbook/transcription-prompt.md;
    the transcriptions (T00–T16 JSON, not committed) are merged here under the rules below.
  - https://data.cec.gov.tw/第16任總統副總統選舉選舉公報/bulletin.csv : the CEC's structured 學歷 and 經歷 of the six
    presidential and vice-presidential candidates.

Usage: python3 -I scripts/import_bulletins_2024.py --archive ZIP --csv CSV --review DIR [--urls JSON] [--check]
Birth dates, birthplaces, gender and photos are not taken. Every record is matched to data/history-2024.json by
election, district, 號次 and full name; party-list nominee counts must equal the registered list sizes and the elected
names must sit at their ranks. The merge stops on ID-like strings, phone numbers, e-mail addresses, web addresses or
unreadable-character marks that no rule below accounts for.
"""
import argparse, csv, hashlib, io, json, re, sys, urllib.parse, zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
OUT = REPO / "data/bulletins-2024"
ARCHIVE_URL = "https://data.cec.gov.tw/" + urllib.parse.quote("113年選舉公報/113選舉公報.zip")
CSV_URL = "https://data.cec.gov.tw/" + urllib.parse.quote("第16任總統副總統選舉選舉公報/bulletin.csv")
LICENCE = {"name": "政府資料開放授權條款－第1版", "url": "https://data.gov.tw/license"}
VERSION = "0.1.110"

# Per-record rules, filled in during review. Keys are record ids (R-<county>-<district>-<number>, LL-n, HL-n, PL-n, P-n).
DROP = {      # id -> [(substring of an item to drop, reason)]   e.g. service-office address, phone, social handle
    "R-03-03-1": [("0953-190901", "署名行印有手機號碼")],
    "R-09-01-2": [("u7060443", "遊戲網站帳號")],
}
ADDRESS_OK = {"R-02-08-1": "Podcast 節目名稱《仁愛路四段507號》，非私人地址"}
INTRO = {      # id -> [section indexes that are self-introduction or closing appeal, shown as prose before 政見]
    "P-2": [0],  # two opening paragraphs before the twelve numbered sections
}
RECORD = {}    # id -> [section indexes that are self-described past achievements (政績), shown apart from 政見]
ILLEGIBLE = {} # id -> reason; allows □ in that record (the page notes that the print is unreadable there)
LOWRES = {"R-16-01-2", "R-16-01-4", "R-16-01-5", "R-16-01-6"}  # 宜蘭縣: 政見 images at about 72 ppi; the page adds a reminder
# id -> [substring]: items or 學經歷 entries that name an identifiable person and allege illegal conduct. Following the
# site's privacy rule (docs/ELECTION_PLAYBOOK.md 一、4) they are not published in full; the entry is replaced by WITHHELD and
# the page points to the original bulletin. Criticism of policies, government bodies or companies is kept verbatim.
# "*" applies to every record (shared party texts); it must match somewhere.
WITHHOLD = {
    "*": ["行政院秘書長涉貪如林○世"],                     # 制度救世島 shared text: names partly masked officials as corrupt
    "R-01-05-2": ["遭士院彭幸鳴"],                         # names a judge and a prosecutor as criminal
    "R-01-01-4": ["告發賴清德等人", "告發民進黨陳吉仲、林聰賢", "蔡英文論文等不合理黑箱弊案"],  # criminal complaints against named officials; a named person among alleged 弊案 (as PL-10)
    "R-01-01-3": ["林秉樞揍高嘉瑜"],                       # names people in an assault case and an affair
    "PL-10": ["蔡英文論文門"],                             # names a person in alleged 弊案
    "R-16-01-3": ["行政院秘書長涉貪如林O世"],               # same 制度救世島 text with O masks
    "R-04-04-1": ["剷除司法惡官，案例1"],                   # names private people, judges and others as criminal
    "R-05-07-2": ["死刑陳耀祥"],                           # names an official as a robber and calls for his death
    "R-16-01-2": ["陳俊宇楊桃集貨場"],                     # names a person as defrauding public funds
}
WITHHELD = "〔本項指涉可辨識之第三人違法，依本站原則不刊登全文，請見公報原文〕"
# id -> [(printed text, replacement, reason)]: words the site leaves out of otherwise verbatim text; the page says so.
REDACT = {
    "*": [("www.lawlove.org/support", "〔網址略〕", "網址")],   # 制度救世島 shared text
    "PL-10": [("蔡學良", "〔姓名略〕", "私人姓名")],
    "R-09-01-2": [("盧冠妤", "〔姓名略〕", "私人姓名")],
}

BAD = [
    (re.compile(r"[A-Z][12]\d{8}"), "ID-like string"),
    (re.compile(r"(?<!\d)0\d{1,2}[-－)）\s]?\d{3,4}[-－\s]?\d{3,4}(?!\d)|(?<!\d)09\d{2}[-－\s]?\d{3}[-－\s]?\d{3}(?!\d)"), "phone number"),
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+"), "e-mail"),
    (re.compile(r"https?://|www\.", re.I), "web address"),
]
ADDRESS = re.compile(r"[路街段巷弄村里鄰]\d+(?:之\d+)?號")


GLOBAL_HITS = {}


def fail(msg):
    sys.exit("import_bulletins_2024: " + msg)


def decode(info):
    n = info.filename
    if info.flag_bits & 0x800 == 0:
        for enc in ("big5", "utf-8"):
            try:
                return n.encode("cp437").decode(enc)
            except UnicodeError:
                pass
    return n


def redact(rid, rec):
    """Apply REDACT to every string of a transcription record; each rule must match at least once."""
    own = REDACT.get(rid, [])
    rules = own + REDACT.get("*", [])
    if not rules:
        return rec, []
    hits = {old: 0 for old, _, _ in rules}
    def walk(x):
        if isinstance(x, str):
            for old, new, _ in rules:
                hits[old] += x.count(old)
                x = x.replace(old, new)
            return x
        if isinstance(x, list):
            return [walk(v) for v in x]
        if isinstance(x, dict):
            return {k: (walk(v) if k not in ("note", "pdf", "name", "party") else v) for k, v in x.items()}
        return x
    out = walk(rec)
    for o, n in hits.items():
        GLOBAL_HITS[o] = GLOBAL_HITS.get(o, 0) + n
    miss = [o for o, _, _ in own if not hits[o]]
    if miss:
        fail(f"{rid}: redaction matched nothing: {miss}")
    return out, sorted({reason for o, _, reason in rules if hits[o]})


def withhold(rid, rec):
    """Replace every string that contains a WITHHOLD substring by WITHHELD; each rule must match."""
    own = WITHHOLD.get(rid, [])
    subs = own + WITHHOLD.get("*", [])
    if not subs:
        return rec, 0
    hits = {s: 0 for s in subs}
    def walk(x):
        if isinstance(x, str):
            for s in subs:
                if s in x:
                    hits[s] += 1
                    return WITHHELD
            return x
        if isinstance(x, list):
            return [walk(v) for v in x]
        if isinstance(x, dict):
            return {k: (walk(v) if k not in ("note", "pdf", "name", "party") else v) for k, v in x.items()}
        return x
    out = walk(rec)
    for s, n in hits.items():
        GLOBAL_HITS[s] = GLOBAL_HITS.get(s, 0) + n
    miss = [s for s in own if not hits[s]]
    if miss:
        fail(f"{rid}: withhold rule matched nothing: {miss}")
    return out, sum(hits.values())


def clean_policy(rid, rec):
    """Return headline, policy sections, intro sections and record sections after the rules."""
    drops = DROP.get(rid, [])
    used = set()
    def keep(text):
        for sub, _ in drops:
            if sub in text:
                used.add(sub)
                return False
        return True
    pol, intro, recs = [], [], []
    for i, s in enumerate(rec.get("sections") or []):
        items = [{"text": x["text"]} for x in s.get("items") or [] if keep(x["text"])]
        if not items:
            continue
        sec = {"heading": s.get("heading"), "group": s.get("group"), "items": items}
        if i in INTRO.get(rid, []):
            intro.append(sec)
        elif i in RECORD.get(rid, []) or s.get("kind") == "record":
            recs.append(sec)
        else:
            pol.append(sec)
    missing = [sub for sub, _ in drops if sub not in used]
    if missing:
        fail(f"{rid}: drop rule matched nothing: {missing}")
    head = rec.get("headline")
    return head, pol, intro, recs


def guard(rid, obj):
    text = json.dumps(obj, ensure_ascii=False)
    for rx, what in BAD:
        m = rx.search(text)
        if m:
            fail(f"{rid}: {what} {m.group(0)!r}; add a DROP rule after checking the bulletin")
    m = ADDRESS.search(text)
    if m and rid not in ADDRESS_OK:
        fail(f"{rid}: street-address pattern {m.group(0)!r}; check the bulletin, then DROP it or list the id in ADDRESS_OK")
    if "□" in text and rid not in ILLEGIBLE:
        fail(f"{rid}: unreadable-character mark without an ILLEGIBLE rule")


def lines(xs):
    return [x.strip() for x in (xs or []) if x and x.strip()]


def person(rid, rec, flags):
    rec, omitted = redact(rid, rec)
    rec, withheld = withhold(rid, rec)
    head, pol, intro, recs = clean_policy(rid, rec)
    out = {"number": rec["number"], "name": rec["name"], "page": rec["page"],
           "education": lines(rec.get("education")), "experience": lines(rec.get("experience")),
           "headline": head, "policy": pol, "intro": intro, "record": recs,
           "image_policy": bool(rec.get("image_policy"))}
    if omitted:
        out["omitted"] = omitted
    if withheld:
        out["withheld"] = withheld
    if rid in LOWRES:
        out["low_resolution"] = True
    if rid in ILLEGIBLE:
        out["illegible"] = ILLEGIBLE[rid]
    guard(rid, out)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--archive", required=True); ap.add_argument("--csv", required=True)
    ap.add_argument("--review", required=True); ap.add_argument("--urls")
    ap.add_argument("--check", action="store_true", help="compare with the committed files instead of writing")
    ap.add_argument("--partial", action="store_true", help="development only: skip counties not yet transcribed (never commit the result)")
    a = ap.parse_args()
    H = json.loads((REPO / "data/history-2024.json").read_text())
    L = H["legislators"]

    raw = Path(a.archive).read_bytes()
    z = zipfile.ZipFile(io.BytesIO(raw))
    direct = json.loads(Path(a.urls).read_text()) if a.urls else {}
    files = {}
    for info in z.infolist():
        n = decode(info)
        if n.endswith(".pdf"):
            b = z.read(info)
            files[n] = {"sha256": hashlib.sha256(b).hexdigest(), "bytes": len(b), "url": direct.get(n)}
    if len(files) != 77:
        fail(f"expected 77 PDFs in the archive, found {len(files)}")
    csv_bytes = Path(a.csv).read_bytes()
    source = {"archive": {"url": ARCHIVE_URL, "sha256": hashlib.sha256(raw).hexdigest(), "bytes": len(raw)},
              "licence": LICENCE, "publisher": "中央選舉委員會",
              "notice": "公報內容由候選人或政黨填列，中選會依法刊登；本站逐字轉錄，未查證其內容。學歷、經歷為候選人自填，不代表本站核實。"}

    review = {}
    for f in sorted(Path(a.review).glob("T*.json")):
        for k, v in json.loads(f.read_text())["records"].items():
            if k in review:
                fail(f"{k} appears in two batches")
            review[k] = v
    used = set()

    def take(rid, name, number, prefix):
        rec = review.get(rid)
        if not rec:
            fail(f"{rid} {name}: no transcription")
        if rec.get("name") != name or rec.get("number") != number:
            fail(f"{rid}: transcription says {rec.get('number')} {rec.get('name')}, data says {number} {name}")
        if not rec["pdf"].startswith(prefix) or ("113/" + rec["pdf"]) not in files:
            fail(f"{rid}: unexpected PDF {rec['pdf']}")
        used.add(rid)
        return rec

    outputs = {}
    # president: 學歷/經歷 from the CEC CSV, 政見 from the bulletin transcription
    rows = list(csv.DictReader(io.StringIO(csv_bytes.decode("utf-8-sig"))))
    tickets = []
    for t in H["president"]["national"]["tickets"]:
        def row(role, name):
            r = [x for x in rows if x["號次"] == str(t["number"]) and x["候選人別"] == role]
            if len(r) != 1 or r[0]["姓名"] != name:
                fail(f"president CSV row {t['number']} {role} {name} not found")
            return r[0]
        p, v = row("總統候選人", t["president"]), row("副總統候選人", t["vice"])
        rid = f"P-{t['number']}"
        rec = take(rid, f"{t['president']}／{t['vice']}", t["number"], "01第16任總統副總統選舉/")
        rec, omitted = redact(rid, rec)
        rec, withheld = withhold(rid, rec)
        head, pol, intro, recs = clean_policy(rid, rec)
        item = {"number": t["number"], "registration": p["登記方式"],
                "president": {"name": p["姓名"], "education": [p["學歷"]], "experience": [p["經歷"]]},
                "vice": {"name": v["姓名"], "education": [v["學歷"]], "experience": [v["經歷"]]},
                "headline": head, "policy": pol, "intro": intro, "record": recs,
                "image_policy": bool(rec.get("image_policy")), "page": rec["page"]}
        if withheld:
            item["withheld"] = withheld
        guard(rid, item)
        tickets.append(item)
    pfile = "113/01第16任總統副總統選舉/第16任總統副總統選舉選舉公報.pdf"
    outputs["president.json"] = {"version": VERSION, "source": {**source, "file": {"path": pfile, **files[pfile]},
        "csv": {"url": CSV_URL, "sha256": hashlib.sha256(csv_bytes).hexdigest(), "fields": ["號次", "候選人別", "姓名", "學歷", "經歷", "登記方式"]}},
        "tickets": tickets}

    # regional, by county
    by = {}
    for d in L["regional"]:
        by.setdefault((d["county"], d["county_name"]), []).append(d)
    skipped = []
    for (code, cname), ds in by.items():
        if a.partial and any(f"R-{code}-{d['number']:02d}-{c['number']}" not in review for d in ds for c in d["candidates"]):
            skipped.append(cname)
            continue
        dists = []
        for d in ds:
            cands, pdfs = [], set()
            for c in d["candidates"]:
                rid = f"R-{code}-{d['number']:02d}-{c['number']}"
                rec = take(rid, c["name"], c["number"], "02第11屆區域立法委員選舉/")
                pdfs.add("113/" + rec["pdf"])
                cands.append(person(rid, rec, None))
            if len(pdfs) != 1:
                fail(f"{cname} {d['number']}: candidates in several PDFs {pdfs}")
            f = pdfs.pop()
            dists.append({"number": d["number"], "file": {"path": f, **files[f]}, "candidates": cands})
        outputs[f"regional-{code}.json"] = {"version": VERSION, "source": source, "county": code, "county_name": cname, "districts": dists}

    ind = {}
    for key, pre, folder in (("lowland", "LL", "03第11屆平地原住民立法委員選舉/"), ("highland", "HL", "04第11屆山地原住民立法委員選舉/")):
        cands, pdfs = [], set()
        for c in L[key]["candidates"]:
            rid = f"{pre}-{c['number']}"
            rec = take(rid, c["name"], c["number"], folder)
            pdfs.add("113/" + rec["pdf"])
            cands.append(person(rid, rec, None))
        f = pdfs.pop()
        ind[key] = {"file": {"path": f, **files[f]}, "candidates": cands}
    outputs["indigenous.json"] = {"version": VERSION, "source": source, **ind}

    pl = L["party_list"]
    elected = {}
    for e in pl["elected"]:
        elected.setdefault(e["party"], {})[e["rank"]] = e["name"]
    parties = []
    pfile = None
    for p in pl["parties"]:
        rid = f"PL-{p['number']}"
        rec = review.get(rid)
        if not rec or rec.get("party") != p["party"] or rec.get("number") != p["number"]:
            fail(f"{rid} {p['party']}: missing or mismatched transcription")
        used.add(rid)
        pfile = "113/" + rec["pdf"]
        noms = rec.get("nominees") or []
        if len(noms) != pl["list_size"][p["party"]] or [n["rank"] for n in noms] != list(range(1, len(noms) + 1)):
            fail(f"{rid}: {len(noms)} nominees, list size {pl['list_size'][p['party']]}")
        for rank, name in elected.get(p["party"], {}).items():
            if noms[rank - 1]["name"] != name:
                fail(f"{rid}: rank {rank} is {noms[rank - 1]['name']}, elected list says {name}")
        rec, omitted = redact(rid, rec)
        rec, withheld = withhold(rid, rec)
        noms = rec.get("nominees") or []
        head, pol, intro, recs = clean_policy(rid, rec)
        item = {"number": p["number"], "party": p["party"], "pages": rec["pages"], "headline": head, "policy": pol,
                "intro": intro, "record": recs, "image_policy": bool(rec.get("image_policy")),
                "nominees": [{"rank": n["rank"], "name": n["name"], "education": lines(n.get("education")),
                              "experience": lines(n.get("experience"))} for n in noms]}
        if omitted:
            item["omitted"] = omitted
        if withheld:
            item["withheld"] = withheld
        guard(rid, item)
        parties.append(item)
    outputs["party-list.json"] = {"version": VERSION, "source": {**source, "file": {"path": pfile, **files[pfile]}}, "parties": parties}

    if skipped:
        print("partial: skipped", "、".join(skipped))
    extra = set(review) - used
    if extra and not a.partial:
        fail(f"transcriptions not matched to any candidate: {sorted(extra)}")
    for s in [o for o, _, _ in REDACT.get("*", [])] + WITHHOLD.get("*", []):
        if not GLOBAL_HITS.get(s):
            fail(f"global rule matched nothing: {s}")
    unused = [k for k in list(DROP) + list(INTRO) + list(RECORD) + list(ILLEGIBLE) + list(LOWRES) + list(REDACT) + list(WITHHOLD) + list(ADDRESS_OK) if k not in used and k != "*"]
    if unused and not a.partial:
        fail(f"rules for unknown ids: {unused}")

    bad = 0
    for name, obj in outputs.items():
        text = json.dumps(obj, ensure_ascii=False, indent=1) + "\n"
        path = OUT / name
        if a.check:
            if not path.exists() or path.read_text() != text:
                print("differs:", name); bad += 1
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text)
    n = sum(len(d["candidates"]) for o in outputs.values() for d in o.get("districts", []))
    print(f"president {len(tickets)} tickets; regional {n}; indigenous {sum(len(v['candidates']) for v in ind.values())}; party list {len(parties)} parties, {sum(len(p['nominees']) for p in parties)} nominees")
    if bad:
        sys.exit(1)


if __name__ == "__main__":
    main()
