const assert=require("node:assert/strict"),{validateRace,opening,officialSource,partySeats,partyName,priorSeats,partyRows,plurality,reservedNote,reasonParts,cecChars}=require("../scripts/results.js");
const g={candidates:[{id:"a",name:"甲",number:1},{id:"b",name:"乙",number:2}]},now=opening+3600000;
const p={status:"preliminary",source:"https://web.cec.gov.tw/central/article/123",published_at:new Date(opening+60000).toISOString(),valid_votes:10,candidates:[{id:"a",name:"甲",number:1,votes:5}]};
assert.ok(validateRace(p,g,1,now));assert.equal(validateRace(p,g,1,opening-1),null);
assert.equal(validateRace({...p,source:"https://cec.gov.tw.evil.test/"},g,1,now),null);
assert.equal(validateRace({...p,candidates:[{...p.candidates[0],elected:true}]},g,1,now),null);
assert.equal(validateRace({...p,candidates:[{...p.candidates[0],votes:-1}]},g,1,now),null);
assert.equal(validateRace({...p,candidates:[{...p.candidates[0],name:"乙"}]},g,1,now),null);
assert.equal(validateRace({...p,status:"final"},g,1,now),null);
const f={...p,status:"final",candidates:[{...p.candidates[0],elected:true},{id:"b",name:"乙",number:2,votes:5,elected:false}]};
assert.ok(validateRace(f,g,1,now));assert.equal(validateRace({...f,valid_votes:11},g,1,now),null);
assert.equal(validateRace({...f,candidates:f.candidates.map(c=>({...c,elected:true}))},g,1,now),null);
console.log("PASS: results release, source, candidate identity, numeric and official final status gates");
const G=[{id:"r1",...g},{id:"r2",candidates:[{id:"c",name:"丙",number:1}]}],pm={a:["甲黨","official"],b:["無","bulletin"],c:[null,"pending"]};
let s=partySeats(G,{r1:p},()=>1,pm,now);assert.equal(s.finalRaces,0);assert.equal(s.byParty.size,0);assert.equal(s.seats,2);
s=partySeats(G,{r1:f},()=>1,pm,now);assert.equal(s.finalRaces,1);assert.equal(s.finalSeats,1);assert.equal(s.byParty.get("甲黨"),1);assert.equal(s.byParty.has("無推薦政黨"),false);
const f2={...f,source:"https://web.cec.gov.tw/x",candidates:[{id:"c",name:"丙",number:1,votes:10,elected:true}]};
s=partySeats(G,{r1:f,r2:f2},()=>1,pm,now);assert.equal(s.finalRaces,2);assert.equal(s.byParty.get("政黨欄位待核"),1);
assert.equal(partySeats(G,{r1:f},()=>1,pm,opening-1).finalRaces,0);assert.equal(partyName("無"),"無推薦政黨");
console.log("PASS: party seats count only validated final results and never infer missing party labels");
const H={national:{chief_seats:[{party:"甲黨",seats:2}],council_parties:[{party:"無",seats:3}]},counties:{"01":{chief:{candidates:[{party:"甲黨",elected:true},{party:"乙黨",elected:false}]},council:{parties:[{party:"乙黨",seats:4}]}}}};
assert.equal(priorSeats(H,"all","chief").get("甲黨"),2);assert.equal(priorSeats(H,"all","council").get("無推薦政黨"),3);
assert.equal(priorSeats(H,"county","chief","01").get("乙黨"),undefined);assert.equal(priorSeats(H,"county","council","01").get("乙黨"),4);assert.equal(priorSeats(null,"all","chief").size,0);
console.log("PASS: prior-term seats come only from the official historical dataset");
{const T={candidates:10,parties:[{party:"甲黨",candidates:6},{party:"乙黨",candidates:3},{party:"無",candidates:1}]},S={races:1,finalRaces:0,byParty:new Map()};
 const r=partyRows(T,S,new Map([["甲黨",1],["丙黨",2]]));
 assert.deepEqual(r.map(x=>x.prior),[1,0,0,2],"once the prior map empties, later parties still show 0 rather than —");assert.equal(r[3].name,"丙黨");assert.equal(r[3].share,null);assert.ok(r.every(x=>x.seats===null));
 assert.ok(partyRows(T,S,new Map()).every(x=>x.prior===null),"no prior-term data at all shows —");
 const F={races:1,finalRaces:1,byParty:new Map([["乙黨",1]])};assert.deepEqual(partyRows(T,F,new Map()).map(x=>[x.name,x.seats]),[["乙黨",1],["甲黨",0],["無推薦政黨",0]],"completed scope sorts by seats with unaffiliated last");}
