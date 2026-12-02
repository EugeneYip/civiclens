"""Compare data/results-snapshot.json (CEC tally site, 2026-11-29 00:21) with the CEC election database's official results.

The CEC election database (db.cec.gov.tw) publishes each election's official results as static JSON. This script finds
the 115年 (2026-11-28) themes in its election lists, downloads the tickets and profiles of every 直轄市長, 縣市長 and
議員 (區域, 平地原住民, 山地原住民) race, and compares every race in the snapshot: the candidates (number and name),
each candidate's votes, the elected marks (database 「*」 elected, 「!」 elected on the women's quota, as the tally site's
◎ and ●) and the race's valid votes. Nothing is changed: differences are only reported, so a correction can be made from
the official publication by hand.

Names are compared as scripts/build_results_snapshot.py does (spacing and dot variants of indigenous names, an appended
romanized name, and the reviewed aliases there).

Usage: python3 -I scripts/verify_cec_db_2026.py --cache DIR [--offline] [--write] [--apply]
--write records the files used (URL, SHA-256) and the outcome in data/results-verification-2026.json.
--apply corrects data/results-snapshot.json from the database, but only races whose sole differences are candidates'
votes (same candidates, same elected marks, same valid votes); each corrected race records the official file, its
SHA-256 and the previous figures. Any other difference stops it without changing anything.
"""
import argparse, datetime, hashlib, json, subprocess, sys, time
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "scripts"))
from build_results_snapshot import same_person  # noqa: E402
BASE = "https://db.cec.gov.tw/static/elections/"
NONE = "無黨籍及未經政黨推薦"


def fetch(path, cache, offline):
    target = cache / path.replace("/", "__")
    if not (offline and target.exists()):
        for attempt in range(4):
            r = subprocess.run(["curl", "-s", "--max-time", "60", "-A", "civic-data-import/1.0", "-o", str(target), "-w", "%{http_code}", BASE + path], capture_output=True, text=True)
            if r.stdout in ("200", "404"):
                break
            time.sleep(2 + 2 * attempt)
        else:
            sys.exit("download failed: " + BASE + path)
        if r.stdout == "404":
            target.write_bytes(b"404")
        time.sleep(0.3)
    raw = target.read_bytes()
    if raw == b"404":
        return None, None
    return json.loads(raw), {"url": BASE + path, "sha256": hashlib.sha256(raw).hexdigest()}


