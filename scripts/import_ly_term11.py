"""Build data/legislators-term11.json: the 11th-term Legislative Yuan members as the Legislative Yuan publishes them.

Sources (立法院, official):
  - https://data.ly.gov.tw/odw/ID16Action.action?...&term=11&fileType=json : 立法院資料開放平臺「歷屆委員資料」, term 11
    (on-board date, and whether, when and why a member left).
  - https://www.ly.gov.tw/Pages/List.aspx?nodeid=109 : the 本屆立委 list page, which links each member's page
    (/Pages/List.aspx?nodeid=<n>) with the same photo code as the open data's picUrl; the code joins the two.

Every 2024 elected legislator in data/history-2024.json must match exactly one member by name, or the import stops.
Only the fields the 2024 page shows are kept; photos, English names, degrees and experience are not.

Usage: python3 -I scripts/import_ly_term11.py --cache DIR [--offline]
"""
import argparse, datetime, hashlib, json, re, subprocess, sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
API = "https://data.ly.gov.tw/odw/ID16Action.action?name=&sex=&party=&partyGroup=&areaName=&term=11&fileType=json"
LIST = "https://www.ly.gov.tw/Pages/List.aspx?nodeid=109"
PAGE = "https://www.ly.gov.tw/Pages/List.aspx?nodeid="


def fetch(url, path, offline):
    if not offline or not path.exists():
        r = subprocess.run(["curl", "-sf", "--max-time", "60", "-A", "civic-data-import/1.0", "-o", str(path), url])
        if r.returncode:
            sys.exit(f"download failed: {url}")
    b = path.read_bytes()
    return b, {"url": url, "sha256": hashlib.sha256(b).hexdigest()}


def key(name):
    """Compare names on their Han characters only (indigenous names are written with or without the romanised name)."""
    return re.sub(r"[^一-鿿]", "", name)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--cache", required=True); ap.add_argument("--offline", action="store_true")
    a = ap.parse_args(); cache = Path(a.cache); cache.mkdir(parents=True, exist_ok=True)
    api_b, api_src = fetch(API, cache / "ly_id16_term11.json", a.offline)
    list_b, list_src = fetch(LIST, cache / "ly_list_109.html", a.offline)
    rows = json.loads(api_b.decode("utf-8-sig"))["dataList"]
    html = list_b.decode("utf-8", "replace")
    tiles = {}
    for nodeid, code in re.findall(r'href="/Pages/List\.aspx\?nodeid=(\d+)">\s*<figure class="six-avatar">\s*<img[^>]*Legislators/(\d{6})\.jpg', html):
        if code in tiles and tiles[code] != nodeid:
            sys.exit(f"photo code {code} links two pages")
        tiles[code] = nodeid
    members = []
    for r in rows:
        if r.get("term") != "11":
            sys.exit(f"unexpected term {r.get('term')}")
        m = re.search(r"/(\d{6})\.jpg$", r.get("picUrl") or "")
        if not m or m.group(1) not in tiles:
            sys.exit(f"{r['name']}: no member page for photo code")
        nid = tiles[m.group(1)]
        members.append({"name": r["name"], "party": r["party"], "area": r["areaName"], "onboard": r["onboardDate"].replace("/", "-"),
                        "left": r["leaveFlag"] == "是", "leave_date": (r["leaveDate"] or "").replace("/", "-") or None,
                        "leave_reason": r["leaveReason"] or None, "page": PAGE + nid})
    if len(members) != len(tiles):
        sys.exit(f"{len(members)} open-data rows but {len(tiles)} member pages")

    H = json.loads((REPO / "data/history-2024.json").read_text())["legislators"]
    elected = [c["name"] for d in H["regional"] for c in d["candidates"] if c["elected"]]
    elected += [c["name"] for k in ("lowland", "highland") for c in H[k]["candidates"] if c["elected"]]
    elected += [e["name"] for e in H["party_list"]["elected"]]
    if len(elected) != 113:
        sys.exit("expected 113 elected legislators")
    by = {}
    for m in members:
        by.setdefault(key(m["name"]), []).append(m)
    for n in elected:
        hit = by.get(key(n), [])
        if len(hit) != 1:
            sys.exit(f"{n}: {len(hit)} matching members")
        hit[0]["elected_2024"] = True
    out = {"source": {"files": [api_src, list_src], "retrieved": datetime.date.today().isoformat(),
                      "notice": "立法院資料開放平臺「歷屆委員資料」第11屆及立法院全球資訊網「本屆立委」頁；含選後遞補委員。"},
           "members": sorted(members, key=lambda m: (m["onboard"], m["name"]))}
    (REPO / "data/legislators-term11.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    print(len(members), "members;", sum(m["left"] for m in members), "left;", sum(1 for m in members if m.get("elected_2024")), "elected in 2024")


if __name__ == "__main__":
    main()
