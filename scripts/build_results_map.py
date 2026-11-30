"""Build data/results-map.json for the home-page county map from data/results-snapshot.json.

For each of the 22 mayor/magistrate races: the candidate with the most official votes so far
(no estimate; a tie means no leader), their party, vote share, runner-up, stations reported and
status. Status is "final" only when the CEC marked winners (snapshot status final); otherwise
"all_reported" when every station has reported, else "counting". The page words these as
當選 / 得票最高（中選會尚未標示當選） / 開票中領先.

It also totals the councillor seats by recommending party, counting only winners the CEC marked in
final races (party per data/party-summary.json, as on the results page); nothing is projected.

Usage: python3 scripts/build_results_map.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"


def load(name):
    return json.loads((DATA / name).read_text())


def main():
    snap = load("results-snapshot.json"); parties = load("party-summary.json")["candidates"]
    photos = {k: v["photo"] for k, v in load("cec-official-2026.json")["records"].items() if re.fullmatch(r"[0-9a-f]{64}", v.get("photo") or "")}
    geo = load("taiwan-counties-map.json")["counties"]
    by_name = {v["name"]: k for k, v in geo.items()}
    counties, rep_sum, tot_sum, latest = [], 0, 0, None
    for c in load("election.json")["counties"]:
        cec = by_name.get(c["name"])
        if not cec:
            raise SystemExit("no map shape for " + c["name"])
        r = snap["races"].get(c["code"] + "-chief")
        row = {"code": c["code"], "cec": cec, "name": c["name"], "status": "none"}
        if r:
            st = r.get("stations") or {}
            total = sum(v["votes"] for v in r["candidates"])
            ranked = sorted(r["candidates"], key=lambda v: -v["votes"])
            share = lambda v: round(v["votes"] / total * 100, 2) if total else 0.0
            pick = lambda v: {"id": v["id"], "name": v["name"], "party": parties.get(v["id"], ["待核"])[0], "votes": v["votes"], "share": share(v), **({"photo": photos[v["id"]]} if v["id"] in photos else {})}
            row.update(source=r["source"], published_at=r["published_at"], stations=st, valid=total)
            if r["status"] == "final":
                won = [v for v in r["candidates"] if v.get("elected")]
                row.update(status="final", leader=pick(won[0]) if len(won) == 1 else None)
            else:
                row["status"] = "all_reported" if st and st.get("reported") == st.get("total") else "counting"
                tie = len(ranked) > 1 and ranked[0]["votes"] == ranked[1]["votes"]
                row["leader"] = pick(ranked[0]) if total and not tie else None
            if len(ranked) > 1 and total:
                row["runner_up"] = pick(ranked[1])
            rep_sum += st.get("reported", 0); tot_sum += st.get("total", 0)
            latest = max(latest or r["published_at"], r["published_at"])
        counties.append(row)
    seats = {d["id"]: d["seats"] for c in load("council-districts.json")["counties"] for d in c["districts"]}
    final = [k for k in seats if snap["races"].get(k, {}).get("status") == "final"]
    tally = {}
    for k in final:
        won = [v for v in snap["races"][k]["candidates"] if v.get("elected")]
        if len(won) != seats[k]:
            raise SystemExit("winner count differs from seats in " + k)
        for v in won:
            p = parties.get(v["id"], ["待核"])[0]
            tally[p] = tally.get(p, 0) + 1
    ranked = lambda t: [{"party": p, "seats": n} for p, n in sorted(t.items(), key=lambda x: (x[0] in ("無", "待核"), -x[1], x[0]))]
    by_county, by_district = {}, {}
    for k in seats:
        code = k.split("-")[0]
        cc = by_county.setdefault(code, {"races": 0, "final_races": 0, "seats": 0, "elected": 0, "tally": {}})
        cc["races"] += 1; cc["seats"] += seats[k]
        if k not in final:
            continue
        t = {}
        for v in snap["races"][k]["candidates"]:
            if v.get("elected"):
                p = parties.get(v["id"], ["待核"])[0]
                t[p] = t.get(p, 0) + 1; cc["tally"][p] = cc["tally"].get(p, 0) + 1
        cc["final_races"] += 1; cc["elected"] += seats[k]
        by_district[k] = {"seats": seats[k], "parties": ranked(t)}
    council = {"races": len(seats), "final_races": len(final), "seats": sum(seats.values()), "elected": sum(tally.values()),
               "parties": ranked(tally),
               "counties": {k: {"races": v["races"], "final_races": v["final_races"], "seats": v["seats"], "elected": v["elected"],
                                "parties": ranked(v["tally"])} for k, v in by_county.items()},
               "districts": by_district}
    out = {"version": "0.1.82", "published_at": latest, "stations": {"reported": rep_sum, "total": tot_sum},
           "note": "依中選會計票網站各縣市長得票數；未標示當選前僅顯示目前得票最高者，當選以中選會公告為準。",
           "counties": counties, "council": council}
    (DATA / "results-map.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    print("council", council["final_races"], "/", council["races"], "final races,", council["elected"], "/", council["seats"], "seats")
    print(len(counties), "counties;", sum(1 for c in counties if c.get("leader")), "with a leader; stations", rep_sum, "/", tot_sum)


if __name__ == "__main__":
    main()
