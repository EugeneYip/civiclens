"""Build data/term11-status.json: how the 11th Legislative Yuan stands against the 2024 election result.

Inputs (all already in the repository, each from an official source):
  - data/legislators-term11.json : 立法院資料開放平臺 (current members, departures, successors).
  - data/history-2024.json       : CEC election database, 2024 composition.
  - data/results-snapshot.json   : CEC tally site, 2026-11-28 results with the CEC's 當選 marks.
  - data/cec-official-2026.json  : CEC 2026 candidate registration (party, gender).
  - data/candidate-careers.json  : government open data on each 2026 candidate's posts.

A current legislator counts as elected in 2026 only if the name, party and gender agree and the candidate's records list
the 11th-term Legislative Yuan post; same-name people (for example 李柏毅, a 2026 Taipei councillor of another party) are
excluded by these checks. Nothing here predicts dates: the law is quoted, and by-elections are listed only once the CEC
announces them (BY_ELECTIONS, filled in by hand from the CEC's announcement, with its URL).

Usage: python3 -I scripts/build_term11_status.py [--check]
"""
import json, re, sys
from collections import Counter
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
OUT = REPO / "data/term11-status.json"
LAW = {"name": "公職人員選舉罷免法第73條第1項第1款",
       "text": "立法委員於就職後因死亡、辭職、經判決當選無效確定或其他事由出缺時，依下列規定辦理：一、區域及原住民選出者，應自死亡之日、辭職之日或選舉委員會收到法院確定判決證明書之日或其他出缺事由發生之日起三個月內完成補選投票。但其所遺任期不足一年時，不予補選。",
       "party_list": "全國不分區及僑居國外國民選出者，其所遺缺額，除以書面聲明放棄遞補者外，由該政黨登記之候選人名單按順位依序遞補。",
       "url": "https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=D0020010&flno=73"}
BY_ELECTIONS = []  # [{"district": "…", "date": "YYYY-MM-DD", "source": "https://…cec.gov.tw/…"}] once announced


def key(n):
    return re.sub(r"[^一-鿿]", "", n)


def main():
    ly = json.loads((REPO / "data/legislators-term11.json").read_text())
    H = json.loads((REPO / "data/history-2024.json").read_text())["legislators"]
    snap = json.loads((REPO / "data/results-snapshot.json").read_text())
    off = json.loads((REPO / "data/cec-official-2026.json").read_text())
    careers = json.loads((REPO / "data/candidate-careers.json").read_text())
    careers = careers.get("records", careers)
    counties = {c["code"]: c["name"] for c in json.loads((REPO / "data/election.json").read_text())["counties"]}
    reg = {}
    def find(x):
        if isinstance(x, dict):
            for k, v in x.items():
                if re.match(r"^\d\d-(chief|council)-", k) and isinstance(v, dict) and "party" in v:
                    reg[k] = v
                else:
                    find(v)
        elif isinstance(x, list):
            for v in x:
                find(v)
    find(off)
    gender = {}
    for d in H["regional"]:
        for c in d["candidates"]:
            gender.setdefault(key(c["name"]), set()).add(c["gender"])
    for k in ("lowland", "highland"):
        for c in H[k]["candidates"]:
            gender.setdefault(key(c["name"]), set()).add(c["gender"])
    for e in H["party_list"]["elected"]:
        gender.setdefault(key(e["name"]), set()).add(e["gender"])

    members = ly["members"]
    current = [m for m in members if not m["left"]]
    by_party = Counter(m["party"] for m in current)
    composition = {("無黨籍" if x["party"] == "無" else x["party"]): x["total"] for x in H["composition"]}
    cur = {key(m["name"]): m for m in current}

    elected, excluded = [], []
    for rid, race in snap["races"].items():
        office = "chief" if "-chief" in rid else "council"
        for c in race["candidates"]:
            if not c.get("elected") or key(c["name"]) not in cur:
                continue
            m = cur[key(c["name"])]
            r = reg.get(c["id"], {})
            posts = (careers.get(c["id"]) or {}).get("items", [])
            ly_post = any("立法院（第11屆）" in (p.get("organization") or "") for p in posts)
            same = r.get("party") == m["party"] and r.get("gender") in gender.get(key(m["name"]), set()) and ly_post
            if not same:
                excluded.append({"name": c["name"], "race": rid, "reason": "同名：政黨、性別或任職紀錄不符"})
                continue
            cc = rid[:2]
            title = counties[cc] + ("長" if office == "chief" else "議員")
            elected.append({"name": m["name"], "party": m["party"], "ly_area": m["area"], "ly_page": m["page"],
                            "race": rid, "office": title, "source": race["source"], "published_at": race["published_at"]})
    changes = []
    for m in members:
        if not m.get("elected_2024"):
            changes.append({"kind": "遞補", "name": m["name"], "party": m["party"], "date": m["onboard"], "page": m["page"]})
        if m["left"]:
            changes.append({"kind": "離職", "name": m["name"], "party": m["party"], "date": m["leave_date"], "reason": m["leave_reason"], "page": m["page"]})
    changes.sort(key=lambda x: (x["date"] or "", x["kind"] != "離職", x["name"]))
    out = {"as_of": ly["source"]["retrieved"], "election_2026": snap["election_date"],
           "sources": {"legislators": "data/legislators-term11.json", "election_2024": "data/history-2024.json", "results_2026": "data/results-snapshot.json"},
           "current": {"total": len(current), "by_party": [{"party": p, "seats": n, "elected_2024": composition.get(p, 0)} for p, n in by_party.most_common()]},
           "changes": changes, "elected_2026": sorted(elected, key=lambda x: x["race"]), "excluded_same_name": excluded,
           "law": LAW, "by_elections": BY_ELECTIONS,
           "notice": "依立法院資料開放平臺及中選會計票網站之當選標示整理；立委職務異動以立法院公告為準，補選以中選會公告為準，本站不預估日期。"}
    for b in BY_ELECTIONS:  # entered by hand from a CEC announcement; every page reads these three fields
        if set(b) != {"district", "date", "source"} or not b["district"] or not re.fullmatch(r"\d{4}-\d\d-\d\d", b["date"]) \
                or not re.match(r"^https://([a-z0-9-]+\.)*cec\.gov\.tw/", b["source"]):
            sys.exit(f"by-election entry needs district, date (YYYY-MM-DD) and a cec.gov.tw source: {b}")
    if len(current) != 113:
        sys.exit(f"expected 113 current members, found {len(current)}")
    text = json.dumps(out, ensure_ascii=False, indent=1) + "\n"
    if "--check" in sys.argv:
        if OUT.read_text() != text:
            sys.exit("data/term11-status.json is out of date")
        return
    OUT.write_text(text)
    print(len(current), "current;", len(changes), "changes;", len(elected), "elected in 2026:", "、".join(e["name"] + "（" + e["office"] + "）" for e in elected), "; excluded", [e["name"] for e in excluded])


if __name__ == "__main__":
    main()