console.log("PASS: party table rows keep 0 for parties without prior seats");
assert.equal(plurality(["甲黨","甲黨","乙黨"]),"甲黨");assert.equal(plurality(["甲黨","乙黨"]),"__tie");assert.equal(plurality([]),null);assert.equal(plurality(null),null);
console.log("PASS: council map plurality rule (single leader, tie, none marked)");
assert.equal(reasonParts("●").join(""),"（婦女保障）");assert.equal(reasonParts("-").join(""),"（婦女保障名額排擠）");assert.equal(reasonParts("＜").join(""),"（未達最低當選票數）");assert.equal(reasonParts("◎"),null);assert.equal(reasonParts(undefined),null);
assert.ok(["●","-","＜"].every(m=>reasonParts(m).every(x=>x.replace(/[（）]/g,"").length<=2)),"word-sized pieces keep the result column narrow enough for 320px phones");
console.log("PASS: CEC mark reasons keep their wording and wrap only between words");
{const a=cecChars("江@2F97F@淵");assert.equal(a.text,"江聰淵");assert.deepEqual(a.codes,[{code:"@2F97F@",point:"U+2F97F",char:"聰",canonical:"U+8070"}]);
 const b=cecChars("王@20BB7@明");assert.equal(b.text,"王\u{20BB7}明");assert.equal(b.codes[0].canonical,"");
 assert.deepEqual(cecChars("陳@110000@文"),{text:"陳@110000@文",codes:[]});assert.deepEqual(cecChars("林@D800@"),{text:"林@D800@",codes:[]});assert.deepEqual(cecChars("李四"),{text:"李四",codes:[]});
 const h=JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname,"../data/historical-results-2022.json"),"utf8"));let n=0;
 for(const x of Object.values(h.counties))for(const v of x.chief?.candidates||[]){const r=cecChars(v.name);n+=r.codes.length;assert.ok(!/@[0-9A-F]+@/.test(r.text),v.name)}
 assert.ok(n>=1,"the 2022 data still holds the CEC code it is written with");console.log("PASS: CEC rare-character codes are shown as their canonical character ("+n+" in the 2022 chief results)")}
{// Home seat blocks (data/results-map.json) must equal what the results page computes from the validated snapshot.
 const fs=require("node:fs"),path=require("node:path"),D=f=>JSON.parse(fs.readFileSync(path.join(__dirname,"../data",f),"utf8"));
 const snap=D("results-snapshot.json"),pm=D("party-summary.json").candidates,map=D("results-map.json").council,dist=D("council-districts.json");
 const groups=[...D("published-roster.json").districts,...D("national-roster-supplement.json").districts].filter(g=>g.office==="council");
 const seatOf={};for(const c of dist.counties)for(const d of c.districts)seatOf[d.id]=d.seats;const seatsFor=g=>seatOf[g.id],t=Date.parse(snap.races["01-council-1"].published_at)+1;
 const asObj=s=>Object.fromEntries([...s.byParty].map(([k,n])=>[k,n])),fromMap=x=>Object.fromEntries(x.parties.map(p=>[partyName(p.party),p.seats]));
 let nd=0;for(const g of groups){const s=partySeats([g],snap.races,seatsFor,pm,t);if(s.finalRaces!==1)continue;assert.deepEqual(asObj(s),fromMap(map.districts[g.id]),g.id);nd++}
 for(const [code,x] of Object.entries(map.counties)){const s=partySeats(groups.filter(g=>g.county===code),snap.races,seatsFor,pm,t);assert.equal(s.finalRaces,x.final_races,code);assert.deepEqual(asObj(s),fromMap(x),code)}
 assert.equal(nd,map.final_races);console.log("PASS: home and candidate-list seat blocks equal the results-page computation for "+nd+" districts and "+Object.keys(map.counties).length+" counties");
 // Women's reserved seat note: built only from the CEC marks, with ranks by votes.
 assert.equal(reservedNote(snap.races["11-council-1"]),"本選區依婦女保障名額規定，由得票第11位之廖郁賢（●）當選；得票第10位之邱世文未當選。");
 assert.deepEqual(Object.keys(snap.races).filter(k=>reservedNote(snap.races[k])),["11-council-1"]);assert.equal(reservedNote({...snap.races["11-council-1"],status:"preliminary"}),"");assert.equal(reservedNote(null),"");
 console.log("PASS: reserved-seat note appears only where the CEC marked ● or -");
 // Regression: 彰化縣 chief — a party absent from the prior term shows 0 even after the prior map is used up.
 const H2=D("historical-results-2022.json"),ps=D("party-summary.json"),chief=[...D("published-roster.json").districts,...D("national-roster-supplement.json").districts].filter(g=>g.office==="chief"&&g.county==="09");
 const rows=partyRows(ps.counties["09"].chief,partySeats(chief,snap.races,()=>1,pm,t),priorSeats(H2,"county","chief","09"));
 assert.equal(chief.length,1);assert.ok(rows.length>1&&rows.every(x=>Number.isInteger(x.prior)),JSON.stringify(rows));console.log("PASS: 彰化縣 chief party rows show a prior-term count on every row");}
