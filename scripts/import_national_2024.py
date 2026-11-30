"""Import the official results of the 2024-01-13 national elections from the CEC election database.

Covers the 16th President and Vice President election and the 11th Legislative Yuan election
(regional districts, lowland and highland indigenous seats, and the party-list ballot with its
elected members). Only the CEC election database (db.cec.gov.tw) static JSON files are used;
every file is recorded with its URL and SHA-256. Nothing is estimated: the script refuses to
write unless, for every area, the candidates' votes add up to the valid votes the database
publishes, the marked winners equal the seats, county figures add up to the national ones, and
the seat totals reconcile (73 regional + 3 + 3 indigenous + 34 party-list = 113).

Usage:
  python3 -I scripts/import_national_2024.py --cache DIR           # download into DIR, then build
  python3 -I scripts/import_national_2024.py --cache DIR --offline # build from DIR only
Downloaded files are untrusted data: they are parsed as JSON only.
"""
import argparse
import hashlib
import json
import re
import time
import urllib.error
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data" / "history-2024.json"
BASE = "https://db.cec.gov.tw/static/elections/data/"
VERSION = "0.1.106"
NONE_PARTY = "無黨籍及未經政黨推薦"
VICTOR_MARKS = {"*", "!"}  # "!" marks a winner by the women's quota; both are elected
PRESIDENT = ("P0", "00", "4d83db17c1707e3defae5dc4d4e9c800")
LEGIS = {
    "regional": ("L0", "L1", "9c96a2080bfc199c590ec54f3a2bda7b"),
    "lowland": ("L0", "L2", "9f382748c91a4096d8a4f203530a57ab"),
    "highland": ("L0", "L3", "7fbfcdb409c14531893107df396133cb"),
    "party_list": ("L0", "L4", "e753a8e7a7bcc09fa51d1aea0024a843"),
}
SEATS = {"regional": 73, "lowland": 3, "highland": 3, "party_list": 34}
NATIONAL = "00_000_00_000_0000.json"


def fetch(kind, theme, level, area, cache, offline, files):
    subject, legis, tid = theme
    path = f"{kind}/ELC/{subject}/{legis}/{tid}/{level}/{area}"
    target = cache / path.replace("/", "__")
    if not target.exists():
        if offline:
            raise SystemExit("not cached: " + path)
        for attempt in range(5):
            try:
                req = urllib.request.Request(BASE + path, headers={"User-Agent": "civic-data-import/1.0"})
                with urllib.request.urlopen(req, timeout=60) as r:
                    target.write_bytes(r.read())
                break
            except (urllib.error.URLError, ConnectionError, TimeoutError):
                time.sleep(2 + attempt * 2)
        else:
            raise SystemExit("download failed: " + BASE + path)
        time.sleep(0.3)
    raw = target.read_bytes()
    files.append({"url": BASE + path, "sha256": hashlib.sha256(raw).hexdigest()})
    data = json.loads(raw)
    if isinstance(data, dict):
        (_, value), = data.items()
        return value
    return data


def party(name):
    return "無" if name == NONE_PARTY else name


def area_stats(p):
    return {"valid": p["valid_ticket"], "invalid": p["invalid_ticket"], "ballots": p["vote_ticket"],
            "electors": p["votable_population"], "turnout": p["vote_to_elect"]}


def check_area(label, prof, cands, seats=None):
    total = sum(c["votes"] for c in cands)
    if total != prof["valid_ticket"]:
        raise SystemExit(f"{label}: candidate votes {total} != valid votes {prof['valid_ticket']}")
    if prof["valid_ticket"] + prof["invalid_ticket"] != prof["vote_ticket"]:
        raise SystemExit(f"{label}: valid + invalid != ballots")
    won = sum(c["elected"] for c in cands)
    need = prof["elected_num"] if seats is None else seats
    if won != need:
        raise SystemExit(f"{label}: {won} marked winners, {need} seats")


def candidates(rows):
    out = []
    for r in sorted(rows, key=lambda r: r["cand_no"]):
        out.append({"number": r["cand_no"], "name": r["cand_name"], "party": party(r["party_name"]),
                    "votes": r["ticket_num"], "percent": r["ticket_percent"], "elected": r["is_victor"] in VICTOR_MARKS,
                    "incumbent": r["is_current"] == "Y", "gender": {"1": "男", "2": "女"}.get(r.get("cand_sex"))})
    return out


