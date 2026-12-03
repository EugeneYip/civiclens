"use strict";
// 113年（2024）總統副總統及立法委員選舉紀錄 (history-2024.html).
// Renders data/history-2024.json (CEC election database, imported by scripts/import_national_2024.py) and the
// county map (data/taiwan-counties-map.json). Figures are shown exactly as stored: nothing is estimated, rounded
// again or re-ordered beyond the official ballot numbers. Data goes into the page with textContent only.
(()=>{
 const $=id=>document.getElementById(id),fmt=new Intl.NumberFormat("zh-TW"),NS="http://www.w3.org/2000/svg";
 // Party colours: the same as the home page and the results page.
 const PC={"中國國民黨":"#3f6fc9","民主進步黨":"#2e9a5a","台灣民眾黨":"#23a3a6","無":"#7b848b"},col=p=>PC[p]||"#9c7f55";
 // Map shades that follow the display mode (淺色／深色): history.css defines them per mode as six-digit hex; the
 // light values stand in if a value cannot be read.
 const LIGHT={"--h-map-base":"#ffffff","--h-map-top":"#000000","--h-tie":"#d9dee0"};
 function tone(k){const v=getComputedStyle(document.documentElement).getPropertyValue(k).trim().toLowerCase();return /^#[0-9a-f]{6}$/.test(v)?v:LIGHT[k]}
 const tie=()=>tone("--h-tie");
 // 「無」 is the database's 「無黨籍及未經政黨推薦」; the site writes 「無推薦政黨」 as on the home and results pages.
 const pname=p=>p==="無"?"無推薦政黨":p;
 const num=x=>fmt.format(x),pct=x=>x.toFixed(2)+"%";
 function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
 function sv(tag,attrs){const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);return e}
 const sr=t=>el("span","sr",t);
 // Summaries and 44px links are flex boxes, whose own text scripts/phrase.js leaves alone (it would break between any
 // two characters: 候選｜人 at 195px); in one span inside, it breaks between words (V0.1.177).
 function spanned(tag,text){const e=el(tag);e.append(el("span",null,text));return e}
 function sw(p){const s=el("span","sw");s.style.background=col(p);s.setAttribute("aria-hidden","true");return s}
 // Swatch and party name stay on one line; names of six or more characters may break once, at the word boundary
 // nearest the middle (台灣團結｜聯盟), never inside a word or between the swatch and the name. The break is a CSS zero-width
 // space with empty alternative text (span.zb), so the accessible name has no gap, as a <wbr> would add.
 const SEG=typeof Intl!=="undefined"&&typeof Intl.Segmenter==="function"?new Intl.Segmenter("zh-Hant",{granularity:"word"}):null;
 function halves(n){const a=[...n];if(a.length<6||!SEG)return [n];let at=0,best=Infinity,i=0;
  for(const {segment} of SEG.segment(n)){i+=[...segment].length;const d=Math.abs(i-a.length/2);if(i>=2&&i<=a.length-2&&d<=best){best=d;at=i}}
  return at?[a.slice(0,at).join(""),a.slice(at).join("")]:[n]}
 function pn(p,swatch=true){const s=el("span","pn"),[a,b]=halves(pname(p)),first=el("span","nw");if(swatch)first.append(sw(p));first.append(a);s.append(first);
  if(b)s.append(el("span","zb"),el("span","nw",b));return s}
 function party(p){const s=el("span","pty");s.append(pn(p));return s}
 // Candidate names: names with a separator (米甘幹．理佛克, 鄭天財 Sra‧Kacaw) break only after the separator or at
 // a space, never inside a word; other names keep the table's normal wrapping.
 // With whole set (district cards, bulletin panel titles), a name of up to five Han characters is one word span, so
 // a larger text size moves it to its own line rather than breaking it (吳｜思瑤 at 195px; V0.1.177); scripts/phrase.js
 // leaves a .pw span as it is.
 function cname(n,cls="cn",whole=false){const s=el("span",cls);if(!/[．‧・·]/.test(n)){if(whole&&/^[㐀-鿿豈-﫿]{2,5}$/.test(n))s.append(el("span","pw",n));else s.textContent=n;return s}
  let prev=false;for(const t of n.match(/[^．‧・·\s]+[．‧・·]*|[．‧・·]+|\s+/g)){if(/^\s+$/.test(t)){s.append(t);prev=false;continue}if(prev)s.append(el("span","zb"));s.append(el("span","nw",t));prev=true}
  return s}
 // Photos (data/people-2024-photos.json, from Wikimedia Commons; credits in the sources section). alt="" because
 // the name is next to every photo. All or nothing per group: the six on the tickets, and the three party chairs.
 const PHOTOS={ticket:false,chair:false,by:new Map(),used:[]};
 function photo(name,lazy,size){const x=PHOTOS.by.get(name),img=el("img","ph"+(size?" ph-"+size:""));
  img.src=x.file;img.alt="";img.width=size==="sm"?48:56;img.height=size==="sm"?60:70;img.decoding="async";if(lazy)img.loading="lazy";
  if(!PHOTOS.used.includes(name))PHOTOS.used.push(name);return img}
 function photos(j,d){
  const okUrl=(u,host)=>{try{const x=new URL(u);return x.protocol==="https:"&&(!host||x.hostname===host)&&!x.username&&!x.password&&!x.port}catch{return false}};
  const ok=x=>!!x&&text(x.person)&&typeof x.file==="string"&&/^assets\/people\/2024\/[a-z0-9-]+\.webp$/.test(x.file)&&count(x.width)&&count(x.height)&&x.width>0&&x.height>0
   &&text(x.author)&&text(x.license)&&text(x.commons_file)&&okUrl(x.commons_page,"commons.wikimedia.org")&&(x.license_url==null||okUrl(x.license_url));
  if(!j||!Array.isArray(j.photos)||typeof j.notice!=="string"||!j.notice||j.notice.length>300)return;
  for(const x of j.photos)if(ok(x)&&!PHOTOS.by.has(x.person))PHOTOS.by.set(x.person,x);
  const has=n=>PHOTOS.by.has(n);
  PHOTOS.ticket=d.president.national.tickets.every(t=>has(t.president)&&has(t.vice));
  PHOTOS.chair=Object.values(CHAIRS).every(has);
 }
 // Share bars sit under the right-aligned figure; below 1% (under a pixel in these columns) they are left out
 // rather than drawn as a stray dot.
 function bar(td,x){if(x>=1)td.style.setProperty("--w",x+"%")}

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
 // Candidates of one race, in ballot-number order: 號次, 候選人（推薦政黨）, 得票, 得票率, 結果. 「（時任立委）」 follows
 // the database's incumbent flag, worded as a historical record like the results page's 「（時任市長）」.
 function candTable(list,caption){
  const t=el("table","result-table cand-table");t.append(el("caption","sr",caption));thead(t,["號次","候選人","得票","得票率","結果"]);
  const body=el("tbody");
  for(const c of list){const tr=el("tr",c.elected?"elected":null),nm=el("th"),sub=el("span","party-sub"),sh=el("td","share",pct(c.percent)),rc=el("td");nm.scope="row";
   nm.append(cname(c.name));if(c.incumbent)nm.append(el("span","nw inc","（時任立委）"));sub.append(pn(c.party));nm.append(sub);
   bar(sh,c.percent);rc.append(el("span","res",c.elected?"當選":"未當選"));
   tr.append(el("td",null,String(c.number)),nm,el("td",null,num(c.votes)),sh,rc);body.append(tr)}
  t.append(body);return wrap(t,caption)}

 // ---- President and Vice President ----
 function president(P){
  const ol=$("pres-tickets");ol.replaceChildren();
  for(const t of P.national.tickets){
   const li=el("li","ticket"),top=el("div","tk-top"),names=el("div","tk-names"+(PHOTOS.ticket?" has-ph":"")),pp=el("p","tk-party"),votes=el("p","tk-votes"),v=el("span","tk-v"),gauge=el("div","tk-bar"),fill=el("span");
   top.append(el("span","tk-no",t.number+"號"));if(t.elected)top.append(el("span","tag tag-el","當選"));
   // Role and name sit in one box beside the photo, so at a larger text size the box moves under the photo as a whole
   // instead of the name breaking (侯友｜宜 at 130% on a 360px phone; V0.1.177).
   for(const [role,who] of [["總統",t.president],["副總統",t.vice]]){const d=el("p","tk-person"),id=el("span","tk-id");if(PHOTOS.ticket)d.append(photo(who,true));id.append(el("span","tk-role",role),el("span","tk-name",who));d.append(id);names.append(d)}
   // The count keeps its unit (「票」 alone on the last line with Very large text; V0.1.178).
   pp.append(party(t.party));v.append(el("b",null,num(t.votes)),"\u00a0票");votes.append(v,el("span","tk-pct",pct(t.percent)));
   gauge.setAttribute("aria-hidden","true");fill.style.width=t.percent+"%";fill.style.background=col(t.party);gauge.append(fill);
   li.style.setProperty("--pc",col(t.party));li.append(top,names,pp,votes,gauge);ol.append(li)}
  presidentBulletins(P);stats($("pres-stats"),P.national);
 }
 // The ticket with the most votes in a county, or null on a tie (none in this election).
 function leader(c){const m=Math.max(...c.tickets.map(t=>t.votes)),top=c.tickets.filter(t=>t.votes===m);return top.length===1?top[0]:null}
 const ticketName=t=>t.number+"號 "+t.president+"・"+t.vice;
 // 115年 results of the same county on the results page (縣市長 or 縣市議員).
 function link2026(a,c,office){a.href="results.html?county="+encodeURIComponent(c.code)+"&office="+office;a.replaceChildren(el("span",null,"115年"+c.name+(office==="chief"?"長":"議員")+"選舉結果 →"))}
 let PRES=null;
 function countyTable(P){
  const head=$("pc-head"),body=$("pc-rows");head.replaceChildren(head.firstElementChild);body.replaceChildren();
  for(const t of P.national.tickets){const th=el("th");th.scope="col";th.dataset.t=t.number;th.append(sw(t.party),el("span","nw",t.number+"號")," ",el("span","nw",t.president));head.append(th)}
  const tv=el("th",null,"投票率");tv.scope="col";head.append(tv);
  for(const c of P.counties){const tr=el("tr"),nm=el("th",null,c.name),top=leader(c),gap=margin(c);tr.id="pc-"+c.code;nm.scope="row";tr.append(nm);
   for(const t of c.tickets){const td=el("td",t===top?"top":null);td.dataset.t=t.number;td.append(el("span","pc-p",pct(t.percent)),sr("，"),el("span","pc-v",num(t.votes)),sr(" 票"+(t===top?"，得票最多":"")));
    if(t===top&&gap!==null)td.append(el("span","pc-m","差 "+num(gap)),sr("，與得票次多之一組相差 "+num(gap)+" 票"));tr.append(td)}
   tr.append(el("td","pc-t",pct(c.turnout)));body.append(tr)}
 }
 // Votes of the leading ticket minus those of the next (official counts, by subtraction); null on a tie.
 function margin(c){const v=c.tickets.map(t=>t.votes).sort((a,b)=>b-a);return v.length>1&&v[0]>v[1]?v[0]-v[1]:null}
 const motion=()=>matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth";
 // Highlights a county's row and map shape and shows its summary with a link to the 115年 results. `scroll`:
 // "row" (a map click) brings the row into view; "deep" (a link such as ?county=09#president) scrolls to the
 // summary when the summary and the row fit the window together, otherwise centres the row. Focus is left alone:
 // after the #president fragment, Tab starts in this section and the summary's link is its first stop.
 function select(code,scroll){
  const c=PRES&&PRES.counties.find(x=>x.code===code),row=$("pc-"+code);if(!c||!row)return;presCode=code;
  for(const r of document.querySelectorAll("#pc-rows tr.pc-sel"))r.classList.remove("pc-sel");
  for(const a of document.querySelectorAll("#pc-map a.pm-sel"))a.classList.remove("pm-sel");
  const a=document.querySelector('#pc-map a[data-code="'+code+'"]');
  // The selected county moves to the top for its outline; the tiny counties and their tap areas stay above it.
  row.classList.add("pc-sel");if(a){const svg=a.parentNode;a.classList.add("pm-sel");svg.append(a);for(const s of svg.querySelectorAll("a[data-small]"))if(s!==a)svg.append(s)}
  const box=$("pc-summary"),t=leader(c),nt=t&&PRES.national.tickets.find(x=>x.number===t.number),line=el("p","pcs-line"),go=el("p","back-2026"),l=el("a");
  line.append(el("b",null,c.name));
  if(nt)line.append("得票最多：",el("span","nw",ticketName(nt)),"（",pn(nt.party,false),"），",el("span","nw",pct(t.percent)),"（",el("span","nw",num(t.votes)+" 票"),"）；");else line.append("各組得票相同；");
  line.append(el("span","nw","投票率 "+pct(c.turnout)),"。");link2026(l,c,"chief");go.append(l);box.replaceChildren(line,go);box.hidden=false;
  if(scroll==="row")row.scrollIntoView({block:"nearest",behavior:motion()});
  // The ticket panels' summaries come before the county summary in the page: a fragment navigation to the summary
  // (then the address restored) makes Tab start there, so its link stays the first stop after the deep link.
  else if(scroll==="deep"){try{const u=location.href;location.replace("#pc-summary");history.replaceState(history.state,"",u)}catch{}const m=8,top=box.getBoundingClientRect().top+scrollY-m,r=row.getBoundingClientRect(),bottom=r.bottom+scrollY+m;
   scrollTo({top:Math.max(0,bottom-top<=innerHeight?top:r.top+scrollY-(innerHeight-r.height)/2),behavior:motion()})}
 }
 // Map views: 「得票最多」 colours each county by the leading ticket's party; 「N號得票率」 shades it by that ticket's
 // share, in the party's colour, with the same breaks for every ticket (each class includes its lower bound). The
 // classes run from the page's card colour (--h-map-base) through the party colour and past it (--h-map-top):
 // from white to black on the light page, and from the dark card colour to white on the dark page.
 const BREAKS=[20,30,40,50],CLASS_LABEL=["未滿 20%","20%–30%","30%–40%","40%–50%","50% 以上"];
 function mix(hex,t,base){const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),a=p(hex),b=p(base);return "#"+a.map((v,i)=>Math.round(b[i]+(v-b[i])*t).toString(16).padStart(2,"0")).join("")}
 const scale=c=>{const b=tone("--h-map-base"),t=tone("--h-map-top");return [mix(c,.2,b),mix(c,.42,b),mix(c,.66,b),c,mix(c,.64,t)]};
 const level=x=>BREAKS.filter(b=>x>=b).length;
 let MAP=null,presCode=null,regPick=null;
 // The address follows what is shown, so a reload or a copied link gives the same view: county = the county selected
 // in the presidential table and map (a link from the results page sets it, and it also picks the regional list);
 // reg = the regional list's county, only when it differs from what county alone picks; map = the map view other
 // than 「得票最多」. Written only after a reader's choice; a county from the address is kept until then.
 function syncURL(){try{const u=new URL(location.href),q=u.searchParams,sel=$("reg-county"),v=$("pc-map").dataset.view;
  if(presCode)q.set("county",presCode);
  if(regPick&&!sel.disabled){if(sel.value!==regPick(q.get("county")))q.set("reg",sel.value);else q.delete("reg")}
  if(v&&v!=="lead")q.set("map",v);else q.delete("map");
  history.replaceState(history.state,"",u)}catch{}}
 function countyMap(P,geo){
  const fig=$("pc-map"),draw=$("pm-draw"),views=$("pm-views"),by=new Map(P.counties.map(c=>[c.name,c]));
  const shapes=geo&&geo.counties&&Object.entries(geo.counties);
  if(!shapes||shapes.length!==22||!shapes.every(([,g])=>by.has(g.name)&&typeof g.d==="string")){views.hidden=true;$("pm-legend").hidden=true;draw.replaceChildren(el("p","note","地圖未能載入；各縣市得票見表格。"));return}
  // The map repeats the table, so it is hidden from assistive technology and its links are out of the tab order.
  const svg=sv("svg",{viewBox:geo.viewBox,"aria-hidden":"true",focusable:"false"}),areas=[];
  for(const b of geo.insets||[]){const [x,y,w,h]=b.box,g=geo.counties[b.code];svg.append(sv("rect",{x,y,width:w,height:h,rx:3,class:"pm-inset"}));const t=sv("text",{x:x+5,y:y+4,dy:"1em",class:"pm-inset-label"});t.textContent=g?g.name:"";svg.append(t)}
  // The island labels are sized in map units; --k (drawn width ÷ map width) keeps them at 11px however wide the map is drawn.
  if(window.ResizeObserver){const vw=svg.viewBox.baseVal.width;new ResizeObserver(()=>{const w=svg.getBoundingClientRect().width;if(w&&vw)svg.style.setProperty("--k",(w/vw).toFixed(3))}).observe(svg)}
  // Enclosed and tiny counties last, so their edges and the wider tap area of the tiny ones stay on top;
  // the enclosing counties keep their holes (fill-rule evenodd).
  const LAST=["63000","10017","10018","10020"],SMALL=new Set(["10017","10018","10020"]),ISLES=new Set(["09007","09020","10016"]);
  shapes.sort((a,b)=>LAST.includes(a[0])-LAST.includes(b[0]));
  for(const [code,g] of shapes){const c=by.get(g.name);
   const a=sv("a",{href:"#pc-"+c.code,tabindex:"-1","data-code":c.code}),p=sv("path",{d:g.d,class:"pm-county"}),tt=sv("title");
   a.append(tt,p);if(SMALL.has(code)){a.append(sv("path",{d:g.d,class:"pm-hit"}));a.dataset.small=""}
   a.addEventListener("click",e=>{e.preventDefault();select(c.code,"row");syncURL()});svg.append(a);areas.push({c,p,tt,isle:ISLES.has(code)});
  }
  draw.replaceChildren(svg);
  // The buttons are in the page from the start (no shift when the data arrive); one per ticket, in ballot order.
  const want=["lead",...P.national.tickets.map(t=>String(t.number))];
  if([...views.children].map(b=>b.dataset.view).join()!==want.join()){views.replaceChildren();
   for(const v of want){const b=el("button",null,v==="lead"?"得票最多":v+"號得票率");b.type="button";b.dataset.view=v;views.append(b)}}
  for(const b of views.children){b.disabled=false;b.addEventListener("click",()=>{paint(b.dataset.view);syncURL()})}
  const mv=new URLSearchParams(location.search).get("map");MAP={P,areas,views};paint(want.includes(mv)?mv:"lead");
 }
 function paint(view){if(!MAP)return;const {P,areas,views}=MAP,nt=P.national.tickets.find(t=>String(t.number)===view)||null,lg=$("pm-legend");
  for(const b of views.children)b.setAttribute("aria-pressed",String(b.dataset.view===(nt?view:"lead")));
  const steps=nt&&scale(col(nt.party)),i=nt&&P.national.tickets.indexOf(nt);
  for(const {c,p,tt,isle} of areas){let fill,label;
   if(nt){const t=c.tickets[i];fill=steps[level(t.percent)];label=c.name+"："+ticketName(nt)+" 得票率 "+pct(t.percent)}
   else{const t=leader(c),lt=t&&P.national.tickets.find(x=>x.number===t.number);fill=lt?col(lt.party):tie();label=c.name+"："+(lt?"得票最多為 "+ticketName(lt)+"（"+pname(lt.party)+"）"+pct(t.percent):"得票相同")}
   p.style.fill=fill;if(isle){p.style.stroke=fill;p.style.strokeWidth="1.6"}tt.textContent=label}
  $("pc-map").dataset.view=nt?view:"lead";
  // The county table, the text version of the map, marks the column of the ticket shown.
  for(const x of document.querySelectorAll(".pc-table [data-t]"))x.classList.toggle("pc-on",!!nt&&x.dataset.t===view);
  if(nt){const head=el("p","pm-lg-t"),list=el("ul","pm-scale");head.append(el("span","nw",ticketName(nt)),"（",pn(nt.party,false),"）得票率");
   steps.forEach((s,k)=>{const li=el("li"),b=el("span","pm-step");b.style.background=s;b.setAttribute("aria-hidden","true");li.append(b,el("span",null,CLASS_LABEL[k]));list.append(li)});
   lg.replaceChildren(head,list,el("p","pm-lg-n","各級含下限、不含上限。"))}
  else{const list=el("ul","pm-key");
   for(const t of P.national.tickets){const li=el("li");li.append(sw(t.party),el("span",null,ticketName(t)+"（"+pname(t.party)+"）"));list.append(li)}
   if(P.counties.some(c=>!leader(c))){const li=el("li"),s=el("span","sw");s.style.background=tie();li.append(s,el("span",null,"得票相同"));list.append(li)}
   const head=el("p","pm-lg-t","各縣市得票最多之一組");lg.replaceChildren(head,list)}
 }

 // ---- Legislative Yuan ----
 // Party chairs at the time of the election, as in the infobox of the Wikipedia article 「2024年中華民國立法委員選舉」
 // (not CEC data; the page says so next to them). 無推薦政黨 has none.
 const CHAIRS={"中國國民黨":"朱立倫","民主進步黨":"賴清德","台灣民眾黨":"柯文哲"};
 // Parliament (hemicycle) diagram: the seats in six rows, each row holding seats in proportion to its radius, filled
 // by party in the order of the composition from the left; a line marks the middle seat (過半). Decorative: the
 // party cards and the table beside it give the same figures in text.
 function hemicycle(comp){
  const N=comp.reduce((s,r)=>s+r.total,0),ROWS=6,R0=42,R1=100,radii=[...Array(ROWS)].map((_,i)=>R0+(R1-R0)*i/(ROWS-1));
  const tot=radii.reduce((a,b)=>a+b,0),raw=radii.map(r=>N*r/tot),cnt=raw.map(Math.floor);
  raw.map((x,i)=>[x-Math.floor(x),i]).sort((a,b)=>b[0]-a[0]||b[1]-a[1]).slice(0,N-cnt.reduce((a,b)=>a+b,0)).forEach(([,i])=>cnt[i]++);
  const seats=[];radii.forEach((r,i)=>{for(let j=0;j<cnt[i];j++){const a=cnt[i]>1?Math.PI*(1-j/(cnt[i]-1)):Math.PI/2;seats.push({a,r,x:r*Math.cos(a),y:-r*Math.sin(a)})}});
  seats.sort((p,q)=>q.a-p.a||p.r-q.r);
  const rad=(R1-R0)/(ROWS-1)*.44,m=R1+rad+1,half=Math.floor(N/2)+1;
  const svg=sv("svg",{viewBox:[-m,-m-9,2*m,m+rad+11].map(v=>+v.toFixed(2)).join(" "),class:"hemi","aria-hidden":"true",focusable:"false"});
  let k=0;for(const r of comp){const g=sv("g",{fill:col(r.party),"data-party":r.party});for(let n=0;n<r.total;n++){const q=seats[k++];g.append(sv("circle",{cx:q.x.toFixed(2),cy:q.y.toFixed(2),r:rad.toFixed(2)}))}svg.append(g)}
  svg.append(sv("line",{x1:0,y1:-(R0-rad-3),x2:0,y2:-(m+2),class:"hemi-half"}));
  const lab=sv("text",{x:0,y:-m-3,class:"hemi-half-t"});lab.textContent="過半 "+half+" 席";svg.append(lab);
  const big=sv("text",{x:0,y:-6,class:"hemi-n"});big.textContent=String(N);const u=sv("tspan",{class:"hemi-u",dx:2});u.textContent="席";big.append(u);svg.append(big);
  return svg}
 function composition(L){
  const box=$("comp-seats"),comp=L.composition,total=comp.reduce((s,r)=>s+r.total,0),cards=el("ul","pcards");
  for(const r of comp){const li=el("li","pcard"),hd=el("p","pcard-p"),n=el("p","pcard-n"),sn=el("span","seat-n"),br=el("p","pcard-br seps");hd.append(pn(r.party));sn.append(el("b",null,num(r.total))," 席");n.append(sn);
   br.append(el("span",null,"區域 "+num(r.regional))," ",el("span",null,"原住民 "+num(r.indigenous))," ",el("span",null,"不分區 "+num(r.party_list)));li.append(hd,n,br);
   const chair=CHAIRS[r.party];if(chair){const c=el("p","pcard-chair");c.append(el("span","pcard-cl","選舉時黨主席"));if(PHOTOS.chair)c.append(photo(chair,true,"sm"));c.append(el("span","pcard-cn",chair));li.append(c)}
   cards.append(li)}
  const note=el("p","note pcard-src"),wl=el("a",null,"「2024年中華民國立法委員選舉」條目 ↗");wl.href="https://zh.wikipedia.org/wiki/2024%E5%B9%B4%E4%B8%AD%E8%8F%AF%E6%B0%91%E5%9C%8B%E7%AB%8B%E6%B3%95%E5%A7%94%E5%93%A1%E9%81%B8%E8%88%89";wl.target="_blank";wl.rel="noopener noreferrer";
  note.append("黨主席資料取自維基百科",wl,"，非中選會資料。");
  const sub=el("p","seat-sub","區域 73 席・原住民 6 席・不分區 34 席");sub.append(sr("；過半數為 "+num(Math.floor(total/2)+1)+" 席"));
  const vis=el("div","comp-vis");vis.append(hemicycle(comp),cards);
  box.replaceChildren(el("p","seat-title",num(total)+" 席當選人推薦政黨"),sub,vis,note);
  tiles(L);
  const body=$("comp-rows"),foot=$("comp-foot");body.replaceChildren();foot.replaceChildren();
  for(const r of comp){const tr=el("tr"),th=el("th");th.scope="row";th.append(party(r.party));tr.append(th,el("td",null,num(r.regional)),el("td",null,num(r.indigenous)),el("td",null,num(r.party_list)),el("td","sum",num(r.total)));body.append(tr)}
  const tr=el("tr"),th=el("th",null,"合計");th.scope="row";const s=k=>num(comp.reduce((a,r)=>a+r[k],0));
  tr.append(th,el("td",null,s("regional")),el("td",null,s("indigenous")),el("td",null,s("party_list")),el("td","sum",s("total")));foot.append(tr);
 }
 // One square per seat: the 73 districts grouped by county (in the data's order, numbered by district), the two
 // indigenous races (winners in order of votes), then the 34 party-list seats by party in seat order and list rank.
 // A diagram, not a map: no county is drawn to its place or size. Hidden from assistive technology (the table above
 // is the text); a click on a district opens it in 區域立委 below, whose select is the keyboard path.
 const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
 // Text on a tile: white or ink, whichever contrasts more with the party colour (the same rule for every party).
 const onColour=h=>{const l=lum(h),w=1.05/(l+.05),k=(l+.05)/(lum("#111b20")+.05);return w>=k?"#ffffff":"#111b20"};
 let goDistrict=null;
 function tiles(L){
  const box=$("seat-tiles"),wrap=el("div","tiles"),order=L.composition.map(r=>r.party);wrap.setAttribute("aria-hidden","true");
  const tile=(party,label,title,data)=>{const t=el("span","tile",label),c=col(party);t.style.background=c;t.style.color=onColour(c);t.title=title;if(data){t.dataset.c=data[0];t.dataset.n=data[1];t.classList.add("tile-go")}return t};
  const group=(name,cls)=>{const g=el("div","tg"+(cls?" "+cls:"")),s=el("span","tg-s");g.append(el("span","tg-n",name),s);wrap.append(g);return s};
  let cur=null,sq=null;
  for(const r of L.regional){if(r.county!==cur){cur=r.county;sq=group(r.county_name)}
   const w=r.candidates.find(c=>c.elected);sq.append(tile(w.party,String(r.number),r.county_name+"第"+r.number+"選舉區："+w.name+"（"+pname(w.party)+"）",[r.county,r.number]))}
  wrap.append(el("span","tg-br"));
  for(const [key,label] of [["lowland","平地原住民"],["highland","山地原住民"]]){const g=group(label,"tg-ind");
   L[key].candidates.filter(c=>c.elected).sort((a,b)=>b.votes-a.votes).forEach((c,i)=>g.append(tile(c.party,String(i+1),label+"（得票第 "+(i+1)+"）："+c.name+"（"+pname(c.party)+"）")))}
  const pl=group("全國不分區","tg-pl"),el2=L.party_list.elected;
  for(const p of [...new Set(el2.map(e=>e.party))].sort((a,b)=>order.indexOf(a)-order.indexOf(b)))
   for(const e of el2.filter(x=>x.party===p).sort((a,b)=>a.rank-b.rank))pl.append(tile(p,String(e.rank),"全國不分區（"+pname(p)+"第"+e.rank+"名）："+e.name));
  wrap.addEventListener("click",e=>{const t=e.target.closest(".tile-go");if(t&&goDistrict)goDistrict(t.dataset.c,+t.dataset.n)});
  const lg=el("ul","tiles-key");for(const p of order){const li=el("li");li.append(pn(p));lg.append(li)}
  box.replaceChildren(el("p","seat-title",num(wrap.querySelectorAll(".tile").length)+" 席逐席分布"),el("p","seat-sub","區域依縣市分組，格內數字為選舉區號次；原住民依得票數排列；不分區依名單順位。"),wrap,lg,el("p","note tiles-note","示意圖：每格代表 1 席；區域立委依縣市分組，非實際地理位置或面積。"))}
 // Votes and seats by party: regional and indigenous votes are this site's sums of the official district figures
 // by the candidates' parties, and their shares this site's division of those sums by the summed valid votes;
 // party-list votes and shares are the database's; the seat share of 113 is computed here. The three ballots are
 // never added together. Shown only when the sums reconcile with the stored totals. The parties with seats come
 // first, then 無推薦政黨, then one row adding up every party without a seat, which a button opens into its parties.
 const ratio=(a,b)=>(Math.round(a*10000/b)/100).toFixed(2)+"%";
 function partyVotes(L){
  const rows=new Map(),get=p=>{if(!rows.has(p))rows.set(p,{party:p,rv:null,rs:0,iv:null,is:0,pv:null,pp:null,ps:0});return rows.get(p)};
  for(const r of L.regional)for(const c of r.candidates){const x=get(c.party);x.rv=(x.rv||0)+c.votes;if(c.elected)x.rs++}
  for(const r of [L.lowland,L.highland])for(const c of r.candidates){const x=get(c.party);x.iv=(x.iv||0)+c.votes;if(c.elected)x.is++}
  for(const p of L.party_list.parties){const x=get(p.party);x.pv=p.votes;x.pp=p.percent;x.ps=p.seats}
  const all=[...rows.values()],sum=(list,k)=>list.reduce((s,x)=>s+(x[k]||0),0),pl=L.party_list;
  const RV=L.regional.reduce((s,r)=>s+r.valid,0),IV=L.lowland.valid+L.highland.valid,SEATS=L.composition.reduce((s,r)=>s+r.total,0);
  const ok=sum(all,"rv")===RV&&sum(all,"iv")===IV&&sum(all,"pv")===pl.valid&&sum(all,"rs")===L.regional.length&&sum(all,"is")===L.lowland.seats+L.highland.seats&&sum(all,"ps")===pl.seats
   &&all.every(x=>{const c=L.composition.find(r=>r.party===x.party)||{regional:0,indigenous:0,party_list:0};return c.regional===x.rs&&c.indigenous===x.is&&c.party_list===x.ps});
  const body=$("pv-rows"),foot=$("pv-foot"),more=$("pv-more");body.replaceChildren();foot.replaceChildren();
  if(!ok){const w=body.closest(".pv-wrap");w.hidden=true;w.after(el("p","note","各政黨得票合計未能與選舉區票數核對，暫不顯示。"));return}
  const seats=x=>x.rs+x.is+x.ps,votes=x=>(x.rv||0)+(x.iv||0);
  all.sort((a,b)=>seats(b)-seats(a)||(b.pv??-1)-(a.pv??-1)||votes(b)-votes(a)||a.party.localeCompare(b.party,"zh-Hant"));
  const won=all.filter(x=>seats(x)&&x.party!=="無"),none=all.filter(x=>x.party==="無"),rest=all.filter(x=>!seats(x)&&x.party!=="無");
  // A cell: votes, then share and seats; 「—」 when the party had no candidates of that kind.
  const cell=(v,p,n)=>{const td=el("td");if(v===null){const d=el("span","pv-none","—");d.setAttribute("aria-hidden","true");td.append(d,sr("未提名"));return td}
   const sub=el("span","pv-s");sub.append(el("span","pv-p",p),el("span","pv-n"+(n?"":" pv-zero"),num(n)+" 席"));td.append(el("span","pv-v",num(v)),sub);return td};
  const total=n=>{const td=el("td","sum"+(n?"":" pv-zero")),sub=el("span","pv-s");sub.append(el("span","pv-p",ratio(n,SEATS)));td.append(el("span","pv-v",num(n)),sub);return td};
  const row=(x,th,cls)=>{const tr=el("tr",cls||null);th.scope="row";
   tr.append(th,cell(x.rv,x.rv===null?"":ratio(x.rv,RV),x.rs),cell(x.iv,x.iv===null?"":ratio(x.iv,IV),x.is),cell(x.pv,x.pv===null?"":(x.pp===null?ratio(x.pv,pl.valid):pct(x.pp)),x.ps),total(seats(x)));return tr};
  const nameCell=x=>{const th=el("th");th.append(pn(x.party));return th};
  for(const x of [...won,...none])body.append(row(x,nameCell(x)));
  // Parties without a seat: one summed row, or each party in turn. Columns where none of them had candidates stay 「—」.
  const agg={rv:rest.some(x=>x.rv!==null)?sum(rest,"rv"):null,iv:rest.some(x=>x.iv!==null)?sum(rest,"iv"):null,pv:rest.some(x=>x.pv!==null)?sum(rest,"pv"):null,pp:null,rs:0,is:0,ps:0};
  if(rest.length){const th=el("th","pv-agg-n");th.append(el("span","nw","其他 "+num(rest.length)+" 個"),el("span","zb"),el("span","nw","政黨"),el("span","party-sub","未獲席次"));body.append(row(agg,th,"pv-agg"))}
  for(const x of rest){const tr=row(x,nameCell(x),"pv-extra");tr.hidden=true;body.append(tr)}
  const tr=el("tr"),th=el("th",null,"合計");th.scope="row";
  const tot=(v,n)=>{const td=el("td"),sub=el("span","pv-s");sub.append(el("span","pv-p"),el("span","pv-n",num(n)+" 席"));td.append(el("span","pv-v",num(v)),sub);return td};
  const ts=el("td","sum"),tsub=el("span","pv-s");tsub.append(el("span","pv-p"));ts.append(el("span","pv-v",num(SEATS)),tsub);
  tr.append(th,tot(sum(all,"rv"),sum(all,"rs")),tot(sum(all,"iv"),sum(all,"is")),tot(sum(all,"pv"),sum(all,"ps")),ts);foot.append(tr);
  if(rest.length){const label=open=>(open?"合併其他 ":"逐一顯示其他 ")+num(rest.length)+" 個政黨";
   more.textContent=label(false);more.hidden=false;more.setAttribute("aria-expanded","false");
   more.onclick=()=>{const open=more.getAttribute("aria-expanded")!=="true";for(const r of body.querySelectorAll("tr.pv-extra"))r.hidden=!open;body.querySelector("tr.pv-agg").hidden=open;
    more.setAttribute("aria-expanded",String(open));more.textContent=label(open);fit()}}
 }
 function tally(rows){const m=new Map();for(const r of rows)for(const c of r.candidates)if(c.elected)m.set(c.party,(m.get(c.party)||0)+1);return m}
 // District cards: h4 under 區域立法委員 when one county is shown, h5 under each county's h4 when all are shown.
 function district(r,only,level){
  const card=el("div","dist"),h=el(level,"dist-h","第"+r.number+"選舉區"),w=r.candidates.find(c=>c.elected),line=el("p","dw"),d=el("details"),sum=spanned("summary","全部 "+r.candidates.length+" 位候選人與投票概況"),st=el("dl","stats small");
  card.id="d-"+r.county+"-"+r.number;if(only)h.append(sr("，"),el("span","dist-one","全"+r.county_name.slice(-1)+"為一選舉區"));
  const who=el("span","dw-who"),fig=el("span","dw-n");who.append(cname(w.name,"dw-name",true),sr("，"),party(w.party));fig.append(el("span","dw-v",num(w.votes)+" 票"),sr("，"),el("span","dw-p",pct(w.percent)));
  line.append(el("span","tag tag-el","當選"),who,fig);
  stats(st,r);d.append(sum,candTable(r.candidates,r.county_name+"第"+r.number+"選舉區各候選人得票"),st);
  // The county's bulletin file loads when the expansion first opens (once per county; see load()).
  const bul=el("div","bul");d.append(bul);d.addEventListener("toggle",()=>{if(d.open&&!bul.dataset.done){bul.dataset.done="1";regionalBulletins(bul,r,+level.slice(1)+1)}});
  // On wide screens an open card spans both columns (CSS); a card from the right column then moves down a row, so
  // the page scrolls by the same amount and the summary just clicked stays under the pointer.
  sum.addEventListener("click",()=>{d._top=card.getBoundingClientRect().top});
  d.addEventListener("toggle",()=>{if(d._top===undefined)return;const dy=card.getBoundingClientRect().top-d._top;d._top=undefined;if(Math.abs(dy)>1)window.scrollBy({top:dy,behavior:"instant"})});
  card.append(h,line,d);return card}
 // Party, seats, kept on one line: 「中國國民黨 5 席」.
 function seatItems(box,pairs,unit){pairs.forEach(([p,n],i)=>{if(i)box.append("、");box.append(el("span","nw",pname(p)+" "+num(n)+unit))})}
 function regional(L){
  const sel=$("reg-county"),list=$("reg-list"),out=$("reg-summary"),back=$("reg-2026"),groups=new Map(),order=L.composition.map(r=>r.party);
  for(const r of L.regional){if(!groups.has(r.county))groups.set(r.county,{name:r.county_name,rows:[]});groups.get(r.county).rows.push(r)}
  for(const g of groups.values())g.rows.sort((a,b)=>a.number-b.number);
  const all=el("option",null,"全部縣市（"+L.regional.length+" 個選舉區）");all.value="all";sel.replaceChildren(all);
  for(const [code,g] of groups){const o=el("option",null,g.name+"（"+g.rows.length+" 個選舉區）");o.value=code;sel.append(o)}
  regPick=code=>code==="all"||groups.has(code)?code:groups.keys().next().value;
  const q=new URLSearchParams(location.search),r=q.get("reg");sel.value=r==="all"||groups.has(r)?r:regPick(q.get("county"));
  // The select names the county and its number of districts; the summary adds only the seats by party, and
  // county headings appear only when every county is listed.
  const show=()=>{const all=sel.value==="all",keys=all?[...groups.keys()]:[sel.value];list.replaceChildren();
   for(const k of keys){const g=groups.get(k),grid=el("div","dists");
    for(const r of g.rows)grid.append(district(r,g.rows.length===1,all?"h5":"h4"));
    if(all){const box=el("section","reg-group"),h=el("h4",null,g.name+"（"+g.rows.length+" 席）");h.id="reg-"+k;box.setAttribute("aria-labelledby",h.id);box.append(h,grid);list.append(box)}else list.append(grid)}
   const rows=keys.flatMap(k=>groups.get(k).rows),pairs=[...tally(rows)].sort((a,b)=>order.indexOf(a[0])-order.indexOf(b[0]));
   out.replaceChildren("當選人推薦政黨：");seatItems(out,pairs," 席");out.append("。");
   const c=all?null:{code:sel.value,name:groups.get(sel.value).name};back.hidden=!c;if(c)link2026(back.firstElementChild,c,"council");fit()};
  sel.addEventListener("change",()=>{show();syncURL()});
  sel.disabled=false;show();
  // From the seat tiles: select the county, then bring its district card into view and focus it.
  goDistrict=(code,n)=>{if(!groups.has(code))return;if(sel.value!==code){sel.value=code;sel.dispatchEvent(new Event("change"))}
   const card=$("d-"+code+"-"+n);if(!card)return;card.tabIndex=-1;card.scrollIntoView({block:"center",behavior:motion()});card.focus({preventScroll:true})};
 }
 function indigenous(L){
  for(const [key,id,label] of [["lowland","low-body","平地原住民"],["highland","high-body","山地原住民"]]){const r=L[key],box=$(id),st=el("dl","stats small");stats(st,r);
   box.replaceChildren(candTable(r.candidates,label+"立法委員各候選人得票"),st);for(const t of r.remarks||[])box.append(el("p","db-remark","中選會選舉資料庫備註："+t.replace(/^\*\s*/,"")))}
  indigenousBulletins(L);
 }
 function partyList(L){
  const pl=L.party_list,body=$("pl-rows");body.replaceChildren();
  for(const p of pl.parties){const tr=el("tr",p.seats?"elected":null),nm=el("th"),sh=el("td","share",pct(p.percent)),size=pl.list_size&&count(pl.list_size[p.party])?pl.list_size[p.party]:null;nm.scope="row";
   nm.append(pn(p.party));if(size!==null)nm.append(el("span","party-sub","登記名單 "+num(size)+"\u00a0人"));bar(sh,p.percent);
   tr.append(el("td",null,String(p.number)),nm,el("td",null,num(p.votes)),sh,el("td","seats",num(p.seats)));body.append(tr)}
  stats($("pl-stats"),pl);
  const box=$("pl-elected");box.replaceChildren();
  for(const p of pl.parties.filter(x=>x.seats>0)){const sec=el("section","pl-group"),h=el("h5"),ol=el("ol","pl-names");h.id="pl-"+p.number;sec.setAttribute("aria-labelledby",h.id);
   h.append(pn(p.party),el("span","pl-n",num(p.seats)+" 席"));
   for(const e of pl.elected.filter(x=>x.party===p.party).sort((a,b)=>a.rank-b.rank)){const li=el("li");li.append(el("span","rk","第"+e.rank+"名"),cname(e.name,"pl-name"));if(e.women_quota)li.append(el("span","tag","婦女保障名額"));ol.append(li)}
   sec.append(h,ol);box.append(sec)}
  partyBulletins(pl);
 }
 // How the 34 party-list seats follow from the votes (公職人員選舉罷免法第67條): parties at 5% or more of the valid
 // party votes share the seats by their votes among those parties; ratios and products to four decimals (fifth
 // rounded half up), integer seats first, then the largest remainders. Shown only when the result equals the
 // official seats; otherwise (or on a tie at the last remainder, decided by lot) the explanation is hidden.
 function allocation(L){
  const pl=L.party_list,box=$("pl-alloc"),out=$("pl-alloc-body"),S=pl.seats;
  const r4=(a,b)=>Math.floor((a*20000+b)/(2*b)),dec=x=>(x/10000).toFixed(4);
  const q=pl.parties.filter(p=>r4(p.votes,pl.valid)>=500),sum=q.reduce((s,p)=>s+p.votes,0);
  const rows=q.map(p=>{const r=r4(p.votes,sum),prod=r*S;return {p,r,prod,int:Math.floor(prod/10000),rem:prod%10000,extra:0}});
  const left=S-rows.reduce((s,x)=>s+x.int,0),byRem=[...rows].sort((a,b)=>b.rem-a.rem);
  const women=p=>pl.elected.filter(e=>e.party===p.party&&e.gender==="女").length,hasGender=pl.elected.every(e=>e.gender==="女"||e.gender==="男");
  for(let i=0;i<left;i++)if(byRem[i])byRem[i].extra=1;
  const ok=q.length>0&&left>=0&&left<=rows.length&&!(left>0&&left<rows.length&&byRem[left-1].rem===byRem[left].rem)
   &&rows.every(x=>x.int+x.extra===x.p.seats)&&pl.parties.every(p=>q.includes(p)||p.seats===0);
  if(!ok){box.hidden=true;out.replaceChildren();return}
  // 席次 = integer part, plus one seat for each of the largest remainders.
  const t=el("table","result-table al-table"),body=el("tbody");t.append(el("caption","sr","不分區席次分配計算"));thead(t,["政黨","得票比率",S+" × 比率","席次"]);
  for(const x of rows){const tr=el("tr"),th=el("th"),st=el("td","sum"),how=el("span","al-how");th.scope="row";th.append(pn(x.p.party));
   how.append(el("span","nw","整數 "+num(x.int)));if(x.extra)how.append(el("span","nw","＋剩餘 "+num(x.extra)));
   st.append(el("span","al-n",num(x.int+x.extra)),sr("："),how);
   tr.append(th,el("td",null,dec(x.r)),el("td",null,dec(x.prod)),st);body.append(tr)}
  t.append(body);
  const p1=el("p"),p2=el("p"),names=rows.map(x=>pname(x.p.party));
  p1.append("得票比率達 5% 以上之政黨："+names.join("、")+"，政黨票合計 ",el("span","nw",num(sum)+" 票"),"；其餘 "+(pl.parties.length-q.length)+" 個政黨未達 5%，不予分配，其得票不列入計算。");
  const got=byRem.filter(x=>x.extra).map(x=>pname(x.p.party)+"（剩餘數 0."+String(x.rem).padStart(4,"0")+"）");
  p2.append("依整數分配 "+num(S-left)+" 席"+(left?"，剩餘 "+left+" 席依剩餘數大小分配予"+got.join("、"):"")+"；計算結果與中選會選舉資料庫所載當選席次相同。");
  const p3=el("p");if(hasGender)p3.append("各政黨當選人中之婦女人數："+rows.map(x=>pname(x.p.party)+" "+num(women(x.p))+" 人（共 "+num(x.p.seats)+" 人）").join("、")+"。");
  out.replaceChildren(p1,wrap(t,"不分區席次分配計算表"),p2);if(hasGender)out.append(p3);box.hidden=false;
 }
 // ---- Election bulletins (選舉公報; data/bulletins-2024/, built by scripts/import_bulletins_2024.py) ----
 // The candidates' and parties' own entries in the CEC bulletins, transcribed word for word from the CEC open-data
 // archive (the CEC's direct bulletin addresses no longer open). This site checks none of it, and every panel says so.
 // Panels are closed <details>; their data load only when one is opened (a district's expansion for the regional
 // races) and are kept per file. Items that allege illegal acts by identifiable people are stored as WITHHELD.
 const WITHHELD="〔本項指涉可辨識之第三人違法，依本站原則不刊登全文，請見公報原文〕";
 // Names compare by their Han characters only, since romanised indigenous names are spelt and spaced differently.
 const han=s=>(String(s).match(/[\u3400-\u9fff\uf900-\ufaff]/g)||[]).join("");
 const same=(a,b)=>{const x=han(a),y=han(b);return x||y?x===y:String(a).trim()===String(b).trim()};
 const strs=a=>Array.isArray(a)&&a.every(x=>typeof x==="string"&&x.length>0);
 const secs=a=>Array.isArray(a)&&a.every(s=>!!s&&(s.heading==null||typeof s.heading==="string")&&(s.group==null||typeof s.group==="string")&&Array.isArray(s.items)&&s.items.every(i=>!!i&&typeof i.text==="string"));
 const okPolicy=r=>!!r&&(r.headline==null||typeof r.headline==="string")&&secs(r.policy)&&secs(r.intro)&&secs(r.record)&&(r.omitted==null||strs(r.omitted));
 const okPerson=p=>!!p&&typeof p.name==="string"&&strs(p.education)&&strs(p.experience);
 const okCand=c=>okPolicy(c)&&okPerson(c)&&count(c.number)&&count(c.page)&&c.page>0;
 const okFile=f=>!!f&&typeof f.path==="string"&&/^113\/\S/.test(f.path);
 const okHttps=(u,host)=>{try{const x=new URL(u);return x.protocol==="https:"&&(!host||x.hostname===host)&&!x.username&&!x.password&&!x.port}catch{return false}};
 const okSource=s=>!!s&&!!s.archive&&okHttps(s.archive.url,"data.cec.gov.tw")&&count(s.archive.bytes)&&s.archive.bytes>0;
 // 2024-02-01 → 2024年2月1日
 const ymd=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s||"");return m?(+m[1])+"年"+(+m[2])+"月"+(+m[3])+"日":null};
 // One request per file. A missing file (404: not yet transcribed) resolves to null and stays cached; other
 // failures are dropped from the cache, so opening the panel again retries.
 const FILES=new Map();
 function load(u){if(!FILES.has(u)){const p=fetch(u).then(r=>r.status===404?null:r.ok?r.json():Promise.reject(new Error(u)));FILES.set(u,p);p.catch(()=>FILES.delete(u))}return FILES.get(u)}
 // Members of the 11th Legislative Yuan (立法院 open data), including those who joined later from the party lists.
 // Without the file the panels leave out the term lines and keep everything else.
 function members(){return load("data/legislators-term11.json").then(j=>j&&Array.isArray(j.members)?j.members.filter(m=>!!m&&text(m.name)&&text(m.party)&&ymd(m.onboard)&&typeof m.left==="boolean"&&(!m.left||ymd(m.leave_date))&&(m.page==null||okHttps(m.page,"www.ly.gov.tw"))):null).catch(()=>null)}
 const memberOf=(ms,name,party)=>ms&&ms.find(m=>same(m.name,name)&&(!party||m.party===party))||null;
 // Headings continue the level of the place the panel sits in; past h6 they become bold paragraphs.
 const hx=(level,cls,t)=>el(level<=6?"h"+level:"p",cls,t);
 function bsec(level,title){const s=el("section","bp-sec");s.append(hx(level,"bp-t",title));return s}
 function blist(texts){const ul=el("ul","bp-list");for(const t of texts)ul.append(el("li",t===WITHHELD?"bp-wh":null,t));return ul}
 const prose=items=>items.map(i=>i.text).reduce((a,t)=>a+(a&&!/[。！？；：」』）!?…]$/.test(a)?"　":"")+t,"");
 // Sections in the bulletin's order: a heading repeated by the next section (another group under it) is shown once.
 function sections(s,list,level){let last=null;
  for(const x of list){if(x.heading&&x.heading!==last)s.append(hx(level,"bp-h",x.heading));last=x.heading;if(x.group)s.append(el("p","bp-g",x.group));if(x.items.length)s.append(blist(x.items.map(i=>i.text)))}}
 function policyPart(r,level,who){const s=bsec(level,"政見");
  if(r.headline)s.append(el("p","bp-head",r.headline));
  for(const x of r.intro){if(x.heading)s.append(el("p","bp-g",x.heading));const t=prose(x.items);if(t)s.append(el("p",t===WITHHELD?"bp-wh":"bp-intro",t))}
  sections(s,r.policy,level+1);
  if(!r.headline&&!r.intro.length&&!r.policy.length)s.append(el("p","bp-empty",r.record.length?"公報政見欄僅列"+who+"自述之過往成果，見「政績與政見履行」。":"公報此欄空白"));
  if(r.image_policy===true)s.append(el("p","bp-note","政見原為圖片，本站依原圖逐字轉錄。"));
  return s}
 // 學歷 or 經歷 of one or more people (the president's panel covers the ticket).
 function listPart(level,title,people,key){const s=bsec(level,title);
  for(const p of people){if(p.label)s.append(el("p","bp-g",p.label));s.append(p[key].length?blist(p[key]):el("p","bp-empty","公報此欄空白"))}
  return s}
 // A member's term: 「第11屆立法委員：2024年2月1日就職」, a later start 「遞補，…就職」, and the end if they left.
 function term(m,sub){const p=el("p","bp-ly");p.append(el("span","nw",sub?"遞補，":"第11屆立法委員："),el("span","nw",ymd(m.onboard)+"就職"));
  if(m.left)p.append("；",el("span","nw",ymd(m.leave_date)+" "+(m.leave_reason||"離職")));p.append("。");return p}
 function lyLink(m){if(!m.page)return null;const a=el("a","bp-out","立法院委員資訊 ↗");a.href=m.page;a.target="_blank";a.rel="noopener noreferrer";return a}
 function recordPart(r,level,ms,who){const s=bsec(level,"政績與政見履行");
  if(r.record.length){s.append(el("p","bp-lab","公報自述政績（"+who+"自述，本站未查證）"));sections(s,r.record,99)}
  for(const m of ms){s.append(term(m,false));const a=lyLink(m);if(a){const p=el("p","bp-link");p.append(a);s.append(p)}}
  s.append(el("p","bp-empty","本站尚未收錄經查核的政見履行紀錄"));return s}
 // Notes on the whole record: a low-resolution original opens the panel; what the privacy rule left out precedes the source.
 const lowNote=r=>r.low_resolution===true?[el("p","bp-note bp-low","公報原圖解析度低，個別字可能有誤，請以公報原件為準。")]:[];
 const recordNotes=r=>r.omitted&&r.omitted.length?[el("p","bp-note","本筆依本站隱私原則略去："+r.omitted.join("、")+"。")]:[];
 function sourcePart(src,file,pages,extra){const box=el("div","bp-src"),p=el("p"),a=el("a",null,"113選舉公報.zip");a.href=src.archive.url;
  // The path breaks only after a slash, so a file name such as 「….pdf」 is not split.
  const path=el("span","bp-path");file.path.replace(/^113\//,"").split("/").forEach((seg,i,all)=>{path.append(seg+(i<all.length-1?"/":""));if(i<all.length-1)path.append(el("span","zb"))});
  p.append("公報原件：中選會開放資料〈",a,"〉（約 "+Math.round(src.archive.bytes/1e6)+" MB）內 ",path,"，第 "+pages.join("、")+" 頁。");
  box.append(p);if(extra)box.append(extra);
  box.append(el("p",null,"本站逐字轉錄，未查證內容；學歷、經歷為候選人自填。中選會原公報網址已無法開啟，說明見「資料來源」。"));return box}
 // A closed panel; its body says it is loading until the data arrive.
 function shell(cls){const d=el("details","bp"+(cls?" "+cls:"")),s=el("summary","bp-s"),b=el("div","bp-body");d.append(s,b);return {d,s,b}}
 const wait=b=>b.replaceChildren(el("p","bp-wait","讀取公報資料…"));
 // An optional tail (a count) is kept whole and may only move to its own line.
 const what=(t,who,tail)=>{const w=el("span","bp-what",t);if(tail)w.append(el("span","zb"),tail);return who?[sr(who+"："),w]:[w]};
 function candSummary(s,c){const l=el("span","bp-sl");l.append(el("span","bp-no",c.number+"號"),sr(" "),cname(c.name,"bp-name",true));if(c.elected)l.append(sr("，"),el("span","tag","當選"));s.append(l,sr("，"),...what("政見、學歷、經歷"))}
 // One candidate's panel body: 政見, 學歷, 經歷, 政績與政見履行, then the source.
 function candBody(b,rec,o){const people=o.people||[rec];
  b.replaceChildren(...lowNote(rec));if(o.lead)b.append(o.lead);
  b.append(policyPart(rec,o.level,"候選人"),listPart(o.level,"學歷",people,"education"),listPart(o.level,"經歷",people,"experience"),recordPart(rec,o.level,o.terms||[],"候選人"));
  b.append(...recordNotes(rec),sourcePart(o.src,o.file,[rec.page],o.extra))}
 // Panels that share one file: the first one opened loads it for all of them; fill(panel, data) renders each.
 function lazy(panels,get,fill){let state=0;
  const go=()=>{if(state)return;state=1;for(const p of panels)wait(p.b);
   get().then(data=>{state=2;for(const p of panels)fill(p,data)}).catch(e=>{console.warn(e);state=0;for(const p of panels)p.b.replaceChildren(el("p","bp-empty","公報資料未能載入；請收合後再展開重試。"))})};
  for(const p of panels){wait(p.b);p.d.addEventListener("toggle",()=>{if(p.d.open)go()})}}
 // t is given only for a file that does not exist (404); a record that is absent from a loaded file, or fails the
 // checks above, is one the importer's tests guarantee, so the file itself is in doubt and nothing is shown.
 const missing=(b,t)=>b.replaceChildren(el("p","bp-empty",t||"本筆公報資料檢核未通過，暫不顯示"));
 // President: one panel under each ticket for both candidates; 學歷 and 經歷 come from the CEC's bulletin CSV.
 function presidentBulletins(P){
  // Below the three ticket cards, full width, so the long texts read comfortably on wide screens.
  // Each name is kept whole and the line may break only after 「・」, as in the key results (欣｜盈 at 195px; V0.1.177).
  const box=$("pres-bul");box.replaceChildren();const panels=P.national.tickets.map((t,i)=>{const p=shell("bp-ticket"),l=el("span","bp-sl"),bn=el("span","bp-name");bn.append(el("span","nw",t.president),"・",el("span","zb"),el("span","nw",t.vice));l.append(el("span","bp-no",t.number+"號"),sr(" "),bn);p.s.append(l,sr("："),...what("政見、學歷、經歷"));box.append(p.d);return {...p,t}});
  lazy(panels,()=>load("data/bulletins-2024/president.json"),(p,j)=>{
   if(j===null)return missing(p.b,"公報資料尚未收錄");
   const t=p.t,rec=j&&okSource(j.source)&&okFile(j.source.file)&&Array.isArray(j.tickets)&&j.tickets.find(x=>!!x&&x.number===t.number&&okPolicy(x)&&okPerson(x.president)&&okPerson(x.vice)&&same(x.president.name,t.president)&&same(x.vice.name,t.vice)&&count(x.page));
   if(!rec)return missing(p.b);
   let extra=null;const csv=j.source.csv;if(csv&&okHttps(csv.url,"data.cec.gov.tw")){extra=el("p");const a=el("a",null,"bulletin.csv");a.href=csv.url;extra.append("學歷、經歷：中選會開放資料〈",a,"〉（第16任總統副總統選舉選舉公報）。")}
   const lead=typeof rec.registration==="string"&&rec.registration?el("p","bp-reg","登記方式："+rec.registration):null;
   candBody(p.b,rec,{level:4,src:j.source,file:j.source.file,extra,lead,people:[{label:"總統候選人 "+rec.president.name,...rec.president},{label:"副總統候選人 "+rec.vice.name,...rec.vice}]})})}
 // Regional: inside a district's expansion, one panel per candidate, once the county's file has loaded.
 function regionalBulletins(box,r,level){const head=()=>el("p","bul-t","候選人公報資料");
  box.replaceChildren(head(),el("p","bp-wait","讀取公報資料…"));
  Promise.all([load("data/bulletins-2024/regional-"+r.county+".json"),members()]).then(([j,ms])=>{
   if(j===null)return box.replaceChildren(head(),el("p","bp-empty","本縣市公報資料尚未收錄"));
   const dist=j&&j.county===r.county&&okSource(j.source)&&Array.isArray(j.districts)&&j.districts.find(x=>!!x&&x.number===r.number);
   if(!dist||!okFile(dist.file)||!Array.isArray(dist.candidates))return box.replaceChildren(head(),el("p","bp-empty","本選舉區公報資料檢核未通過，暫不顯示"));
   const ul=el("ul","bp-items");
   for(const c of r.candidates){const li=el("li"),rec=dist.candidates.find(x=>okCand(x)&&x.number===c.number&&same(x.name,c.name));
    if(!rec){li.append(el("p","bp-empty",c.number+"號 "+c.name+"：本筆公報資料檢核未通過，暫不顯示"));ul.append(li);continue}
    const p=shell();candSummary(p.s,c);const m=c.elected?memberOf(ms,c.name):null;
    candBody(p.b,rec,{level,src:j.source,file:dist.file,terms:m?[m]:[]});li.append(p.d);ul.append(li)}
   box.replaceChildren(head(),ul);fit()}).catch(e=>{console.warn(e);box.dataset.done="";box.replaceChildren(head(),el("p","bp-empty","公報資料未能載入；請收合後再展開重試。"))})}
 // Indigenous: a list under each table, one panel per candidate (both races share one file).
 function indigenousBulletins(L){const panels=[];
  for(const [key,id] of [["lowland","low-bul"],["highland","high-bul"]]){const ul=$(id);ul.replaceChildren();
   for(const c of L[key].candidates){const li=el("li"),p=shell();candSummary(p.s,c);li.append(p.d);ul.append(li);panels.push({...p,c,key})}}
  lazy(panels,()=>Promise.all([load("data/bulletins-2024/indigenous.json"),members()]),(p,[j,ms])=>{
   if(j===null)return missing(p.b,"公報資料尚未收錄");
   const g=j&&okSource(j.source)&&j[p.key],rec=g&&okFile(g.file)&&Array.isArray(g.candidates)&&g.candidates.find(x=>okCand(x)&&x.number===p.c.number&&same(x.name,p.c.name));
   if(!rec)return missing(p.b);
   const m=p.c.elected?memberOf(ms,p.c.name):null;candBody(p.b,rec,{level:6,src:j.source,file:g.file,terms:m?[m]:[]})})}
 // Party list: one panel per party with its 政見, then its registered list in rank order. 「當選」 follows the CEC
 // database; members who joined later (遞補) and members who left follow the 立法院 records, matched by name within
 // the same party.
 function partyBulletins(pl){const ul=$("pl-bul");ul.replaceChildren();
  const panels=pl.parties.map(x=>{const li=el("li"),p=shell("bp-party"),l=el("span","bp-sl"),size=pl.list_size&&count(pl.list_size[x.party])?pl.list_size[x.party]:null;
   l.append(el("span","bp-no",x.number+"號"),sr(" "),pn(x.party));p.s.append(l,sr("："),...what("政見與登記名單",null,size!==null?"（"+num(size)+"\u00a0人）":""));li.append(p.d);ul.append(li);return {...p,x}});
  lazy(panels,()=>Promise.all([load("data/bulletins-2024/party-list.json"),members()]),(p,[j,ms])=>{
   if(j===null)return missing(p.b,"公報資料尚未收錄");
   const x=p.x,rec=j&&okSource(j.source)&&okFile(j.source.file)&&Array.isArray(j.parties)&&j.parties.find(r=>okPolicy(r)&&r.number===x.number&&r.party===x.party&&Array.isArray(r.pages)&&r.pages.length>0&&r.pages.every(n=>count(n)&&n>0)&&Array.isArray(r.nominees)&&r.nominees.every(n=>okPerson(n)&&count(n.rank)));
   if(!rec)return missing(p.b);
   p.b.replaceChildren(...lowNote(rec),policyPart(rec,5,"政黨"));
   if(rec.record.length){const s=bsec(5,"政績");s.append(el("p","bp-lab","公報自述政績（政黨自述，本站未查證）"));sections(s,rec.record,99);p.b.append(s)}
   const noms=[...rec.nominees].sort((a,b)=>a.rank-b.rank),s=bsec(5,"登記名單（"+num(noms.length)+" 人）"),ol=el("ol","bp-noms");
   for(const n of noms){const li=el("li","bp-nom"),h=el("p","bp-nh"),dl=el("dl","bp-dl"),won=pl.elected.find(e=>e.party===x.party&&e.rank===n.rank&&same(e.name,n.name)),m=memberOf(ms,n.name,x.party);
    h.append(el("span","rk","第"+n.rank+"名"),cname(n.name,"pl-name"));if(won){h.append(el("span","tag","當選"));if(won.women_quota)h.append(el("span","tag","婦女保障名額"))}li.append(h);
    for(const [k,label] of [["education","學歷"],["experience","經歷"]]){const dd=el("dd");dd.append(n[k].length?blist(n[k]):el("span","bp-empty","公報此欄空白"));dl.append(el("dt",null,label),dd)}
    li.append(dl);
    if(m&&(won?m.left:m.elected_2024!==true)){const t=el("p","bp-ly");if(won)t.append(el("span","nw",ymd(m.leave_date)+" "+(m.leave_reason||"離職")),"。");else{t.append(el("span","nw","遞補，"),el("span","nw",ymd(m.onboard)+"就職"));if(m.left)t.append("；",el("span","nw",ymd(m.leave_date)+" "+(m.leave_reason||"離職")));t.append("。")}li.append(t)}
    if(m&&(won||m.elected_2024!==true)){const a=lyLink(m);if(a){const q=el("p","bp-link");q.append(a);li.append(q)}}
    ol.append(li)}
   s.append(ol);p.b.append(s,...recordNotes(rec));
   p.b.append(sourcePart(j.source,j.source.file,rec.pages))})}

 // ---- 影音與公投 (data/history-2024-media.json): the CEC's televised presentations, audio bulletins, referendum ----
 const WD="日一二三四五六",ELECTION={president:"總統副總統",lowland:"平地原住民立委",highland:"山地原住民立委",party_list:"不分區政黨"};
 const okYouTube=u=>{try{const x=new URL(u);return x.protocol==="https:"&&x.hostname==="www.youtube.com"&&x.pathname==="/watch"&&/^[\w-]{11}$/.test(x.searchParams.get("v")||"")}catch{return false}};
 function okMedia(m){return !!m&&Array.isArray(m.presentations)&&m.presentations.length>0&&m.presentations.every(p=>!!p&&ELECTION[p.election]&&text(p.title)&&text(p.broadcaster)&&ymd(p.date)&&/^\d\d:\d\d$/.test(p.time)&&okYouTube(p.video))
  &&!!m.presentation_sources&&okHttps(m.presentation_sources.schedule)&&okHttps(m.presentation_sources.press_release)&&!!m.audio_gazettes&&typeof m.audio_gazettes.notice==="string"
  &&!!m.referendum&&typeof m.referendum.statement==="string"&&typeof m.referendum.basis==="string"&&okHttps(m.referendum.law,"law.moj.gov.tw")&&okHttps(m.referendum.cec_list,"db.cec.gov.tw")}
 function out(href,label){const a=el("a",null,label);a.href=href;a.target="_blank";a.rel="noopener noreferrer";return a}
 // A link whose text is its own address, for the lists of source addresses: the last six characters stay on one line, so
 // an address broken anywhere (history.css) never ends on a lone 「n」 of 「.json」.
 function urlOut(u){const a=out(u,u.slice(0,-6));a.append(el("span","nw",u.slice(-6)));return a}
 function media(m){const tv=$("tv-body"),au=$("audio-body"),rf=$("ref-body");
  if(!okMedia(m)){for(const b of [tv,au,rf])b.replaceChildren(el("p","note","影音與公投資料未能載入；請重新整理。"));return}
  const S=m.presentation_sources,ol=el("ol","tv-list");
  for(const p of m.presentations){const li=el("li","tv"),when=el("p","tv-when seps"),t=el("time"),[y,mo,d]=p.date.split("-").map(Number),go=el("p","tv-go"),a=out(p.video,"觀看錄影（中選會 YouTube）↗");
   t.dateTime=p.date+"T"+p.time+"+08:00";t.textContent=ymd(p.date)+"（"+WD[new Date(Date.UTC(y,mo-1,d)).getUTCDay()]+"）"+p.time;
   {const ts=el("span");ts.append(t);when.append(ts," ",el("span",null,p.broadcaster))}a.append(sr("："+p.title));go.append(a);
   li.append(when,el("p","tv-title",p.title),go);ol.append(li)}
  const src=el("p","note");src.append("日程依中選會公告：",out(S.schedule,"電視政見發表會日程 ↗"),"、",out(S.press_release,"新聞稿 ↗"));
  if(okHttps(S.media_index,"2024.cec.gov.tw"))src.append("；",out(S.media_index,"113年選舉專區影音 ↗"));src.append("。");
  const ch=typeof S.channel==="string"&&/^(.+?)（(https:\/\/www\.youtube\.com\/[^）\s]+)）$/.exec(S.channel);
  if(ch&&okHttps(ch[2],"www.youtube.com"))src.append("影片來源：",out(ch[2],ch[1]+" ↗"),"。");
  tv.replaceChildren(el("p",null,"中選會辦理之全國性電視政見發表會共 "+num(m.presentations.length)+" 場，依日期排列；連結開啟中選會官方 YouTube 頻道之錄影（本站不內嵌影片）。"),ol,src);
  if(typeof S.notice==="string"&&S.notice)tv.append(el("p","note",S.notice));
  const st=el("p","au-st");st.append(el("b",null,typeof m.audio_gazettes.status==="string"&&m.audio_gazettes.status?m.audio_gazettes.status:"尚未取得"),"。");
  au.replaceChildren(st,el("p","note",m.audio_gazettes.notice));
  const R=m.referendum,links=el("p","ref-links");links.append(out(R.law,"公民投票法（108年6月21日修正公布之條文）↗"),el("br"),out(R.cec_list,"中選會公民投票資料庫：全國性公民投票清單 ↗"));
  rf.replaceChildren(el("p","ref-st",R.statement),el("p",null,R.basis),links);if(typeof R.note==="string"&&R.note)rf.append(el("p","note",R.note));
 }

 // ---- 第11屆立法委員現況 (data/term11-status.json, built by scripts/build_term11_status.py from 立法院 open data, the
 // 2024 composition and the CEC tally site's 當選 marks). Loaded when the section comes near the window, with the members
 // file the bulletin panels share (load() cache); until then the section keeps a reserved height (#term11.t11-wait).
 // What the changes were (party-list seats, filled from the same party's list) is stated only when the member records
 // and the 2024 party-list result confirm it. No date is estimated: by-elections are listed once the CEC announces them.
 const PLA="全國不分區及僑居國外國民";
 const okIso=s=>typeof s==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?\+08:00$/.test(s);
 const okCec=u=>{try{const h=new URL(u).hostname;return okHttps(u)&&(h==="cec.gov.tw"||h.endsWith(".cec.gov.tw"))}catch{return false}};
 // 立法院 writes 無黨籍 where the CEC database has 無黨籍及未經政黨推薦 (無推薦政黨 on this page): the same swatch.
 const lyWon=L=>new Map(L.composition.map(r=>[r.party==="無"?"無黨籍":r.party,r.total]));
 function lyParty(p){const s=el("span","pty"),[a,b]=halves(p),first=el("span","nw");first.append(sw(p==="無黨籍"?"無":p),a);s.append(first);if(b)s.append(el("span","zb"),el("span","nw",b));return s}
 function okTerm(t,L){
  const C=t&&t.current;if(!C||!ymd(t.as_of)||!count(C.total)||!Array.isArray(C.by_party))return false;
  if(!C.by_party.every(r=>!!r&&text(r.party)&&count(r.seats)&&count(r.elected_2024))||C.by_party.reduce((s,r)=>s+r.seats,0)!==C.total)return false;
  const won=lyWon(L);if(!C.by_party.every(r=>(won.get(r.party)||0)===r.elected_2024))return false;
  if(!Array.isArray(t.changes)||!t.changes.every(c=>!!c&&(c.kind==="離職"||c.kind==="遞補")&&text(c.name)&&text(c.party)&&ymd(c.date)&&okHttps(c.page,"www.ly.gov.tw")&&(c.reason==null||text(c.reason))))return false;
  if(!Array.isArray(t.elected_2026)||!t.elected_2026.every(e=>!!e&&text(e.name)&&text(e.party)&&text(e.ly_area)&&okHttps(e.ly_page,"www.ly.gov.tw")&&text(e.office)&&typeof e.race==="string"&&okHttps(e.source,"vote.cec.gov.tw")&&okIso(e.published_at)))return false;
  const w=t.law;if(!w||!text(w.name)||typeof w.text!=="string"||!w.text||typeof w.party_list!=="string"||!w.party_list||!okHttps(w.url,"law.moj.gov.tw"))return false;
  if(!Array.isArray(t.by_elections)||!t.by_elections.every(b=>!!b&&text(b.district)&&ymd(b.date)&&okCec(b.source)))return false;
  return typeof t.notice==="string"&&t.notice.length>0&&t.notice.length<300;
 }
 // Checks the changes against the member records and the 2024 party-list winners: every change is a party-list seat;
 // those who left were elected in 2024 (or joined later), each successor joined from the list (not elected in 2024)
 // while a seat of the same party stood vacant, and no vacancy is left over. `others`: the regional and indigenous
 // seats, when none of them changed.
 function lyCheck(ch,L,ms){const r={pl:false,filled:false,others:null};if(!ms)return r;
  const inList=c=>L.party_list.elected.some(e=>e.party===c.party&&same(e.name,c.name)),open=new Map();let filled=true;
  r.pl=ch.every(c=>{const m=memberOf(ms,c.name,c.party);if(!m||m.area!==PLA)return false;
   if(c.kind==="離職"){if(!m.left||m.leave_date!==c.date||(m.elected_2024===true)!==inList(c))return false;open.set(c.party,(open.get(c.party)||0)+1);return true}
   if(m.onboard!==c.date||m.elected_2024===true||inList(c))return false;
   if(open.get(c.party)>0)open.set(c.party,open.get(c.party)-1);else filled=false;return true});
  r.filled=r.pl&&filled&&[...open.values()].every(n=>n===0);
  const rest=ms.filter(m=>m.area!==PLA);
  if(rest.length===L.regional.length+6&&rest.every(m=>!m.left&&m.elected_2024===true))r.others=rest.length;
  return r}
 const when=s=>ymd(s.slice(0,10))+" "+s.slice(11,16);
 // The article and its arrow stay on one line.
 function lawLink(u){const a=out(u,"公職人員選舉罷免法");a.append(el("span","nw","第73條 ↗"));return a}
 function t11fail(msg){$("t11-body").replaceChildren(el("p","note t11-st",msg));$("term11").classList.remove("t11-wait")}
 function term11(t,L,ms,lySrc){
  if(!t){t11fail("立委現況資料未能載入；請重新整理。");return}
  if(!okTerm(t,L)){t11fail("立委現況資料檢核未通過，暫不顯示；請查閱立法院資料開放平臺。");return}
  const asOf=ymd(t.as_of),C=t.current,won=lyWon(L),now=new Map(C.by_party.map(r=>[r.party,r.seats]));
  // The parts are built here (not in the page) so that nothing in the section moves while it loads.
  const part=(id,cls)=>{const d=el("div",cls);d.id=id;return d},h3=(id,txt)=>{const h=el("h3",null,txt);h.id=id;return h};
  const top=part("t11-now"),box=part("t11-chg"),b26=part("t11-26"),src=part("t11-src","t11-src");
  // 1. Seats by party now, against the 2024 result, in the order of the 2024 composition.
  const rows=[...won.keys(),...[...now.keys()].filter(p=>!won.has(p))].map(p=>({party:p,won:won.get(p)||0,now:now.get(p)||0}));
  const wonTotal=rows.reduce((s,r)=>s+r.won,0),diff=rows.filter(r=>r.won!==r.now),lead=el("p","t11-lead");
  lead.append("依立法院資料（"+asOf+"取得），第11屆立法委員現有 "+num(C.total)+" 席"+(C.total!==wonTotal?"（113年選出 "+num(wonTotal)+" 席）":"")+"，");
  if(!diff.length)lead.append("各政黨席次與113年選舉結果相同。");
  else{lead.append("各政黨席次與113年選舉結果不同：");diff.forEach((r,i)=>{if(i)lead.append("、");lead.append(el("span","nw",r.party+"現有 "+num(r.now)+" 席"),"（113年當選 "+num(r.won)+" 席）")});lead.append("。")}
  const st=el("table","result-table comp-table t11-seats"),sb=el("tbody"),sf=el("tfoot"),ft=el("tr"),fh=el("th",null,"合計");
  st.append(el("caption","sr","各政黨席次：113年當選及現有"));thead(st,["政黨","113年當選","現有"]);
  for(const r of rows){const tr=el("tr"),th=el("th");th.scope="row";th.append(lyParty(r.party));tr.append(th,el("td",null,num(r.won)),el("td","sum",num(r.now)));sb.append(tr)}
  fh.scope="row";ft.append(fh,el("td",null,num(wonTotal)),el("td","sum",num(C.total)));sf.append(ft);st.append(sb,sf);
  top.replaceChildren(lead,wrap(st,"各政黨現有席次表"),el("p","note","「113年當選」依中選會選舉資料庫，本頁其他各處之「無推薦政黨」於本表列為無黨籍；「現有」依立法院資料之黨籍。"));
  // 2. 選後異動, by date (the data's order within a day).
  const ch=t.changes.map((c,i)=>({c,i})).sort((a,b)=>a.c.date<b.c.date?-1:a.c.date>b.c.date?1:a.i-b.i).map(x=>x.c);
  if(!ch.length)box.replaceChildren(el("p",null,"依立法院資料，第11屆立法委員就職後至"+asOf+"，未有離職或遞補。"));
  else{const by=new Map();for(const c of ch){const x=by.get(c.party)||{out:0,in:0};x[c.kind==="離職"?"out":"in"]++;by.set(c.party,x)}
   const nOut=ch.filter(c=>c.kind==="離職").length,intro=el("p"),v=lyCheck(ch,L,ms);
   intro.append("依立法院資料，第11屆立法委員就職後至"+asOf+"，離職 "+num(nOut)+" 人次、遞補 "+num(ch.length-nOut)+" 人次（");
   [...by].forEach(([p,x],i)=>{if(i)intro.append("；");intro.append(el("span","nw",p),"離職 "+num(x.out)+"、遞補 "+num(x.in))});intro.append("）。");
   if(v.pl)intro.append("以上均為全國不分區及僑居國外國民立委"+(v.filled?"，離職者之缺額均由同一政黨登記之候選人名單遞補":"")+"。");
   if(v.others!==null)intro.append("區域及原住民立委 "+num(v.others)+" 席未有離職或遞補。");
   intro.append("姓名連結至立法院委員資訊。");
   const tb=el("table","result-table t11-chg"),body=el("tbody");tb.append(el("caption","sr","選後異動，依日期排列"));thead(tb,["日期","異動","委員"]);
   for(const c of ch){const tr=el("tr"),d=el("th"),tm=el("time",null,ymd(c.date)),k=el("td"),nm=el("td"),a=out(c.page,c.name+" ↗"),sub=el("span","party-sub");
    d.scope="row";tm.dateTime=c.date;d.append(tm);k.append(el("span","nw",c.kind));if(c.kind==="離職"&&c.reason)k.append(el("span","zb"),el("span","nw t11-why","（"+c.reason+"）"));
    a.append(sr("（立法院委員資訊）"));sub.append(lyParty(c.party));nm.append(a,sub);tr.append(d,k,nm);body.append(tr)}
   tb.append(body);
   const lp=el("p","note");lp.append("全國不分區及僑居國外國民立委出缺時，依",lawLink(t.law.url),"：「"+t.law.party_list+"」");
   box.replaceChildren(intro,wrap(tb,"選後異動表"),lp)}
  // 3. Sitting legislators the CEC tally site marks as elected in 2026; by-elections only once the CEC announces them.
  const E=t.elected_2026,chiefs=E.every(e=>/-chief$/.test(e.race));
  const kids=[];
  if(!E.length)kids.push(el("p",null,"依中選會計票網站之當選標示，現任立委未有當選115年"+(chiefs?"直轄市長、縣市長":"地方公職")+"者。"));
  else{kids.push(el("p",null,"依中選會計票網站之當選標示，下列 "+num(E.length)+" 位現任立委當選115年"+(chiefs?"直轄市長、縣市長":"地方公職")+"。姓名連結至立法院委員資訊。"));
   const tb=el("table","result-table t11-26t"),body=el("tbody");tb.append(el("caption","sr","當選115年"+(chiefs?"直轄市長、縣市長":"地方公職")+"之現任立委"));thead(tb,["委員","立委選舉區","當選","中選會計票網站"]);
   const lh=tb.querySelector("thead th:last-child");lh.replaceChildren(el("span","nw","中選會"),el("span","zb"),el("span","nw","計票網站"));
   for(const e of E){const tr=el("tr"),nm=el("th"),a=out(e.ly_page,e.name+" ↗"),sub=el("span","party-sub"),go=el("td"),g=out(e.source,"");{const gt=el("span");gt.append(el("span","nw","開票"),el("span","zb"),el("span","nw","結果 ↗"));g.append(gt)}nm.scope="row";
    a.append(sr("（立法院委員資訊）"));sub.append(lyParty(e.party));nm.append(a,sub);g.append(sr("："+e.office+"選舉"));go.append(g);
    const of=el("td");of.append(el("span","nw",e.office));tr.append(nm,el("td",null,e.ly_area),of,go);body.append(tr)}
   tb.append(body);kids.push(wrap(tb,"當選115年地方公職之現任立委表"));
   const at=[...new Set(E.map(e=>e.published_at))];
   const fn=el("p","note","當選依中選會計票網站之當選標示");if(at.length===1)fn.append("（",el("span","nw",when(at[0])),"）");fn.append("；正式當選以中選會審定公告為準。");kids.push(fn)}
  const law=el("p");law.append("如其立委職務出缺，依",lawLink(t.law.url),"，區域及原住民立委應於出缺之日起三個月內完成補選投票；但所遺任期不足一年時，不予補選。補選日期以中選會公告為準，本站將於公告後更新。");
  const full=el("details","t11-law"),fs=el("summary");fs.append(el("span",null,t.law.name+"條文"));full.append(fs,el("p",null,"「"+t.law.text+"」"));
  kids.push(law,full);
  if(!t.by_elections.length){const p=el("p","t11-by");p.append(el("b",null,"中選會尚未公告補選。"));kids.push(p)}
  else{const ul=el("ul","t11-by-list");for(const b of t.by_elections){const li=el("li"),tm=el("time",null,ymd(b.date));tm.dateTime=b.date;li.append(el("b",null,b.district),"：",tm," 投票（",out(b.source,"中選會公告 ↗"),"）");ul.append(li)}
   const p=el("p","t11-by");p.append(el("b",null,"中選會已公告之補選："));kids.push(p,ul)}
  b26.replaceChildren(...kids);
  // 4. Notice and sources.
  const sp=el("p","note"),urls=[];sp.append("資料來源：",out("https://data.ly.gov.tw/","立法院資料開放平臺 ↗"),"（第11屆委員之就職、離職及遞補"+(lySrc&&ymd(lySrc.retrieved)?"，"+ymd(lySrc.retrieved)+"取得":"")+"）；當選標示：中選會計票網站（各列連結）；法規：",out(t.law.url,"全國法規資料庫 ↗"),"。");
  if(lySrc&&Array.isArray(lySrc.files))for(const f of lySrc.files)if(f&&(okHttps(f.url,"data.ly.gov.tw")||okHttps(f.url,"www.ly.gov.tw")))urls.push(f.url);
  for(const e of E)if(!urls.includes(e.source))urls.push(e.source);
  for(const b of t.by_elections)if(!urls.includes(b.source))urls.push(b.source);
  const kidsS=[el("p","note",t.notice),sp];
  if(urls.length){const d=el("details"),ol=el("ol","src-list");d.append(spanned("summary","原始資料網址（"+urls.length+" 個）"),ol);for(const u of urls){const li=el("li");li.append(urlOut(u));ol.append(li)}kidsS.push(d)}
  src.replaceChildren(...kidsS);
  $("t11-body").replaceChildren(top,h3("t11-chg-h","選後異動"),box,h3("t11-26-h","當選115年"+(chiefs?"直轄市長、縣市長":"地方公職")+"之現任立委"),b26,src);
  // fit() again once phrase.js has marked the word breaks (its observer runs after this task).
  $("term11").classList.remove("t11-wait");fit();setTimeout(fit,0);
 }
 // Starts loading when the section is within about two screens of the window (at once without IntersectionObserver).
 function term11Load(L){const sec=$("term11");let started=false;
  const go=()=>{if(started)return;started=true;
   Promise.all([load("data/term11-status.json"),members(),load("data/legislators-term11.json").then(j=>j&&j.source||null).catch(()=>null)])
    .then(([t,ms,src])=>term11(t,L,ms,src)).catch(e=>{console.warn(e);t11fail("立委現況資料未能載入；請重新整理。")})};
  if(typeof IntersectionObserver!=="function"){go();return}
  const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){io.disconnect();go()}},{rootMargin:"1500px 0px"});io.observe(sec);
  // Also fetched once the browser is idle, so a page printed from the top includes it rather than its reserved blank
  // (about 44 KB; V0.1.161).
  (window.requestIdleCallback||(f=>setTimeout(f,1500)))(()=>{io.disconnect();go()},{timeout:5000})}

 // A file name breaks after an underscore (span.zb, a zero-width space with no alternative text) and nowhere else in the
 // part before it, and the person's name in it stays whole: it had no break opportunity of its own (Eric_Chu_Chopped_
 // 2017.pn｜g at 150%), or broke before an underscore (肖像｜_2.jpg) or inside the name (柯文｜哲2026年照片.jpg at 768px).
 // The text is unchanged (V0.1.177).
 function fileName(a,f,person){const parts=f.split(/(?<=_)/);
  parts.forEach((w,i)=>{if(i<parts.length-1){a.append(el("span","nw",w),el("span","zb"));return}
   w+="\u00a0↗";const at=person?w.indexOf(person):-1;if(at<0){a.append(w);return}
   if(at)a.append(w.slice(0,at));a.append(el("span","pw",person),w.slice(at+person.length))})}
 // Photo credits, in the order the photos appear on the page.
 function photoCredits(j){const box=$("ph-credits"),list=$("ph-list");list.replaceChildren();
  if(!PHOTOS.used.length){box.hidden=true;return}
  $("ph-notice").textContent=j.notice;$("ph-sum").replaceChildren(el("span",null,"照片來源（"+PHOTOS.used.length+" 張）"));
  for(const name of PHOTOS.used){const x=PHOTOS.by.get(name),li=el("li"),a=el("a");fileName(a,x.commons_file,x.person);a.href=x.commons_page;a.target="_blank";a.rel="noopener noreferrer";
   li.append(el("b",null,x.person),"：作者 "+x.author+"；授權 ");
   const lic=x.license==="Attribution"?"Attribution（須標示作者）":x.license;
   if(x.license_url){const l=el("a",null,lic+"\u00a0↗");l.href=x.license_url;l.target="_blank";l.rel="noopener noreferrer";li.append(l)}else li.append(lic);
   li.append("；檔案 ",a);list.append(li)}
  box.hidden=false}
 function sources(d){const f=d.source.files,list=$("src-list");list.replaceChildren();
  $("src-count").textContent="本頁使用 "+f.length+" 個檔案。";$("src-sum").replaceChildren(el("span",null,"原始資料檔網址（"+f.length+" 個）"));
  for(const x of f){const li=el("li");li.append(urlOut(x.url));list.append(li)}}

 // Key results at the top, from the same data: the elected ticket, and the seats by party in seat order.
 // Two cards of the same build; the bars repeat figures given in text and are hidden from assistive technology.
 function hero(d){const nat=d.president.national,t=nat.tickets.find(x=>x.elected),comp=d.legislators.composition,total=comp.reduce((s,r)=>s+r.total,0),half=Math.floor(total/2)+1;
  const a=el("div","hc hc-pres"),b=el("div","hc hc-ly"),ta=el("p","hc-t","總統副總統"),tb=el("p","hc-t","立法委員 "+num(total)+" 席"),sum=k=>num(comp.reduce((s,r)=>s+r[k],0));
  const main=el("div","hc-main"),info=el("div","hc-info"),who=el("p","hc-who"),names=el("p","hc-names"),pp=el("p","hc-party"),fig=el("p","hc-fig"),bar=el("div","hc-bar"),fill=el("span"),foot=el("p","hc-foot");
  who.append(el("span","tag tag-el","當選"),el("span","hc-no",t.number+"號"));
  names.append(el("span","nw",t.president),"・",el("span","zb"),el("span","nw",t.vice));pp.append(party(t.party));info.append(who,names,pp);
  // The hero's photos load at once (they are in the first screen); the others load lazily.
  if(PHOTOS.ticket){const ph=el("div","hc-ph");ph.append(photo(t.president,false),photo(t.vice,false));main.append(ph)}
  main.append(info);
  fig.append(el("b","hc-pct",pct(t.percent)),el("span","hc-votes",num(t.votes)+"\u00a0票"));
  bar.setAttribute("aria-hidden","true");fill.style.width=t.percent+"%";fill.style.background=col(t.party);bar.append(fill);
  foot.append(el("span","nw","有效票 "+num(nat.valid)),"・",el("span","nw","投票率 "+pct(nat.turnout)));
  a.append(ta,main,fig,bar,foot);
  const list=el("ul","hc-seats"),sbar=el("div","hc-bar hc-stack"),mark=el("span","hc-half"),sfoot=el("p","hc-foot");sbar.setAttribute("aria-hidden","true");
  for(const r of comp){const li=el("li"),seg=el("span"),n=el("span","hc-s");n.append(el("b",null,num(r.total))," 席");li.append(pn(r.party),n);list.append(li);
   seg.style.width=(r.total/total*100).toFixed(3)+"%";seg.style.background=col(r.party);sbar.append(seg)}
  mark.style.left=(half/total*100).toFixed(3)+"%";sbar.append(mark);
  // The three seat counts move to the next line together, as before, but may break after 「・」 when even a whole line is
  // too narrow for them (200% text on a 360px phone; V0.1.177).
  const grp=el("span","hc-grp");grp.append(el("span","nw","區域 "+sum("regional")),"・",el("span","zb"),el("span","nw","原住民 "+sum("indigenous")),"・",el("span","zb"),el("span","nw","不分區 "+sum("party_list")),"・");
  sfoot.append(grp,el("span","nw","過半 "+num(half)+" 席"));
  b.append(tb,list,sbar,sfoot);
  $("key").append(a,b)}

 // Sections keep reserved heights (main.loading) until the data arrive, so the page does not jump; a county in
 // the address also reserves room for its presidential summary (main.pre-county, set by the page's inline script
 // before the first paint).
 function fail(msg){const s=$("status");s.hidden=false;s.className="warn";s.textContent=msg;$("main").classList.remove("loading")}
 // A scroll or key press before the data arrive means the reader has moved on: the page then does not jump to
 // the #fragment or county by itself.
 let moved=false;const mark=()=>{moved=true};for(const ev of ["wheel","touchstart","keydown"])addEventListener(ev,mark,{once:true,passive:true});
 const get=u=>fetch(u).then(r=>r.ok?r.json():Promise.reject(new Error(u)));
 Promise.all([get("data/history-2024.json"),get("data/taiwan-counties-map.json").catch(()=>null),get("data/people-2024-photos.json").catch(()=>null),get("data/history-2024-media.json").catch(()=>null)]).then(([d,geo,people,av])=>{
  if(!valid(d)){$("pl-alloc").hidden=true;for(const id of ["pl-bul-box","media","term11"])$(id).hidden=true;fail("資料檢核未通過，暫不顯示；請查閱中選會選舉資料庫。");return}
  photos(people,d);
  PRES=d.president;hero(d);president(d.president);countyTable(d.president);countyMap(d.president,geo);
  composition(d.legislators);partyVotes(d.legislators);regional(d.legislators);indigenous(d.legislators);partyList(d.legislators);allocation(d.legislators);media(av);term11Load(d.legislators);sources(d);photoCredits(people);
  const s=$("status");s.textContent="";s.hidden=true;$("main").classList.remove("loading");fit();
  // ?county=09 (from the results page) selects that county in the presidential table and map; with #president
  // the page scrolls to it. Otherwise the page grew after the first scroll to a #fragment: return to it.
  const code=new URLSearchParams(location.search).get("county"),known=PRES.counties.some(c=>c.code===code),deep=known&&location.hash==="#president";
  // On a reload or a return, scripts/restore.js puts the reader back where they were instead.
  const still=!moved&&!window.civiclensRestoring;
  if(known)select(code,deep&&still?"deep":null);
  if(!deep&&still&&location.hash.length>1){let t=null;try{t=document.getElementById(decodeURIComponent(location.hash.slice(1)))}catch{}if(t)t.scrollIntoView()}
 }).catch(e=>{console.warn(e);$("pl-alloc").hidden=true;for(const id of ["pl-bul-box","media","term11"])$(id).hidden=true;fail("資料未能載入；請重新整理，或直接查閱中選會選舉資料庫。")});
 let tm=0;addEventListener("resize",()=>{clearTimeout(tm);tm=setTimeout(fit,150)});
 // A change of display mode (scripts/theme.js) paints the map and its legend again, in the same view.
 addEventListener("civiclens-theme",()=>{if(MAP)paint($("pc-map").dataset.view||"lead")});
 document.addEventListener("toggle",fit,true);
})();