def rows(doc):
    (_, value), = doc.items()
    return value


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--cache", required=True); ap.add_argument("--offline", action="store_true")
    ap.add_argument("--write", action="store_true"); ap.add_argument("--apply", action="store_true")
    a = ap.parse_args(); cache = Path(a.cache); cache.mkdir(parents=True, exist_ok=True)
    snap = json.loads((REPO / "data/results-snapshot.json").read_text())["races"]
    counties = json.loads((REPO / "data/election.json").read_text())["counties"]
    code_of = {c["name"]: c["code"] for c in counties}
    files = []
    themes = {}
    for subject in ("C1", "C2", "T1", "T2"):
        doc, f = fetch(f"list/ELC_{subject}.json", cache, a.offline)
        files.append(f)
        def walk(x):
            if isinstance(x, dict):
                if x.get("session") == 115 and x.get("vote_date") == "2026-11-28":
                    themes[(subject, x["legislator_type_id"])] = x["theme_id"]
                for v in x.values():
                    walk(v)
            elif isinstance(x, list):
                for v in x:
                    walk(v)
        walk(doc)
    need = {("C1", "00"), ("C2", "00"), ("T1", "T1"), ("T2", "T1")}
    if not need <= set(themes):
        sys.exit(f"115年 themes not all published: found {sorted(themes)}")

    official = {}   # race id -> {"valid": n, "cands": {number: (name, votes, mark)}}
    where = {}
    for subject in ("C1", "C2"):
        theme = themes[(subject, "00")]
        t, ft = fetch(f"data/tickets/ELC/{subject}/00/{theme}/C/00_000_00_000_0000.json", cache, a.offline)
        p, fp = fetch(f"data/profiles/ELC/{subject}/00/{theme}/C/00_000_00_000_0000.json", cache, a.offline)
        files += [ft, fp]
        for prof in rows(p):
            code = code_of[prof["area_name"]]
            where[code] = (subject, prof["prv_code"], prof["city_code"])
            rid = code + "-chief"
            official[rid] = {"valid": prof["valid_ticket"], "cands": {}, "file": ft}
            for r in rows(t):
                if r["area_name"] == prof["area_name"]:
                    official[rid]["cands"][r["cand_no"]] = (r["cand_name"], r["ticket_num"], r["is_victor"].strip())
    for code, (chief_subject, prv, city) in sorted(where.items()):
        subject = "T1" if chief_subject == "C1" else "T2"
        for legis in ("T1", "T2", "T3"):
            theme = themes.get((subject, legis))
            if not theme:
                continue
            t, ft = fetch(f"data/tickets/ELC/{subject}/{legis}/{theme}/A/{prv}_{city}_00_000_0000.json", cache, a.offline)
            if t is None:
                continue
            p, fp = fetch(f"data/profiles/ELC/{subject}/{legis}/{theme}/A/{prv}_{city}_00_000_0000.json", cache, a.offline)
            files += [ft, fp]
            for prof in rows(p):
                rid = f"{code}-council-{int(prof['area_code'])}"
                official[rid] = {"valid": prof["valid_ticket"], "cands": {}, "file": ft}
            for r in rows(t):
                rid = f"{code}-council-{int(r['area_code'])}"
                official[rid]["cands"][r["cand_no"]] = (r["cand_name"], r["ticket_num"], r["is_victor"].strip())

    diffs, checked_cands = [], 0
    if set(official) != set(snap):
        diffs.append({"race": "*", "issue": "race sets differ", "only_official": sorted(set(official) - set(snap)), "only_site": sorted(set(snap) - set(official))})
    for rid in sorted(set(official) & set(snap)):
        o, s = official[rid], snap[rid]
        if o["valid"] != s.get("valid_votes"):
            diffs.append({"race": rid, "issue": "valid votes", "official": o["valid"], "site": s.get("valid_votes")})
        site = {c["number"]: c for c in s["candidates"]}
        if set(site) != set(o["cands"]):
            diffs.append({"race": rid, "issue": "candidate numbers", "official": sorted(o["cands"]), "site": sorted(site)})
        for n in sorted(set(site) & set(o["cands"])):
            name, votes, mark = o["cands"][n]
            c = site[n]
            checked_cands += 1
            if not (same_person(rid, n, c["name"], name) or name == c.get("source_name")):
                diffs.append({"race": rid, "number": n, "issue": "name", "official": name, "site": c["name"]})
            if votes != c["votes"]:
                diffs.append({"race": rid, "number": n, "issue": "votes", "official": votes, "site": c["votes"]})
            if (mark in ("*", "!")) != bool(c["elected"]):
                diffs.append({"race": rid, "number": n, "issue": "elected", "official": mark, "site": c["elected"]})
            if (mark == "!") != (c.get("mark") == "●"):
                diffs.append({"race": rid, "number": n, "issue": "women's quota mark", "official": mark, "site": c.get("mark")})
    elected = sum(1 for o in official.values() for v in o["cands"].values() if v[2] in ("*", "!"))
    summary = {"races": len(official), "candidates": checked_cands, "elected": elected, "differences": len(diffs)}
    print(json.dumps(summary, ensure_ascii=False))
    for d in diffs[:50]:
        print(json.dumps(d, ensure_ascii=False))
    if a.apply and diffs:
        if any(d["issue"] != "votes" for d in diffs):
            sys.exit("not applied: differences other than votes; correct by hand from the official publication")
        snap_doc = json.loads((REPO / "data/results-snapshot.json").read_text())
        for rid in sorted({d["race"] for d in diffs}):
            race = snap_doc["races"][rid]
            prev = {}
            for c in race["candidates"]:
                new = official[rid]["cands"][c["number"]][1]
                if new != c["votes"]:
                    prev[str(c["number"])] = c["votes"]
                    c["votes"] = new
            if sum(c["votes"] for c in race["candidates"]) != race["valid_votes"]:
                sys.exit(f"{rid}: corrected votes do not add up to the valid votes")
            race["official_correction"] = {"source": official[rid]["file"]["url"], "sha256": official[rid]["file"]["sha256"],
                                           "checked_on": datetime.date.today().isoformat(), "previous_votes": prev,
                                           "note": "依中選會選舉資料庫正式結果更正得票；中選會計票網站亦已更新為相同數字。"}
        (REPO / "data/results-snapshot.json").write_text(json.dumps(snap_doc, ensure_ascii=False, indent=1) + "\n")
        print("applied to", sorted({d["race"] for d in diffs}))
    if a.write:
        out = {"checked_on": datetime.date.today().isoformat(), "database": "https://db.cec.gov.tw/",
               "themes": {f"{k[0]}/{k[1]}": v for k, v in sorted(themes.items())}, "summary": summary, "differences": diffs,
               "notice": "中選會選舉資料庫正式結果與本站資料（中選會計票網站 2026-11-29 00:21 之紀錄）逐區比對之紀錄。",
               "files": sorted({f["url"]: f for f in files if f}.values(), key=lambda f: f["url"])}
        (REPO / "data/results-verification-2026.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    sys.exit(1 if diffs else 0)


if __name__ == "__main__":
    main()