def build(cache, offline):
    files = []
    sites = {c["name"]: c["code"] for c in json.loads((ROOT / "data/election.json").read_text())["counties"]}

    # President and Vice President: national and by county
    nt = fetch("tickets", PRESIDENT, "N", NATIONAL, cache, offline, files)
    npf, = fetch("profiles", PRESIDENT, "N", NATIONAL, cache, offline, files)
    ct = fetch("tickets", PRESIDENT, "C", NATIONAL, cache, offline, files)
    cp = fetch("profiles", PRESIDENT, "C", NATIONAL, cache, offline, files)

    def tickets(rows):
        by = defaultdict(dict)
        for r in rows:
            by[r["cand_no"]]["vice" if r["is_vice"] == "Y" else "president"] = r
        out = []
        for no in sorted(by):
            p, v = by[no]["president"], by[no]["vice"]
            if p["ticket_num"] != v["ticket_num"] or p["party_name"] != v["party_name"]:
                raise SystemExit("ticket rows disagree for number %d" % no)
            out.append({"number": no, "president": p["cand_name"], "vice": v["cand_name"], "party": party(p["party_name"]),
                        "votes": p["ticket_num"], "percent": p["ticket_percent"], "elected": p["is_victor"] in VICTOR_MARKS,
                        "incumbent_president": p["is_current"] == "Y", "incumbent_vice": v["is_current"] == "Y"})
        return out

    nat = tickets(nt)
    check_area("president national", npf, nat)
    counties, area_of = [], {}
    for prof in cp:
        name = prof["area_name"]
        if name not in sites:
            raise SystemExit("unknown county " + name)
        rows = [r for r in ct if r["area_name"] == name]
        tk = tickets(rows)
        total = sum(t["votes"] for t in tk)
        if total != prof["valid_ticket"]:
            raise SystemExit("president %s: votes %d != valid %d" % (name, total, prof["valid_ticket"]))
        area_of[name] = (prof["prv_code"], prof["city_code"])
        counties.append({"code": sites[name], "name": name, **area_stats(prof),
                         "tickets": [{"number": t["number"], "votes": t["votes"], "percent": t["percent"]} for t in tk]})
    if len(counties) != 22:
        raise SystemExit("president: %d counties" % len(counties))
    for t in nat:
        if sum(next(x["votes"] for x in c["tickets"] if x["number"] == t["number"]) for c in counties) != t["votes"]:
            raise SystemExit("president: county votes do not add up for ticket %d" % t["number"])
    for k in ("valid_ticket", "invalid_ticket", "vote_ticket", "votable_population"):
        if sum(p[k] for p in cp) != npf[k]:
            raise SystemExit("president: county %s do not add up" % k)
    counties.sort(key=lambda c: c["code"])
    president = {"name": "第16任總統副總統選舉", "national": {**area_stats(npf), "tickets": nat}, "counties": counties}

    # Legislators: regional districts by county
    regional = []
    for name, (prv, city) in sorted(area_of.items(), key=lambda x: sites[x[0]]):
        area = f"{prv}_{city}_00_000_0000.json"
        rt = fetch("tickets", LEGIS["regional"], "A", area, cache, offline, files)
        rp = fetch("profiles", LEGIS["regional"], "A", area, cache, offline, files)
        for prof in sorted(rp, key=lambda p: p["area_code"]):
            label = prof["area_name"]
            m = re.search(r"第(\d+)選(?:舉)?區", label)
            number = int(m.group(1)) if m else 1
            rows = [r for r in rt if r["area_code"] == prof["area_code"]]
            cands = candidates(rows)
            check_area("regional " + label, prof, cands, 1)
            regional.append({"county": sites[name], "county_name": name, "number": number, "label": label,
                             **area_stats(prof), "candidates": cands})
    if len(regional) != SEATS["regional"]:
        raise SystemExit("regional: %d districts" % len(regional))

    def national_race(key):
        rows = fetch("tickets", LEGIS[key], "N", NATIONAL, cache, offline, files)
        prof, = fetch("profiles", LEGIS[key], "N", NATIONAL, cache, offline, files)
        cands = candidates(rows)
        check_area(key, prof, cands, SEATS[key])
        return {"seats": SEATS[key], **area_stats(prof), "candidates": cands}

    lowland, highland = national_race("lowland"), national_race("highland")

    # Party-list ballot: party votes and the elected members in list order
    pt = fetch("tickets", LEGIS["party_list"], "N", NATIONAL, cache, offline, files)
    pp, = fetch("profiles", LEGIS["party_list"], "N", NATIONAL, cache, offline, files)
    pc = fetch("candidates", LEGIS["party_list"], "N", NATIONAL, cache, offline, files)
    parties = [{"number": r["cand_no"], "party": r["party_name"], "votes": r["ticket_num"], "percent": r["ticket_percent"],
                "seats": r["elected_num"]} for r in sorted(pt, key=lambda r: r["cand_no"])]
    if sum(p["votes"] for p in parties) != pp["valid_ticket"]:
        raise SystemExit("party list: party votes do not add up to valid votes")
    if sum(p["seats"] for p in parties) != SEATS["party_list"]:
        raise SystemExit("party list: seats do not add up to 34")
    elected = [{"party": r["party_name"], "rank": r["rank"], "name": r["cand_name"], "gender": {"1": "男", "2": "女"}.get(r.get("cand_sex")),
                "women_quota": r["is_victor"] == "!"} for r in pc if r["is_victor"] in VICTOR_MARKS]
    elected.sort(key=lambda r: (-next(p["seats"] for p in parties if p["party"] == r["party"]), r["party"], r["rank"]))
    by_party = Counter(r["party"] for r in elected)
    for p in parties:
        if by_party.get(p["party"], 0) != p["seats"]:
            raise SystemExit("party list: elected members for %s do not match seats" % p["party"])
    party_list = {"seats": SEATS["party_list"], **area_stats(pp), "parties": parties, "elected": elected,
                  "list_size": Counter(r["party_name"] for r in pc)}

    # Seat composition by party
    comp = defaultdict(lambda: {"regional": 0, "indigenous": 0, "party_list": 0})
    for d in regional:
        for c in d["candidates"]:
            if c["elected"]:
                comp[c["party"]]["regional"] += 1
    for race in (lowland, highland):
        for c in race["candidates"]:
            if c["elected"]:
                comp[c["party"]]["indigenous"] += 1
    for p in parties:
        if p["seats"]:
            comp[p["party"]]["party_list"] += p["seats"]
    seats = [{"party": k, **v, "total": sum(v.values())} for k, v in comp.items()]
    seats.sort(key=lambda x: (x["party"] == "無", -x["total"], x["party"]))
    if sum(s["total"] for s in seats) != 113:
        raise SystemExit("legislators: seats do not add up to 113")
    # The database's own remarks for these elections (static/webs/remarks.json), national level only
    rpath = cache / "webs__remarks.json"
    if not rpath.exists():
        if offline:
            raise SystemExit("not cached: remarks")
        req = urllib.request.Request("https://db.cec.gov.tw/static/webs/remarks.json", headers={"User-Agent": "civic-data-import/1.0"})
        with urllib.request.urlopen(req, timeout=60) as r:
            rpath.write_bytes(r.read())
    raw = rpath.read_bytes()
    files.append({"url": "https://db.cec.gov.tw/static/webs/remarks.json", "sha256": hashlib.sha256(raw).hexdigest()})
    themes = {PRESIDENT[2]: "president", **{v[2]: k for k, v in LEGIS.items()}}
    remarks = defaultdict(list)
    for x in json.loads(raw):
        key = themes.get(x.get("themeId"))
        text = (x.get("remarks") or "").strip()
        if key and x.get("dataLevel") == "N" and text and text not in remarks[key]:
            remarks[key].append(text)
    president["remarks"] = remarks.get("president", [])
    for key, race in (("lowland", lowland), ("highland", highland), ("party_list", party_list)):
        race["remarks"] = remarks.get(key, [])
    out = {"version": VERSION, "vote_date": "2024-01-13", "label": "113年（2024）總統副總統及立法委員選舉",
           "notice": "中選會選舉資料庫之正式結果；本站未作任何估算或補值。",
           "source": {"database": "https://db.cec.gov.tw/", "files": files},
           "president": president,
           "legislators": {"name": "第11屆立法委員選舉", "seats": 113, "composition": seats, "regional": regional,
                           "lowland": lowland, "highland": highland, "party_list": party_list,
                           "regional_remarks": remarks.get("regional", [])}}
    OUTPUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    print("president:", [(t["president"], t["votes"], t["elected"]) for t in nat])
    print("seats:", [(s["party"], s["total"]) for s in seats], "files:", len(files))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", required=True, type=Path)
    ap.add_argument("--offline", action="store_true")
    a = ap.parse_args()
    a.cache.mkdir(parents=True, exist_ok=True)
    build(a.cache, a.offline)
