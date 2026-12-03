"use strict";
const zhDate=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s||"");return m?(+m[1])+"年"+(+m[2])+"月"+(+m[3])+"日":s}; // 「2022-11-26」 → 「2022年11月26日」
const opening=Date.parse("2026-11-28T16:00:00+08:00");
const officialHosts=new Set(["www.cec.gov.tw","web.cec.gov.tw","info.cec.gov.tw","db.cec.gov.tw","vote.cec.gov.tw","data.cec.gov.tw"]);
function resultPhase(now){return now<opening?"投票截止後開放官方開票查詢｜11/28 16:00（臺灣時間）":"票數與當選標示取自中選會計票網站（資料時間\u00a011/29\u00a000:21）；正式當選以中選會審定公告為準。完整說明見頁末。"}
function officialSource(s){try{const u=new URL(s);return u.protocol==="https:"&&officialHosts.has(u.hostname)&&!u.username&&!u.password&&!u.port}catch{return false}}
function validCount(n){return Number.isSafeInteger(n)&&n>=0}
function validateRace(r,group,seats,now){
 if(!r||!["preliminary","final"].includes(r.status)||!officialSource(r.source)||typeof r.published_at!=="string"||!/(?:Z|[+-]\d\d:\d\d)$/.test(r.published_at))return null;
 const stamp=Date.parse(r.published_at);if(!Number.isFinite(stamp)||stamp<opening||stamp>now||now<opening)return null;
 if(!Array.isArray(r.candidates)||!validCount(seats)||seats<1)return null;
 const by=new Map(group.candidates.map(c=>[c.id,c])),seen=new Set();
 let known=0,winners=0;
 for(const v of r.candidates){
  const c=by.get(v.id);if(!c||seen.has(v.id)||v.name!==c.name||v.number!==c.number||!validCount(v.votes))return null;
  if(r.status==="final"){if(typeof v.elected!=="boolean")return null;winners+=Number(v.elected)}
  else if(v.elected!==undefined&&v.elected!==null)return null;
  seen.add(v.id);known+=v.votes;if(!Number.isSafeInteger(known))return null;
 }
 if(r.valid_votes!==null&&r.valid_votes!==undefined&&(!validCount(r.valid_votes)||known>r.valid_votes))return null;
 if(r.status==="final"&&(seen.size!==by.size||winners!==seats||!validCount(r.valid_votes)||known!==r.valid_votes))return null;
 return r;
}
function partyName(p){return p==="無"?"無推薦政黨":p==null||p==="待核"?"政黨欄位待核":p}
function partySeats(groups,races,seatsFor,partyMap,now){
 const out={races:groups.length,seats:0,finalRaces:0,finalSeats:0,byParty:new Map()};
 for(const g of groups){
  const seats=seatsFor(g);if(validCount(seats))out.seats+=seats;
  const r=validateRace(races?.[g.id],g,seats,now);if(!r||r.status!=="final")continue;
  out.finalRaces++;out.finalSeats+=seats;
  for(const v of r.candidates)if(v.elected){const k=partyName(partyMap?.[v.id]?.[0]);out.byParty.set(k,(out.byParty.get(k)||0)+1)}
 }
 return out;
}
function priorSeats(h,scope,role,code){
 const m=new Map();if(!h)return m;
 const add=(p,n)=>{const k=partyName(p);m.set(k,(m.get(k)||0)+n)};
 if(scope==="all"){for(const x of role==="chief"?h.national.chief_seats:h.national.council_parties)add(x.party,x.seats)}
 else{const c=h.counties[code];if(!c)return m;if(role==="chief")for(const x of c.chief.candidates){if(x.elected)add(x.party,1)}else for(const x of c.council.parties)add(x.party,x.seats)}
 return m;
}
// Rows of the party table. Whether the prior-term column has data is decided once, before rows are
// matched: a party with no prior seats shows 0, and "—" only when no prior-term data exists at all.
function partyRows(t,s,prior){
 const hasPrior=prior.size>0,left=new Map(prior),done=s.races>0&&s.finalRaces===s.races,last=x=>["無推薦政黨","政黨欄位待核"].includes(partyName(x.party));
 const list=done?[...t.parties].sort((a,b)=>last(a)-last(b)||(s.byParty.get(partyName(b.party))||0)-(s.byParty.get(partyName(a.party))||0)||(partyName(a.party)<partyName(b.party)?-1:partyName(a.party)>partyName(b.party)?1:0)):t.parties;  // ties by name, as in the seat panels and home blocks
 const seat=name=>s.finalRaces?s.byParty.get(name)||0:null,out=[];
 for(const x of list){const name=partyName(x.party);out.push({name,candidates:x.candidates,share:x.candidates/t.candidates*100,seats:seat(name),prior:hasPrior?left.get(name)||0:null});left.delete(name)}
 for(const [name,n] of left)if(n)out.push({name,candidates:0,share:null,seats:seat(name),prior:n});
 return out;
}
// Party with the most CEC-marked winners in a district; "__tie" when several share the most; null when none are marked.
function plurality(parties){
 if(!Array.isArray(parties)||!parties.length)return null;
 const n=new Map();for(const p of parties)n.set(p,(n.get(p)||0)+1);
 const top=[...n].sort((a,b)=>b[1]-a[1]);return top.length===1||top[0][1]>top[1][1]?top[0][0]:"__tie";
}
// Factual note for a final race that carries the CEC women's reserved-seat marks (● elected, - displaced); ranks by votes.
function reservedNote(race){
 if(race?.status!=="final"||!Array.isArray(race.candidates))return "";
 const rank=v=>1+race.candidates.filter(x=>x.votes>v.votes).length;
 const pick=(m,el)=>race.candidates.filter(v=>v.mark===m&&v.elected===el).sort((a,b)=>rank(a)-rank(b)).map(v=>"得票第"+rank(v)+"位之"+v.name);
 const won=pick("●",true),out=pick("-",false);if(!won.length&&!out.length)return "";
 return "本選區依婦女保障名額規定，"+(won.length?"由"+won.map(x=>x+"（●）").join("、")+"當選":"")+(won.length&&out.length?"；":"")+(out.length?out.join("、")+"未當選":"")+"。";
}
// Reason shown under a CEC mark, split at word boundaries so a narrow result column can wrap it without breaking words.
// The CEC database writes a character outside its code page as @XXXXX@, the character's Unicode code point in hex. A name is
// shown with the canonical (NFC) form of that code point, so the compatibility ideograph U+2F97F appears as 聰 (U+8070),
// which every Chinese font has; the codes are returned so the page can say what the database wrote.
function cecChars(t){const codes=[];const text=String(t).replace(/@([0-9A-F]{4,6})@/g,(m,h)=>{const cp=parseInt(h,16);if(cp>0x10FFFF||cp>=0xD800&&cp<=0xDFFF)return m;const ch=String.fromCodePoint(cp).normalize("NFC");codes.push({code:m,point:"U+"+h,char:ch,canonical:ch.codePointAt(0)!==cp?"U+"+ch.codePointAt(0).toString(16).toUpperCase():""});return ch});return {text,codes}}
function reasonParts(mark){return mark==="●"?["（婦女","保障）"]:mark==="-"?["（婦女","保障","名額","排擠）"]:mark==="＜"?["（未達","最低","當選","票數）"]:null}
if(typeof module!=="undefined")module.exports={resultPhase,officialSource,validateRace,opening,partySeats,partyName,priorSeats,partyRows,plurality,reservedNote,reasonParts,cecChars};
if(typeof document!=="undefined")(()=>{
 const $=id=>document.getElementById(id),partyScope=$("party-scope"),partyOffice=$("party-office"),county=$("result-county"),office=$("result-office"),district=$("result-district"),rows=$("result-rows"),status=$("result-data-status"),summary=$("result-summary"),src=$("result-source"),headline=$("result-heading");
 const fmt=new Intl.NumberFormat("zh-TW");let data=null,refreshing=false,archived=false,announced=null;
 // One polite live region: silent on the first render, then only when the message really changes.
 function announce(msg){if(announced!==null&&msg!==announced)$("result-live").textContent=msg;announced=msg}
 // Until the first drawing, results.html keeps everything below the status line invisible (main[data-loading], set by an
 // inline script), so content does not jump when the data arrives; it is released in the same task as the drawing.
 function loaded(){$("main").removeAttribute("data-loading")}
 function update(){const now=Date.now();$("phase").textContent=resultPhase(now);if(data)render()}
 function isArchived(){const now=Date.now();return now>=opening&&data.groups.every(g=>validateRace(data.snapshot.races[g.id],g,seatsFor(g),now)?.status==="final")}
 async function refresh(){if(!data||refreshing||archived||Date.now()<opening)return;refreshing=true;try{const s=await load("results-snapshot",true);if(s?.version==="0.1.22"&&s.election_date==="2026-11-28"&&s.races&&typeof s.races==="object"&&!Array.isArray(s.races)){const valid={};for(const [k,r] of Object.entries(s.races)){const g=data.groups.find(x=>x.id===k);if(!g)continue;const seats=g.office==="chief"?1:data.districts.counties.find(x=>x.code===g.county)?.districts.find(d=>d.id===k)?.seats;if(validateRace(r,g,seats,Date.now()))valid[k]=r}const previous=data.snapshot.races;for(const [k,r] of Object.entries(previous)){if(!valid[k]||Date.parse(valid[k].published_at)<Date.parse(r.published_at)||r.status==="final"&&valid[k].status!=="final")valid[k]=r}data.snapshot={...s,races:valid};render();$("result-refresh-status").textContent="已檢查本站快照："+new Date().toLocaleTimeString("zh-TW",{timeZone:"Asia/Taipei",hour12:false})+"（臺灣時間）"}else throw Error("snapshot")}catch{$("result-refresh-status").textContent="更新未成功，保留先前有效資料。"}finally{refreshing=false}}
 function el(tag,txt){const x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;return x}
 // A card heading with its scope on a second line (a hidden 「｜」 keeps the text one phrase for screen readers and tests).
 function subHead(h,main,sub){const sep=document.createElement("span"),em=document.createElement("span");sep.className="sr";sep.textContent="｜";em.className="hsub";em.textContent=sub;h.replaceChildren(main,sep,em)}
 // Number–unit and date–time pairs stay on one line; their spaces stay ordinary ones for copying and searching.
 function nw(t){const x=el("span",t);x.className="nw";return x}
 // A person's name in word pieces (span.pw), so a narrow column breaks it only between pieces: between the Chinese and
 // romanized parts, after 「‧」「．」, at a space, or where a romanized name starts a new capital (TjakumayTagaw), or around a
 // CEC code for a rare character that cecChars() could not decode. A Chinese run of seven or more characters may still break inside, but keeps its last two characters together.
 function nameWords(t){const x=el("span");for(const part of String(t).split(/(\s+)/)){if(!part)continue;if(/^\s+$/.test(part)){x.append(part);continue}
  for(const s of part.replace(/(@[0-9A-F]{4,6}@)/g,"\n$1\n").replace(/([‧．·・])/g,"$1\n").replace(/([㐀-鿿])(?=[A-Za-z])|([A-Za-z])(?=[㐀-鿿])|([a-zß-ɏ])(?=[A-Z])/g,"$1$2$3\n").split("\n")){if(!s)continue;
   const y=el("span");if(/^[㐀-鿿]{7,}$/.test(s))y.append(s.slice(0,-2),nw(s.slice(-2)));else{y.textContent=s;y.className="pw"}x.append(y)}}return x}
 // A data row (status, seat counts): a .seps list, so no separator ends or starts a line.
 function seps(...items){const x=el("span");x.className="seps";items.forEach((t,i)=>{if(i)x.append(" ");const y=el("span");y.append(...[].concat(t));x.append(y)});return x}
 // Party names of up to five characters stay whole (「民主／進步黨」 would read as two names); longer ones may wrap.
 function shortParty(x){if([...x.textContent].length<=5)x.classList.add("nw");return x}
 function opt(select,items){select.replaceChildren(...items.map(([k,v])=>{const x=el("option",v);x.value=k;return x}));select.disabled=!items.length}
 function setDistrict(preferred){const c=data.districts.counties.find(x=>x.code===county.value);opt(district,c.districts.map(d=>[String(d.number),"第"+d.number+"選舉區｜"+d.scope]));if(c.districts.some(d=>String(d.number)===preferred))district.value=preferred;$("result-district-label").hidden=office.value!=="council"}
 function seatsFor(g){return g.office==="chief"?1:data.districts.counties.find(x=>x.code===g.county)?.districts.find(d=>d.id===g.id)?.seats}
 function renderParty(){
  const body=$("party-rows"),st=$("party-status"),tiers=$("party-tiers");body.replaceChildren();
  body.closest(".result-table-wrap").hidden=!data?.parties;if(!data?.parties){st.textContent="政黨統計未能載入；不影響上方各選區結果。";partyScope.disabled=partyOffice.disabled=true;return}
  const scope=partyScope.value,role=partyOffice.value,c=data.election.counties.find(x=>x.code===county.value);
  const t=scope==="all"?data.parties.national[role]:data.parties.counties[c.code]?.[role];if(!t)return;
  const groups=data.groups.filter(g=>g.office===role&&(scope==="all"||g.county===c.code));
  const s=partySeats(groups,data.snapshot.races,seatsFor,data.parties.candidates,Date.now());
  const where=scope==="all"?"全國":c.name,label=where+"｜"+(role==="chief"?"縣市長":"縣市議員"),office=scope==="all"?(role==="chief"?"縣市長":"縣市議員"):(role==="chief"?"長":"議員");
  subHead($("party-heading"),"政黨提名與當選席次",label);
  $("party-caption").textContent=where+office+"政黨提名與當選席次";
  st.replaceChildren(seps(nw(fmt.format(t.candidates)+" 位候選人"),["應選 ",nw(fmt.format(s.seats)+" 席")],s.finalRaces?["已開票完成並標示當選 ",nw(s.finalRaces+"／"+s.races+" 個"+(role==="chief"?"縣市":"選區")),nw("（"+s.finalSeats+" 席）")]:data.snapshot.failed?"開票資料未能載入，當選席次暫不顯示":"尚無開票完成之選區，當選席次不推估"));
  for(const r of partyRows(t,s,priorSeats(data.history,scope,role,c.code))){
   const tr=el("tr"),name=shortParty(el("th",r.name)),share=el("td");name.scope="row";
   if(r.share===null)share.textContent="—";else{share.className="share";share.style.setProperty("--w",Math.max(r.share,1).toFixed(1)+"%");share.textContent=r.share.toFixed(1)+"%"}
   tr.append(name,el("td",fmt.format(r.candidates)),share,el("td",r.seats===null?"—":fmt.format(r.seats)),el("td",r.prior===null?"—":fmt.format(r.prior)));body.append(tr)
  }
  const L=data.parties.tier_labels;tiers.textContent="政黨欄位來源："+Object.entries(t.tiers).filter(([,n])=>n).map(([k,n])=>L[k]+" "+n+" 人").join("、")+"。";
 }
 function seatPanel(box,title,sub,s,link){box.replaceChildren();box.hidden=true;if(!s||!s.races||s.finalRaces!==s.races||!validCount(s.seats)||[...s.byParty.values()].reduce((a,n)=>a+n,0)!==s.seats)return;
  const last=k=>k==="無推薦政黨"||k==="政黨欄位待核",rows=[...s.byParty].sort((a,b)=>last(a[0])-last(b[0])||b[1]-a[1]||(a[0]<b[0]?-1:a[0]>b[0]?1:0));
  const h=el("p",title);h.className="seat-title";const sm=el("p");sm.append(...[].concat(sub));sm.className="seat-sub";const bar=el("div"),list=el("ul");bar.className="seat-bar";bar.setAttribute("aria-hidden","true");list.className="seat-list";
  for(const [k,n] of rows){const c=k==="無推薦政黨"?PC["無"]:partyCol(k),seg=el("span"),li=el("li"),sw=el("span"),nm=el("span",k),num=el("span",fmt.format(n)+" 席");seg.style.width=(n/s.seats*100).toFixed(3)+"%";seg.style.background=c;bar.append(seg);sw.className="seat-sw";sw.style.background=c;nm.className="seat-p";num.className="seat-n";li.append(sw,nm,num);list.append(li)}
  box.append(h,sm,bar,list);if(link){const a=el("a",link[0]);a.href=link[1];box.append(a)}box.hidden=false}
 function seatPanels(c,role,group,number){const cb=$("county-seats"),db=$("district-seats");if(!data.parties||role!=="council"){cb.hidden=db.hidden=true;return}
  const now=Date.now(),gs=data.groups.filter(g=>g.office==="council"&&g.county===c.code);
  seatPanel(cb,c.name+"議員當選席次",seps(["應選 ",nw(fmt.format(gs.reduce((a,g)=>a+(seatsFor(g)||0),0))+" 席")],nw(gs.length+" 個選區"),"依推薦政黨"),partySeats(gs,data.snapshot.races,seatsFor,data.parties.candidates,now));
  seatPanel(db,"第"+number+"選舉區當選席次","依推薦政黨統計",group?partySeats([group],data.snapshot.races,seatsFor,data.parties.candidates,now):null)}
 // A chief race won by a sitting 11th-term legislator (data/term11-status.json): name the seat and quote the by-election
 // rule, without dates; an announced by-election (by_elections, from the CEC) is shown with its source instead.
 // Fetched with the other data and awaited before the first drawing, so the note is part of it and does not push the
 // cards below down a moment later.
 let term11=fetch("data/term11-status.json").then(r=>r.ok?r.json():null).catch(()=>null);
 function legislatorNote(c,role){
  let p=$("result-ly");if(!p){p=el("p");p.id="result-ly";p.className="ly-note";p.hidden=true;$("result-foot").after(p)}
  p.hidden=true;p.replaceChildren();if(role!=="chief")return;
  (term11||(term11=fetch("data/term11-status.json").then(r=>r.ok?r.json():null).catch(()=>null))).then(s=>{
   if(!s||!Array.isArray(s.elected_2026)||county.value!==c.code||office.value!=="chief")return;
   const e=s.elected_2026.find(x=>x&&x.race===c.code+"-chief"&&typeof x.name==="string"&&typeof x.ly_area==="string");if(!e)return;
   const law=el("a","公職人員選舉罷免法第73條 ↗"),more=el("a","113年紀錄頁：立委現況 →"),b=(s.by_elections||[]).find(x=>x&&x.district===e.ly_area&&/^\d{4}-\d{2}-\d{2}$/.test(x.date||"")&&/^https:\/\/([a-z0-9-]+\.)*cec\.gov\.tw\//.test(x.source||""));
   more.className="ly-more";law.href=s.law&&/^https:\/\/law\.moj\.gov\.tw\//.test(s.law.url||"")?s.law.url:"https://law.moj.gov.tw/";law.target="_blank";law.rel="noopener noreferrer";more.href="history-2024.html#term11";
   p.append("當選人",nw(e.name),"為現任第11屆立法委員（",nw(e.ly_area),"）。如其立委職務出缺，依",law,"，應自出缺之日起三個月內完成補選；所遺任期不足一年時不予補選。");
   if(b){const a=el("a","中選會公告 ↗");a.href=b.source;a.target="_blank";a.rel="noopener noreferrer";p.append("中選會已公告補選於 ",nw(b.date)," 投票（",a,"）。")}else p.append("中選會尚未公告補選。");
   p.append(more);p.hidden=false})}
 function renderHistory(c,role){
  legislatorNote(c,role);
  const h24=$("history-2024-link");if(h24){h24.href="history-2024.html?county="+c.code+(role==="council"?"#regional":"#president");h24.replaceChildren(el("span"));h24.firstChild.append(...["113年（2024）","總統副總統","及立法委員","選舉：",c.name+"結果 →"].map(t=>{const w=el("span",t);w.className="pw";return w}))}
  const body=$("history-rows"),head=$("history-head"),st=$("history-status");body.replaceChildren();head.replaceChildren();st.classList.remove("seps");body.closest("table").className="result-table history-table "+role;
  const h=data.history?.counties[c.code];subHead($("history-heading"),"前屆結果參考","111年"+c.name+(role==="chief"?"長":"議員（全"+c.name.slice(-1)+"）"));
  $("history-caption").textContent="111年"+c.name+(role==="chief"?"長"+(c.code==="20"?"重行":"")+"選舉各候選人結果":"議員各政黨結果");
  $("history-note").hidden=!(c.code==="20"&&role==="chief");const rn=$("history-rare");rn.hidden=true;rn.replaceChildren();
  body.closest(".result-table-wrap").hidden=!h;if(!h){st.textContent="前屆結果資料未能載入；請使用中選會選舉資料庫。";return}
  const th=(t,s="col")=>{const x=el("th",t);x.scope=s;return x};
  if(role==="chief"){const x=h.chief,rare=[];head.append(th("號次"),th("候選人"),th("得票"),th("得票率"),th("結果"));
   st.classList.add("seps");st.replaceChildren(el("span",x.election+"（"+zhDate(x.vote_date)+"）")," ",el("span","有效票 "+fmt.format(x.valid_votes))," ",el("span","投票率 "+Number(x.turnout_percent).toFixed(2)+"%"));
   for(const v of x.candidates){const tr=el("tr"),nm=th(undefined,"row"),ps=shortParty(el("span",partyName(v.party))),rc=el("td"),rt=el("span",v.elected?"當選":"未當選");ps.classList.add("party-sub");const cc=cecChars(v.name);for(const x of cc.codes)rare.push({...x,name:cc.text});nm.append(nameWords(cc.text));if(v.incumbent)nm.append(...["（時任",(c.name.endsWith("市")?"市長":"縣長")+"）"].map(t=>{const w=el("span",t);w.className="pw";return w}));nm.append(ps);rt.className="res";rc.append(rt);tr.append(el("td",String(v.number)),nm,el("td",fmt.format(v.votes)),el("td",v.percent.toFixed(2)+"%"),rc);if(v.elected)tr.className="elected";body.append(tr)}
   rn.hidden=!rare.length;rn.replaceChildren(...rare.flatMap(r=>["「"+r.name+"」之「"+r.char+"」字，選舉資料庫以罕用字代碼「",nw(r.code),"」記載（Unicode ",nw(r.point),r.canonical?"，標準等價字為 ":"",r.canonical?nw(r.canonical+"「"+r.char+"」"):"","），本站"+(r.canonical?"以標準等價字顯示":"依該代碼顯示")+"。"]))}
  else{const x=h.council;head.append(th("政黨"),th("候選人"),th("得票"),th("當選席次"));
   st.replaceChildren("111年議員選舉（含"+x.types.join("、")+"選區）：",nw(x.districts+" 個選區"),"、",nw(fmt.format(x.candidates)+" 位候選人"),"、",nw(x.seats+" 席"),"；本屆應選 ",nw(data.districts.counties.find(d=>d.code===c.code).seats+" 席"),"，選區劃分可能不同。");
   for(const v of x.parties){const tr=el("tr");tr.append(shortParty(th(partyName(v.party),"row")),el("td",fmt.format(v.candidates)),el("td",fmt.format(v.votes)),el("td",fmt.format(v.seats)));body.append(tr)}}
 }
 const PC={"中國國民黨":"#3f6fc9","民主進步黨":"#2e9a5a","台灣民眾黨":"#23a3a6","無":"#7b848b"},partyCol=p=>PC[p]||"#9c7f55",NS="http://www.w3.org/2000/svg";
 const sv=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);return e};let cmIndex=null;const cmCache={};
 async function councilMap(c,number){const box=$("council-map");if(office.value!=="council"){box.hidden=true;return}
  try{cmIndex=cmIndex||await fetch("data/council-maps/index.json").then(r=>r.ok?r.json():Promise.reject());const cec=cmIndex.counties[c.name];if(!cec){box.hidden=true;return}
   const m=cmCache[cec]||(cmCache[cec]=await fetch("data/council-maps/"+cec+".json").then(r=>r.ok?r.json():Promise.reject()));
   if(county.value!==c.code||office.value!=="council")return;drawCouncil(box,m,c,Number(district.value))}catch{if(county.value!==c.code||office.value!=="council")return;const p=el("p","選區地圖未能載入；請由上方「議員選區」選單切換選區。");p.className="note";box.replaceChildren(p);box.hidden=false}}
 function districtWinners(c,n){const g=data.groups.find(x=>x.county===c.code&&x.office==="council"&&x.number===n);if(!g)return null;const seats=data.districts.counties.find(x=>x.code===c.code)?.districts.find(d=>d.number===n)?.seats;const r=validateRace(data.snapshot.races[g.id],g,seats,Date.now());if(!r||r.status!=="final")return null;return r.candidates.filter(v=>v.elected).map(v=>data.parties?.candidates?.[v.id]?.[0]??"待核")}
 // Two-column layout (reader.css): the county overview and map stay in view beside a long district table,
 // but only when they fit the window; a taller column scrolls with the page so none of it is out of reach.
 const side=document.querySelector(".result-side"),wide=matchMedia("(min-width:960px)");
 function fitSide(){side.classList.toggle("stick",wide.matches&&office.value==="council"&&side.offsetHeight+24<=innerHeight)}
 addEventListener("resize",fitSide);
 // As on the 2024 page, a table that does not fit scrolls inside a region that takes focus; the tables are laid out
 // to fit down to 320px, so one that fits adds no tab stop. The markup keeps the stops for browsers without
 // ResizeObserver, and a table that has focus keeps its stop.
 if(window.ResizeObserver){const wraps=[...document.querySelectorAll(".result-table-wrap")];
  const fitTables=()=>{for(const w of wraps){w.dataset.label||=w.getAttribute("aria-label");
   if(w.scrollWidth>w.clientWidth+1){w.tabIndex=0;w.setAttribute("role","region");w.setAttribute("aria-label",w.dataset.label)}
   else if(document.activeElement!==w){w.removeAttribute("tabindex");w.removeAttribute("role");w.removeAttribute("aria-label")}}};
  fitTables();const ro=new ResizeObserver(fitTables);for(const w of wraps){ro.observe(w);ro.observe(w.firstElementChild)}}
 function drawCouncil(box,m,c,sel){
  // Redrawing replaces the links: keep keyboard focus on the selected district. On one-column layouts the
  // map sits below the table, so a tap brings the district selector and its results back into view, and
  // focus follows to the selector so the next Tab or swipe does not start from the map far below.
  const refocus=box.contains(document.activeElement);box.replaceChildren();
  const pick=(n,e)=>{district.value=String(n);render();if(e?.detail>0&&matchMedia("(max-width:959px)").matches){$("result-district-label").scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"});district.focus({preventScroll:true})}};
  const svg=sv("svg",{viewBox:m.viewBox,role:"group","aria-label":c.name+"議員選區地圖"});if(m.base)svg.append(sv("path",{d:m.base,class:"cm-base"}));
  let anyFinal=false;const used=new Map();
  for(const [n,x] of Object.entries(m.districts)){const num=Number(n),win=districtWinners(c,num),a=sv("a",{href:"?county="+c.code+"&office=council&district="+n,class:"cm-d"+(num===sel?" cm-sel":"")});
   const p=sv("path",{d:x.d}),top=plurality(win);if(win)anyFinal=true;if(top==="__tie"){p.style.fill="var(--cm-tie)";p.classList.add("cm-tie");used.set("__tie",1)}else if(top!==null){p.style.fill=partyCol(top);used.set(top,1)}
   if(num===sel)a.setAttribute("aria-current","true");
   const scope=data.districts.counties.find(y=>y.code===c.code)?.districts.find(d=>d.number===num);const t=sv("title");t.textContent="第"+n+"選舉區"+(scope?"｜"+scope.scope+"｜應選 "+scope.seats+" 席":"")+(top===null?"":"｜"+(top==="__tie"?"當選人最多之政黨同數":"當選人數最多："+partyName(top)));a.append(t,p);a.addEventListener("click",e=>{e.preventDefault();pick(num,e)});svg.append(a)}
  svg.append(sv("path",{d:m.towns,class:"cm-towns"}),sv("path",{d:m.borders,class:"cm-borders"}));
  if(m.districts[String(sel)])svg.append(sv("path",{d:m.districts[String(sel)].d,class:"cm-sel-outline"}));
  // Keyboard focus ring along the focused district's edge, drawn above every district (see reader.css).
  const ring=[sv("path",{class:"cm-focus-halo"}),sv("path",{class:"cm-focus-line"})],rg=sv("g",{class:"cm-focus","aria-hidden":"true"});rg.append(...ring);svg.append(rg);
  const showRing=a=>{let on=!!a;try{on=on&&a.matches(":focus-visible")}catch{}const d=on&&a.querySelector("path")?.getAttribute("d");for(const p of ring)d?p.setAttribute("d",d):p.removeAttribute("d")};
  for(const [n,x] of Object.entries(m.districts)){const t=sv("text",{x:x.label[0],y:x.label[1]+4,class:"cm-label"+(Number(n)===sel?" cm-label-sel":""),"aria-hidden":"true"});t.textContent=n;svg.append(t)}
  // The focus listeners sit on the figure, not the <svg>: Chromium makes an SVG element with focus listeners a tab
  // stop of its own, which here added a stop before the first district.
  const fig=el("figure");fig.className="cm-fig";fig.append(svg);fig.addEventListener("focusin",e=>showRing(e.target.closest?.("a.cm-d")));fig.addEventListener("focusout",()=>showRing(null));
  if(used.size){const lg=el("ul");lg.className="cm-legend";for(const k of [...used.keys()].sort((a,b)=>a==="__tie"?1:b==="__tie"?-1:0)){const li=el("li"),sw=el("span");sw.className="cm-sw"+(k==="__tie"?" cm-sw-tie":"");if(k!=="__tie")sw.style.background=partyCol(k);li.append(sw,document.createTextNode(k==="__tie"?"當選人最多之政黨同數":partyName(k)));lg.append(li)}const sl=el("li"),so=el("span");so.className="cm-sw cm-sw-sel";sl.append(so,document.createTextNode("所選選區"));lg.append(sl);fig.append(lg)}
  if(m.indigenous.length){const lab=el("p","原住民選區（範圍與區域選區重疊，地圖未繪出）");lab.className="cm-chips-label";fig.append(lab);const row=el("div");row.className="cm-chips";for(const d of m.indigenous){const b=el("button","第"+d.number+"選舉區・"+(d.scope.includes("山地")?"山地":"平地"));b.type="button";b.title=d.scope+"（應選 "+d.seats+" 席）";b.className="cm-chip"+(d.number===sel?" cm-chip-sel":"");b.setAttribute("aria-pressed",String(d.number===sel));b.addEventListener("click",e=>pick(d.number,e));row.append(b)}fig.append(row)}
  const cap=el("figcaption",(anyFinal?"各選區依中選會標示之當選人中人數最多之政黨上色（多黨同數以淺灰表示）；":"中選會尚未標示議員當選，選區暫不依政黨上色；")+"點選選區可切換。選區組成依中選會公告，底圖為內政部國土測繪中心界線（經 taiwan-atlas 轉製）"+(m.omitted.length?"；"+m.omitted.join("、")+"未繪出":"")+"。");fig.append(cap);box.append(fig);box.hidden=false;fitSide();
  if(refocus)(box.querySelector("a.cm-d[aria-current=true]")||box.querySelector(".cm-chip-sel"))?.focus({preventScroll:true})}
 // The address keeps the county, office and district, and the party table's range and office where they differ from what
 // the county and office give (party=all, party_office=…), so a reload or a shared link shows the same tables.
 function syncURL(){const u=new URL(location.href),q=u.searchParams,role=office.value;q.set("county",county.value);q.set("office",role);if(role==="council")q.set("district",district.value);else q.delete("district");
  if(partyScope.value==="all")q.set("party","all");else q.delete("party");if(partyOffice.value!==role)q.set("party_office",partyOffice.value);else q.delete("party_office");history.replaceState(null,"",u.pathname+u.search+u.hash)}
 function render(){
  const c=data.election.counties.find(x=>x.code===county.value),role=office.value,number=Number(district.value);
  const group=data.groups.find(g=>g.county===c.code&&g.office===role&&(role==="chief"||g.number===number));
  const seats=role==="chief"?1:data.districts.counties.find(x=>x.code===c.code).districts.find(d=>d.number===number)?.seats;
  const where=role==="chief"?c.name+"長":c.name+"議員第"+number+"選舉區";
  // 「臺北市｜議員」 stays on one line, so a narrow screen breaks before 第1選舉區 and the bar never ends a line (195px; V0.1.178).
  // Two word spans: the second begins with the break that .pw+.pw inserts, and the first never breaks inside.
  {const lead=el("span",c.name+"｜"+(role==="chief"?c.name.slice(-1)+"長":"議員"));lead.className="pw nw";headline.replaceChildren(lead);
   if(role!=="chief"){const d=el("span","第"+number+"選舉區");d.className="pw";headline.append(d)}}$("result-body").classList.toggle("council",role==="council");
  $("result-caption").textContent=where+"候選人得票";
  // The district's area in full (the menu above clips it on phones); each place name stays on one line.
  {const d=role==="council"?data.districts.counties.find(x=>x.code===c.code).districts.find(x=>x.number===number):null,ar=$("result-area");ar.hidden=!d?.scope;if(d?.scope)ar.replaceChildren("選區範圍：",...(d.scope.match(/[^、及]+[、及]?/g)||[]).map(nw))}
  summary.textContent="";
  rows.replaceChildren();src.hidden=true;src.removeAttribute("href");
  const race=group&&validateRace(data.snapshot.races[group.id],group,seats,Date.now());
  const st=race?.stations,stOk=st&&validCount(st.reported)&&validCount(st.total)&&st.total>0&&st.reported<=st.total;
  const allIn=stOk&&st.reported===st.total;
  summary.replaceChildren(...(group?[race?seps(["應選 ",nw(seats+" 席")],["候選人 ",nw(group.candidates.length+" 位")]):seps(nw(group.candidates.length+" 位候選人"),[nw(seats+" 席"),"（選前名冊）"])]:["尚無本選區候選人名冊"]));
  const when=race&&new Date(race.published_at).toLocaleString("zh-TW",{timeZone:"Asia/Taipei",hour12:false,month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});
  status.replaceChildren(...(race?[seps(race.status==="final"?"開票完成":allIn?(Array.isArray(race.projected)?"投票所已全部送達（依開票結果預計當選；中選會尚未標示，正式當選以中選會公告為準）":"投票所已全部送達（中選會尚未標示當選，正式當選以中選會公告為準）"):"開票中（中選會計票網站累計，尚非最終結果）",...(stOk?[["已送投票所 ",nw(fmt.format(st.reported)+"／"+fmt.format(st.total))]]:[]),[race.status==="final"?"資料時間 ":"更新 ",nw(when)," 臺灣時間"])]:[data.snapshot.failed?"開票資料未能載入；下方暫列選前候選人名冊，請重新整理，或查閱中選會計票網站。":"尚未取得可驗證官方票數；下方僅為選前候選人名冊。"]));
  if(race){src.hidden=false;src.href=race.source}
  announce("已顯示"+where+"："+(group?"應選"+seats+"席、候選人"+group.candidates.length+"位，"+(race?(race.status==="final"?"開票完成":allIn?"投票所已全部送達":"開票中"):data.snapshot.failed?"開票資料未能載入":"尚未取得官方票數"):"尚無候選人名冊"));
  const note=$("result-note"),noteText=reservedNote(race),names=new Set(noteText?race.candidates.filter(v=>v.mark==="●"||v.mark==="-").map(v=>v.name):[]);note.replaceChildren();note.hidden=!noteText;
  // Candidate names stay on one line; the rest of the sentence wraps normally.
  if(noteText){let rest=noteText;while(rest){let at=-1,hit="";for(const n of names){const i=rest.indexOf(n);if(i>=0&&(at<0||i<at)){at=i;hit=n}}if(at<0){note.append(rest);break}if(at)note.append(rest.slice(0,at));const s=el("span",hit);s.className="nw";note.append(s);rest=rest.slice(at+hit.length)}}
  // A race corrected from the CEC election database (scripts/verify_cec_db_2026.py --apply) says so, with the source and
  // the figures the tally site showed before.
  let fix=$("result-correction");if(!fix){fix=el("p");fix.id="result-correction";fix.className="ly-note";fix.hidden=true;note.after(fix)}
  fix.replaceChildren();fix.hidden=true;
  const oc=race&&race.official_correction;
  if(oc&&/^https:\/\/db\.cec\.gov\.tw\//.test(oc.source||"")&&oc.previous_votes&&typeof oc.previous_votes==="object"&&/^\d{4}-\d{2}-\d{2}$/.test(oc.checked_on||"")){
   const a=el("a","中選會選舉資料庫 ↗"),when=/T(\d\d:\d\d)/.exec(race.published_at||""),day=/^\d{4}-(\d\d)-(\d\d)/.exec(race.published_at||""),
    prev=Object.entries(oc.previous_votes).filter(([n,v])=>/^\d+$/.test(n)&&Number.isInteger(v)).map(([n,v])=>n+"號 "+fmt.format(v)+" 票");
   a.href=oc.source;a.target="_blank";a.rel="noopener noreferrer";
   fix.append(where+"得票已依",a,"正式結果更正（",nw(oc.checked_on.slice(5).split("-").map(Number).join("/")+" 核對"),"；中選會計票網站亦已更新為相同數字）。");
   if(prev.length&&when&&day){fix.append("計票網站於 "+(+day[1])+"/"+(+day[2])+" "+when[1]+" 原載：");prev.forEach((x,i)=>{if(i)fix.append("、");fix.append(nw(x))});fix.append("。")}
   fix.hidden=false}
  const votes=new Map((race?.candidates||[]).map(x=>[x.id,x]));
  const order=race?[...(group?.candidates||[])].sort((a,b)=>(votes.get(b.id)?.votes??-1)-(votes.get(a.id)?.votes??-1)||a.number-b.number):(group?.candidates||[]);
  $("result-foot").textContent=race?"依得票數排列；點選姓名可查閱候選人資料。得票率＝得票÷有效票（各候選人得票合計）"+(order.some(c=>!votes.has(c.id))?"；尚無票數者以「—」表示":"")+"。":(data.snapshot.failed?"開票資料未能載入":"尚未取得官方票數")+"，依號次排列，票數以「—」表示；點選姓名可查閱候選人資料。";
  for(const c of order){
   const tr=el("tr"),v=votes.get(c.id),name=el("th"),a=el("a");a.append(nameWords(c.name));name.scope="row";
   a.href="./?county="+county.value+"&office="+role+(role==="council"?"&district="+number:"")+"&candidate="+encodeURIComponent(c.id)+"#directory";name.append(a);if(v?.source_name&&v.source_name!==c.name){const sn=el("span","計票網站作「"+v.source_name+"」");sn.className="party-sub";name.append(sn)}const pt=data.parties?.candidates?.[c.id]?.[0];if(pt!==undefined){const ps=shortParty(el("span",partyName(pt)));ps.classList.add("party-sub");name.append(ps)}
   const pct=v&&validCount(race.valid_votes)&&race.valid_votes>0?(v.votes/race.valid_votes*100).toFixed(2)+"%":"—";
   const fin=v&&race.status==="final",rc=el("td"),rt=el("span",fin?(v.elected?"當選":"未當選"):v&&Array.isArray(race.projected)&&race.projected.includes(c.id)?"預計當選":"—"),why=fin?reasonParts(v.mark):null;rt.className="res";rc.append(rt);if(why){const w=el("span");w.className="res-why";why.forEach((s,i)=>{if(i)w.append(el("wbr"));w.append(el("span",s))});rc.append(w)}tr.append(el("td",String(c.number)),name,el("td",v?fmt.format(v.votes):"—"),el("td",pct),rc);if(v&&race.status==="final"&&v.elected)tr.className="elected";else if(v&&race.status!=="final"&&Array.isArray(race.projected)&&race.projected.includes(c.id))tr.className="projected";rows.append(tr)
  }
  const trs=[...rows.children],nEl=trs.filter(t=>t.classList.contains("elected")).length;if(nEl&&nEl<trs.length&&trs.slice(0,nEl).every(t=>t.classList.contains("elected")))trs[nEl].classList.add("cut");
  seatPanels(c,role,group,number);
  renderParty();syncURL();renderHistory(c,role);councilMap(c,number);fitSide()
 }
 const load=async (p,fresh=false)=>{const r=await fetch("data/"+p+".json",fresh?{cache:"no-cache"}:{});if(!r.ok)throw Error(p);return r.json()};
 // A council link fetches its county map with the first data, so the map is drawn in the same task as everything else and
 // the side column does not grow beside the table afterwards, pushing the cards below (V0.1.159; 0.005 to 0.011 at 1280).
 const elections=load("election"),first=new URLSearchParams(location.search);
 const firstMap=first.get("office")!=="council"?null:Promise.all([elections,fetch("data/council-maps/index.json").then(r=>r.ok?r.json():Promise.reject())]).then(([e,ix])=>{cmIndex=ix;const n=(e.counties.find(c=>c.code===first.get("county"))||e.counties[0])?.name,cec=ix.counties[n];
  return cec&&fetch("data/council-maps/"+cec+".json").then(r=>r.ok?r.json():Promise.reject()).then(m=>{cmCache[cec]=m})}).catch(()=>null);
 Promise.all([elections,load("council-districts"),load("published-roster"),load("national-roster-supplement"),load("results-snapshot").catch(()=>null),load("party-summary").catch(()=>null),load("historical-results-2022").catch(()=>null),term11,firstMap]).then(([e,d,a,b,s,p,h])=>{
  const groups=[...a.districts,...b.districts];
  if(e.counties.length!==22||d.district_count!==221||groups.length!==243||new Set(groups.map(g=>g.id)).size!==243)throw Error("roster validation");
  const partiesOk=p?.version==="0.1.26"&&p.national&&p.counties&&p.candidates&&groups.every(g=>g.candidates.every(c=>Array.isArray(p.candidates[c.id])));
  const historyOk=h?.version==="0.1.25"&&h.national&&e.counties.every(c=>h.counties?.[c.code]?.chief&&h.counties[c.code].council);
  data={election:e,districts:d,groups,parties:partiesOk?p:null,history:historyOk?h:null,snapshot:s?.version==="0.1.22"&&s.races&&typeof s.races==="object"?s:{races:{},failed:true}};
  opt(county,e.counties.map(x=>[x.code,x.name]));const q=new URLSearchParams(location.search);if(e.counties.some(c=>c.code===q.get("county")))county.value=q.get("county");office.disabled=false;if(q.get("office")==="council")office.value="council";setDistrict(q.get("district"));partyScope.value=q.get("party")==="all"?"all":"county";partyOffice.value=["chief","council"].includes(q.get("party_office"))?q.get("party_office"):office.value;archived=isArchived();document.querySelector(".tools").hidden=archived;render();loaded();refresh();
 }).catch(()=>{status.textContent="名冊未能載入；請使用中選會官方入口。";$("party-status").textContent="政黨統計未能載入。";$("history-status").textContent="前屆結果未能載入；請使用中選會選舉資料庫。";for(const w of document.querySelectorAll(".result-table-wrap"))w.hidden=true;county.disabled=office.disabled=district.disabled=true;loaded()});
 const follow=()=>{partyScope.value="county";partyOffice.value=office.value};county.addEventListener("change",()=>{setDistrict();follow();render()});office.addEventListener("change",()=>{setDistrict(district.value);follow();render()});district.addEventListener("change",render);const partyChanged=()=>{renderParty();syncURL();announce("已顯示"+$("party-caption").textContent)};partyScope.addEventListener("change",partyChanged);partyOffice.addEventListener("change",partyChanged);
 $("result-refresh").addEventListener("click",()=>{if(Date.now()<opening){$("result-refresh-status").textContent="尚未達預定開票時間。";return}refresh()});update();setInterval(()=>{if(archived)return;update();if(!document.hidden)refresh()},60000);document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!archived){update();refresh()}});
})();
