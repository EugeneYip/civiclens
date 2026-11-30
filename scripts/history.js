"use strict";
// 113年（2024）總統副總統及立法委員選舉紀錄 (history-2024.html).
// Renders data/history-2024.json (CEC election database, imported by scripts/import_national_2024.py) and the
// county map (data/taiwan-counties-map.json). Figures are shown exactly as stored: nothing is estimated, rounded
// again or re-ordered beyond the official ballot numbers. Data goes into the page with textContent only.
(()=>{
 const $=id=>document.getElementById(id),fmt=new Intl.NumberFormat("zh-TW"),NS="http://www.w3.org/2000/svg";
 // Party colours: the same as the home page and the results page.
 const PC={"中國國民黨":"#2f5ea8","民主進步黨":"#2e9a5a","台灣民眾黨":"#23a3a6","無":"#7b848b"},col=p=>PC[p]||"#9c7f55",TIE="#d9dee0";
 const pname=p=>p==="無"?"無黨籍及未經政黨推薦":p;
 const num=x=>fmt.format(x),pct=x=>x.toFixed(2)+"%";
 function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
 function sv(tag,attrs){const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);return e}
 const sr=t=>el("span","sr",t);
 function sw(p){const s=el("span","sw");s.style.background=col(p);s.setAttribute("aria-hidden","true");return s}
 function party(p){const s=el("span","pty");s.append(sw(p),document.createTextNode(pname(p)));return s}

 // ---- Checks: render nothing unless the stored figures add up (the importer checks the same). ----
 const count=x=>Number.isSafeInteger(x)&&x>=0,share=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=100;
 const text=x=>typeof x==="string"&&x.length>0&&x.length<120;
 const area=a=>!!a&&count(a.valid)&&count(a.invalid)&&count(a.ballots)&&count(a.electors)&&share(a.turnout)&&a.valid+a.invalid===a.ballots;
 const adds=(a,list)=>Array.isArray(list)&&list.length>0&&list.every(c=>count(c.votes)&&share(c.percent))&&list.reduce((s,c)=>s+c.votes,0)===a.valid;
 const race=(a,seats)=>area(a)&&adds(a,a.candidates)&&a.candidates.every(c=>count(c.number)&&text(c.name)&&text(c.party)&&typeof c.elected==="boolean")&&a.candidates.filter(c=>c.elected).length===seats;
 function dbUrl(s){try{const u=new URL(s);return u.protocol==="https:"&&u.hostname==="db.cec.gov.tw"&&!u.username&&!u.password&&!u.port}catch{return false}}
 function valid(d){
  const P=d&&d.president,L=d&&d.legislators;if(!P||!L)return false;
  const nat=P.national;
  if(!area(nat)||!adds(nat,nat.tickets)||nat.tickets.filter(t=>t.elected===true).length!==1||!nat.tickets.every(t=>count(t.number)&&text(t.president)&&text(t.vice)&&text(t.party)))return false;
  const order=nat.tickets.map(t=>t.number).join();
  if(!Array.isArray(P.counties)||P.counties.length!==22||!P.counties.every(c=>/^\d\d$/.test(c.code)&&text(c.name)&&area(c)&&adds(c,c.tickets)&&c.tickets.map(t=>t.number).join()===order))return false;
  for(const [i,t] of nat.tickets.entries())if(P.counties.reduce((s,c)=>s+c.tickets[i].votes,0)!==t.votes)return false;
  const comp=L.composition;
  if(!Array.isArray(comp)||!comp.every(r=>text(r.party)&&count(r.regional)&&count(r.indigenous)&&count(r.party_list)&&r.regional+r.indigenous+r.party_list===r.total))return false;
  const sum=k=>comp.reduce((s,r)=>s+r[k],0);
  if(sum("total")!==113||sum("regional")!==73||sum("indigenous")!==6||sum("party_list")!==34)return false;
  if(!Array.isArray(L.regional)||L.regional.length!==73||!L.regional.every(r=>/^\d\d$/.test(r.county)&&text(r.county_name)&&count(r.number)&&r.number>0&&race(r,1)))return false;
  if(!race(L.lowland,3)||!race(L.highland,3))return false;
  const won=(rows,p)=>rows.reduce((s,r)=>s+r.candidates.filter(c=>c.elected&&c.party===p).length,0);
  if(!comp.every(r=>won(L.regional,r.party)===r.regional&&won([L.lowland,L.highland],r.party)===r.indigenous))return false;
  const pl=L.party_list;
  if(!area(pl)||!adds(pl,pl.parties)||!pl.parties.every(p=>count(p.number)&&text(p.party)&&count(p.seats))||pl.parties.reduce((s,p)=>s+p.seats,0)!==34)return false;
  if(!Array.isArray(pl.elected)||pl.elected.length!==34||!pl.elected.every(e=>text(e.name)&&count(e.rank)&&typeof e.women_quota==="boolean"))return false;
  if(!pl.parties.every(p=>pl.elected.filter(e=>e.party===p.party).length===p.seats&&(comp.find(r=>r.party===p.party)||{party_list:0}).party_list===p.seats))return false;
  const f=d.source&&d.source.files;
  return Array.isArray(f)&&f.length>0&&f.every(x=>dbUrl(x.url)&&/^[0-9a-f]{64}$/.test(x.sha256));
 }

 // ---- Shared pieces ----
 function stats(box,a){box.replaceChildren();
  for(const [k,v] of [["有效票",num(a.valid)],["無效票",num(a.invalid)],["投票數",num(a.ballots)],["選舉人數",num(a.electors)],["投票率",pct(a.turnout)]]){const d=el("div");d.append(el("dt",null,k),el("dd",null,v));box.append(d)}}
 // Tables that do not fit scroll inside a region that can take focus; tables that fit add no tab stop.
 function fit(){for(const w of document.querySelectorAll(".result-table-wrap")){
  if(w.scrollWidth>w.clientWidth+1){w.tabIndex=0;w.setAttribute("role","region");w.setAttribute("aria-label",w.dataset.label||"表格，可橫向捲動")}
  else{w.removeAttribute("tabindex");w.removeAttribute("role");w.removeAttribute("aria-label")}}}
 function wrap(table,label){const w=el("div","result-table-wrap");w.dataset.label=label+"，可橫向捲動";w.append(table);return w}
 function thead(table,cols){const h=el("thead"),tr=el("tr");for(const c of cols){const th=el("th",null,c);th.scope="col";tr.append(th)}h.append(tr);table.append(h)}
 // Swatch and party name; names of up to five characters stay on one line, as on the results page.
 function subParty(p,box){const n=pname(p);if([...n].length<=5){const s=el("span","nw");s.append(sw(p),n);box.append(s)}else box.append(sw(p),n);return box}
 // Candidates of one race, in ballot-number order: 號次, 候選人（推薦政黨）, 得票數, 得票率, 結果.
 function candTable(list,caption){
  const t=el("table","result-table cand-table");t.append(el("caption","sr",caption));thead(t,["號次","候選人","得票數","得票率","結果"]);
  const body=el("tbody");
  for(const c of list){const tr=el("tr",c.elected?"elected":null),nm=el("th",null,c.name),sub=el("span","party-sub"),sh=el("td","share",pct(c.percent)),rc=el("td");nm.scope="row";
   if(c.incumbent)nm.append(" ",el("span","tag","現任"));nm.append(subParty(c.party,sub));
   sh.style.setProperty("--w",c.percent+"%");rc.append(el("span","res",c.elected?"當選":"未當選"));
   tr.append(el("td",null,String(c.number)),nm,el("td",null,num(c.votes)),sh,rc);body.append(tr)}
  t.append(body);return wrap(t,caption)}

 // ---- President and Vice President ----
 function nameDd(name,inc){const dd=el("dd","tk-name",name);if(inc)dd.append(" ",el("span","tag","現任"));return dd}
 function president(P){
  const ol=$("pres-tickets");ol.replaceChildren();
  for(const t of P.national.tickets){
   const li=el("li","ticket"),top=el("div","tk-top"),names=el("dl","tk-names"),pp=el("p","tk-party"),votes=el("p","tk-votes"),v=el("span","tk-v"),bar=el("div","tk-bar"),fill=el("span");
   top.append(el("span","tk-no",t.number+"號"));if(t.elected)top.append(el("span","tag tag-el","當選"));
   names.append(el("dt",null,"總統"),nameDd(t.president,false),el("dt",null,"副總統"),nameDd(t.vice,false));
   pp.append(party(t.party));v.append(el("b",null,num(t.votes))," 票");votes.append(v,el("span","tk-pct",pct(t.percent)));
   bar.setAttribute("aria-hidden","true");fill.style.width=t.percent+"%";fill.style.background=col(t.party);bar.append(fill);
   li.append(top,names,pp,votes,bar);ol.append(li)}
  stats($("pres-stats"),P.national);
 }
 // The ticket with the most votes in a county, or null on a tie (none in this election).
 function leader(c){const m=Math.max(...c.tickets.map(t=>t.votes)),top=c.tickets.filter(t=>t.votes===m);return top.length===1?top[0]:null}
 function countyTable(P){
  const head=$("pc-head"),body=$("pc-rows");head.replaceChildren(head.firstElementChild);body.replaceChildren();
  for(const t of P.national.tickets){const th=el("th");th.scope="col";th.append(sw(t.party),el("span","nw",t.number+"號")," ",el("span","nw",t.president));head.append(th)}
  const tv=el("th",null,"投票率");tv.scope="col";head.append(tv);
  for(const c of P.counties){const tr=el("tr"),nm=el("th",null,c.name),top=leader(c);tr.id="pc-"+c.code;nm.scope="row";tr.append(nm);
   for(const t of c.tickets){const td=el("td",t===top?"top":null);td.append(el("span","pc-p",pct(t.percent)),sr("，"),el("span","pc-v",num(t.votes)),sr(" 票"+(t===top?"，得票最多":"")));tr.append(td)}
   tr.append(el("td","pc-t",pct(c.turnout)));body.append(tr)}
 }
 function select(code){
  for(const r of document.querySelectorAll("#pc-rows tr.pc-sel"))r.classList.remove("pc-sel");
  for(const a of document.querySelectorAll("#pc-map a.pm-sel"))a.classList.remove("pm-sel");
  const row=$("pc-"+code),a=document.querySelector('#pc-map a[data-code="'+code+'"]');if(!row)return;
  // The selected county moves to the top for its outline; the tiny counties and their tap areas stay above it.
  row.classList.add("pc-sel");if(a){const svg=a.parentNode;a.classList.add("pm-sel");svg.append(a);for(const s of svg.querySelectorAll("a[data-small]"))if(s!==a)svg.append(s)}
  row.scrollIntoView({block:"nearest",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
 }
 function countyMap(P,geo){
  const fig=$("pc-map"),cap=fig.querySelector("figcaption"),by=new Map(P.counties.map(c=>[c.name,c]));
  const shapes=geo&&geo.counties&&Object.entries(geo.counties);
  if(!shapes||shapes.length!==22||!shapes.every(([,g])=>by.has(g.name)&&typeof g.d==="string")){fig.replaceChildren(el("p","note","地圖無法載入；各縣市得票見表格。"));return}
  // The map repeats the table, so it is hidden from assistive technology and its links are out of the tab order.
  const svg=sv("svg",{viewBox:geo.viewBox,"aria-hidden":"true",focusable:"false"});
  for(const b of geo.insets||[]){const [x,y,w,h]=b.box,g=geo.counties[b.code];svg.append(sv("rect",{x,y,width:w,height:h,rx:3,class:"pm-inset"}));const t=sv("text",{x:x+4,y:y+10,class:"pm-inset-label"});t.textContent=g?g.name:"";svg.append(t)}
  // Enclosed and tiny counties last, so their edges and the wider tap area of the tiny ones stay on top;
  // the enclosing counties keep their holes (fill-rule evenodd).
  const LAST=["63000","10017","10018","10020"],SMALL=new Set(["10017","10018","10020"]),ISLES=new Set(["09007","09020","10016"]);
  shapes.sort((a,b)=>LAST.includes(a[0])-LAST.includes(b[0]));
  for(const [code,g] of shapes){const c=by.get(g.name),t=leader(c),nt=t&&P.national.tickets.find(x=>x.number===t.number),fill=nt?col(nt.party):TIE;
   const a=sv("a",{href:"#pc-"+c.code,tabindex:"-1","data-code":c.code}),p=sv("path",{d:g.d,class:"pm-county"}),tt=sv("title");
   p.style.fill=fill;if(ISLES.has(code)){p.style.stroke=fill;p.style.strokeWidth="1.6"}
   tt.textContent=g.name+"："+(nt?"得票最多為 "+nt.number+"號 "+nt.president+"・"+nt.vice+"（"+pname(nt.party)+"）"+pct(t.percent):"得票相同");
   a.append(tt,p);if(SMALL.has(code)){a.append(sv("path",{d:g.d,class:"pm-hit"}));a.dataset.small=""}
   a.addEventListener("click",e=>{e.preventDefault();select(c.code)});svg.append(a);
  }
  const lg=el("ul","pm-legend");
  for(const t of P.national.tickets){const li=el("li");li.append(sw(t.party),el("span",null,t.number+"號 "+t.president+"・"+t.vice+"（"+pname(t.party)+"）"));lg.append(li)}
  if(P.counties.some(c=>!leader(c))){const li=el("li"),s=el("span","sw");s.style.background=TIE;li.append(s,el("span",null,"得票相同"));lg.append(li)}
  fig.replaceChildren(svg,lg,cap);
 }

 // ---- Legislative Yuan ----
 function composition(L){
  const box=$("comp-seats"),bar=el("div","seat-bar"),list=el("ul","seat-list");bar.setAttribute("aria-hidden","true");
  box.replaceChildren(el("p","seat-title","113 席當選人推薦政黨"),el("p","seat-sub","區域 73 席・原住民 6 席・不分區 34 席"),bar,list);
  const body=$("comp-rows"),foot=$("comp-foot");body.replaceChildren();foot.replaceChildren();
  for(const r of L.composition){const seg=el("span"),li=el("li"),nm=el("span","seat-p",pname(r.party));seg.style.width=(r.total/113*100).toFixed(3)+"%";seg.style.background=col(r.party);bar.append(seg);
   const dot=sw(r.party);dot.className="seat-sw";li.append(dot,nm,el("span","seat-n",num(r.total)+" 席"));list.append(li);
   const tr=el("tr"),th=el("th");th.scope="row";th.append(party(r.party));tr.append(th,el("td",null,num(r.regional)),el("td",null,num(r.indigenous)),el("td",null,num(r.party_list)),el("td","sum",num(r.total)));body.append(tr)}
  const tr=el("tr"),th=el("th",null,"合計");th.scope="row";const s=k=>num(L.composition.reduce((a,r)=>a+r[k],0));
  tr.append(th,el("td",null,s("regional")),el("td",null,s("indigenous")),el("td",null,s("party_list")),el("td","sum",s("total")));foot.append(tr);
 }
 function tally(rows){const m=new Map();for(const r of rows)for(const c of r.candidates)if(c.elected)m.set(c.party,(m.get(c.party)||0)+1);return m}
 function district(r,only){
  const card=el("div","dist"),h=el("h5",null,"第"+r.number+"選舉區"),w=r.candidates.find(c=>c.elected),line=el("p","dw"),d=el("details"),sum=el("summary",null,"全部 "+r.candidates.length+" 位候選人與投票概況"),st=el("dl","stats small");
  card.id="d-"+r.county+"-"+r.number;if(only)h.append(sr("，"),el("span","dist-one","全"+r.county_name.slice(-1)+"為一選舉區"));
  line.append(el("span","tag tag-el","當選"),el("b","dw-name",w.name),party(w.party),el("span","dw-n",num(w.votes)+" 票・"+pct(w.percent)));
  stats(st,r);d.append(sum,candTable(r.candidates,r.county_name+"第"+r.number+"選舉區各候選人得票"),st);
  card.append(h,line,d);return card}
 function regional(L){
  const sel=$("reg-county"),list=$("reg-list"),out=$("reg-summary"),groups=new Map(),order=L.composition.map(r=>r.party);
  for(const r of L.regional){if(!groups.has(r.county))groups.set(r.county,{name:r.county_name,rows:[]});groups.get(r.county).rows.push(r)}
  for(const g of groups.values())g.rows.sort((a,b)=>a.number-b.number);
  const all=el("option",null,"全部縣市（"+L.regional.length+" 個選舉區）");all.value="all";sel.replaceChildren(all);
  for(const [code,g] of groups){const o=el("option",null,g.name+"（"+g.rows.length+" 個選舉區）");o.value=code;sel.append(o)}
  const want=new URLSearchParams(location.search).get("county");sel.value=want==="all"||groups.has(want)?want:groups.keys().next().value;
  const show=()=>{const keys=sel.value==="all"?[...groups.keys()]:[sel.value];list.replaceChildren();
   for(const k of keys){const g=groups.get(k),box=el("section","reg-group"),h=el("h4",null,g.name+"（"+g.rows.length+" 席）"),grid=el("div","dists");h.id="reg-"+k;box.setAttribute("aria-labelledby",h.id);
    for(const r of g.rows)grid.append(district(r,g.rows.length===1));box.append(h,grid);list.append(box)}
   const rows=keys.flatMap(k=>groups.get(k).rows),m=tally(rows),parts=[...m].sort((a,b)=>order.indexOf(a[0])-order.indexOf(b[0])).map(([p,n])=>pname(p)+" "+n+" 席");
   out.textContent=(sel.value==="all"?"全部":groups.get(sel.value).name)+" "+rows.length+" 個選舉區當選人推薦政黨："+parts.join("、")+"。";fit()};
  sel.addEventListener("change",()=>{show();try{const u=new URL(location.href);u.searchParams.set("county",sel.value);history.replaceState(null,"",u)}catch{}});
  sel.disabled=false;show();
 }
 function indigenous(L){
  for(const [key,id,label] of [["lowland","low-body","平地原住民"],["highland","high-body","山地原住民"]]){const r=L[key],box=$(id),st=el("dl","stats small");stats(st,r);
   box.replaceChildren(candTable(r.candidates,label+"立法委員各候選人得票"),st);for(const t of r.remarks||[])box.append(el("p","db-remark","中選會選舉資料庫備註："+t.replace(/^\*\s*/,"")))}
 }
 function partyList(L){
  const pl=L.party_list,body=$("pl-rows");body.replaceChildren();
  for(const p of pl.parties){const tr=el("tr",p.seats?"elected":null),nm=el("th"),sh=el("td","share",pct(p.percent)),size=pl.list_size&&count(pl.list_size[p.party])?pl.list_size[p.party]:null;nm.scope="row";
   nm.append(sw(p.party),document.createTextNode(p.party));if(size!==null)nm.append(el("span","party-sub","登記名單 "+num(size)+"\u00a0人"));sh.style.setProperty("--w",p.percent+"%");
   tr.append(el("td",null,String(p.number)),nm,el("td",null,num(p.votes)),sh,el("td","seats",num(p.seats)));body.append(tr)}
  stats($("pl-stats"),pl);
  const box=$("pl-elected");box.replaceChildren();
  for(const p of pl.parties.filter(x=>x.seats>0)){const sec=el("section","pl-group"),h=el("h5"),ol=el("ol","pl-names");h.id="pl-"+p.number;sec.setAttribute("aria-labelledby",h.id);
   h.append(sw(p.party),el("span",null,p.party),el("span","pl-n",num(p.seats)+" 席"));
   for(const e of pl.elected.filter(x=>x.party===p.party).sort((a,b)=>a.rank-b.rank)){const li=el("li");li.append(el("span","rk","第"+e.rank+"名"),el("span","pl-name",e.name));if(e.women_quota)li.append(el("span","tag","婦女保障名額"));ol.append(li)}
   sec.append(h,ol);box.append(sec)}
 }
 function sources(d){const f=d.source.files,list=$("src-list");list.replaceChildren();
  $("src-count").textContent="本頁使用 "+f.length+" 個檔案。";$("src-sum").textContent="原始資料檔網址（"+f.length+" 個）";
  for(const x of f){const li=el("li"),a=el("a",null,x.url);a.href=x.url;a.target="_blank";a.rel="noopener noreferrer";li.append(a);list.append(li)}}

 function fail(msg){const s=$("status");s.hidden=false;s.className="warn";s.textContent=msg}
 const get=u=>fetch(u).then(r=>r.ok?r.json():Promise.reject(new Error(u)));
 Promise.all([get("data/history-2024.json"),get("data/taiwan-counties-map.json").catch(()=>null)]).then(([d,geo])=>{
  if(!valid(d)){fail("資料檢核未通過，暫不顯示；請查閱中選會選舉資料庫。");return}
  president(d.president);countyTable(d.president);countyMap(d.president,geo);
  composition(d.legislators);regional(d.legislators);indigenous(d.legislators);partyList(d.legislators);sources(d);
  const s=$("status");s.textContent="";s.hidden=true;fit();
  // The page grew after the first scroll to a #fragment; return to it.
  if(location.hash.length>1){const t=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(t)t.scrollIntoView()}
 }).catch(()=>fail("資料讀取失敗，請重新整理，或直接查閱中選會選舉資料庫。"));
 let tm=0;addEventListener("resize",()=>{clearTimeout(tm);tm=setTimeout(fit,150)});
 document.addEventListener("toggle",fit,true);
})();
