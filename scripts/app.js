'use strict';
// Date boundary, opening and closing in Taiwan, independent of browser timezone.
const electionMidnight=Date.parse('2026-11-28T00:00:00+08:00'), electionOpen=Date.parse('2026-11-28T08:00:00+08:00'), electionClose=Date.parse('2026-11-28T16:00:00+08:00');
function countdownState(now){
 const phase=now<electionMidnight?'date':now<electionOpen?'opening':now<electionClose?'closing':'ended';
 const target={date:electionMidnight,opening:electionOpen,closing:electionClose,ended:electionClose}[phase];
 const remaining=Math.max(0,Math.ceil((target-now)/1000));
 return {phase,days:Math.floor(remaining/86400),hours:Math.floor(remaining/3600)%24,minutes:Math.floor(remaining/60)%60,seconds:remaining%60};
}
const byId=id=>document.getElementById(id);
function tick(){const t=countdownState(Date.now());byId('countdown-label').textContent={date:'距離投票日期還有',opening:'距離投票開始還有',closing:'距離投票截止還有',ended:'2026 年 11 月 28 日'}[t.phase];byId('countdown-clock').hidden=t.phase==='ended';byId('countdown-ended').hidden=t.phase!=='ended';const bring=byId('bring');if(bring)bring.hidden=t.phase==='ended';const quick=byId('quick');if(quick)quick.hidden=t.phase==='ended';const hero=document.querySelector('.hero');if(hero)hero.hidden=t.phase==='ended';for(const k of ['days','hours','minutes','seconds'])byId(k).textContent=String(t[k]).padStart(2,'0');}
tick();const timer=countdownState(Date.now()).phase==='ended'?0:setInterval(()=>{tick();if(countdownState(Date.now()).phase==='ended')clearInterval(timer)},1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
const cards=[...document.querySelectorAll('.county')],grid=document.querySelector('.county-grid'),panel=byId('county-panel'),office=byId('office');
let selected=null;
function clearSelection(restoreFocus=false){const old=selected?.button;selected=null;panel.hidden=true;document.dispatchEvent(new Event('countychange'));for(const b of grid.querySelectorAll('button'))b.setAttribute('aria-pressed','false');if(restoreFocus){if(old)old.focus();}}
let chiefSources={};try{chiefSources=JSON.parse(byId("chief-sources").textContent)}catch{}
let data;try{data=JSON.parse(byId('elector-data').textContent)}catch{data=null;}
function show(){if(!selected)return;const i=Number(office.value),n=data.counties[selected.name][i];const code=selected.code;const roles=['chief','council','town-chief','town-rep','village',''];const role=(Number(code)<=6&&i===2)?'district-chief':(Number(code)<=6&&i===3)?'district-rep':roles[i];const a=byId('selected-link');a.hidden=i===5||((i===2||i===3)&&n===0);byId('chief-notice').hidden=i!==0||!byId('chief-notice').hasAttribute('href');if(i!==5)a.href='gazettes.html?county='+code+'&office='+encodeURIComponent(role);byId('elector-value').textContent=n.toLocaleString('en-US');byId('elector-label').textContent=i===5?'投票權人人數':'選舉人人數';byId('elector-category').textContent=data.labels[i]+(n===0?' · 官方統計為 0':'');byId('elector-source').href=i===5?data.referendum_pdf:data.local_pdf;document.dispatchEvent(new Event('countychange'));}
function selectCounty(card,button,url,focus=true){if(selected?.button===button){clearSelection(true);return;}const code=new URL(url).searchParams.get('dir')?.match(/^115\/(\d{2})/)?.[1];if(!code)return;selected={name:card.dataset.name,button,code};for(const b of grid.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===button));byId('selected-county').textContent=selected.name;byId('official-directory').href=url;for(const o of office.options){const z=data.counties[card.dataset.name][Number(o.value)]===0;o.hidden=z;o.disabled=z}if(office.selectedOptions[0]?.disabled)office.value='0';const notice=byId('chief-notice');const src=chiefSources[selected.name];notice.hidden=!(typeof src==='string'&&src.startsWith('https://web.cec.gov.tw/'));if(!notice.hidden)notice.href=src;else notice.removeAttribute('href');panel.hidden=false;show();if(focus){byId('selected-county').focus({preventScroll:true});panel.scrollIntoView({block:matchMedia('(max-width:699px)').matches?'start':'nearest'});}}
if(data&&cards.length===22&&cards.every(c=>Array.isArray(data.counties?.[c.dataset.name])&&data.counties[c.dataset.name].length===6&&data.counties[c.dataset.name].every(n=>Number.isInteger(n)&&n>=0))){
 for(const card of cards){const a=card.querySelector('a'),url=a.href;const b=document.createElement('button');b.type='button';b.textContent=card.dataset.name;b.setAttribute('aria-pressed','false');b.setAttribute('aria-controls','county-panel');card.replaceChildren(b);b.addEventListener('click',()=>selectCounty(card,b,url));}
 office.addEventListener('change',show);byId('clear-county').addEventListener('click',()=>clearSelection(true));
}
;// A video thumbnail that fails to load (YouTube images blocked or offline) is removed, so the dark play button shows
// instead of a broken-image frame. Error events do not bubble, so this listens in the capture phase; thumbnails that
// failed before this script ran are checked once.
document.addEventListener('error',e=>{const t=e.target;if(t instanceof HTMLImageElement&&t.classList.contains('video-thumb'))t.remove()},true);for(const t of document.querySelectorAll('img.video-thumb'))if(t.complete&&!t.naturalWidth&&t.getAttribute('src'))t.remove()
;document.addEventListener('click',e=>{const b=e.target.closest('.ref-play');if(!b)return;const id=b.dataset.video||'';if(!/^[A-Za-z0-9_-]{11}$/.test(id))return;const f=document.createElement('iframe');f.className='video-frame';f.title=b.dataset.title||'意見發表會';f.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1';f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';const h=b.closest('.ref-hearing');if(h)h.classList.add('playing');b.parentElement.replaceChildren(f);f.focus();});
// A link to a later section (#directory …) is followed before the results above it are drawn. The script at the start
// of <main> then hides the page (main.pre-jump; at most 4 s, in CSS), and once the referendum count and the county map
// are drawn or have failed, the page is shown with the target at the top: their growth moves nothing on screen
// (Chrome recorded about 0.93 even though the re-anchoring below kept the target in place, V0.1.173).
// A target inside the candidate directory also keeps the sections after the directory hidden (main.dir-hold) until
// scripts/explorer.js has drawn it with all its files; on a tall screen they were in view and moved (V0.1.174).
// A target below the directory that leaves part of it on screen (near the end of the page on a tall screen) keeps
// the page hidden until the directory is drawn as well: its growth moved the target (0.02 at 1080×1920, V0.1.175).
// A reload or a return to a place further down is held the same way (the same script sets main.pre-jump), and the
// page is shown at the remembered place; a place inside the directory also waits for the directory (V0.1.174).
const jumpWait=new Set(['ref','map']);let jumpMoved=false;for(const ev of ['wheel','touchstart','keydown','mousedown'])addEventListener(ev,()=>{jumpMoved=true},{once:true,passive:true});
const settled=k=>{jumpWait.delete(k);const m=document.getElementById('main');if(jumpWait.size||!m||!m.classList.contains('pre-jump'))return;const back=window.civiclensRestoring;if(back){m.classList.remove('pre-jump');back.now?.();return}let t=null;try{t=document.getElementById(decodeURIComponent(location.hash.slice(1)))}catch{}const dir=document.getElementById('directory'),undrawn=dir&&!dir.classList.contains('drawn');if(t&&undrawn&&k!=='dir'&&!dir.contains(t)&&dir.compareDocumentPosition(t)&Node.DOCUMENT_POSITION_FOLLOWING){if(!jumpMoved)t.scrollIntoView({block:'start',behavior:'instant'});if(dir.getBoundingClientRect().bottom>0){jumpWait.add('dir');return}}if(t&&undrawn&&dir.contains(t))m.classList.add('dir-hold');m.classList.remove('pre-jump');if(t&&!jumpMoved)t.scrollIntoView({block:'start',behavior:'instant'})};window.civiclensSettled=settled;
// Official referendum count (data/referendum-result.json, built from the CEC count site).
(()=>{const box=document.getElementById('ref-live');if(!box)return;let refDone=false;const opening=Date.parse('2026-11-28T16:00:00+08:00'),nf=new Intl.NumberFormat('zh-TW');
 const ok=r=>{try{const u=new URL(r.source);const ints=['agree','disagree','valid','invalid','ballots','electorate_reported','electorate','votes_needed'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0),t=Date.parse(r.published_at);
  return u.protocol==='https:'&&u.hostname==='vote.cec.gov.tw'&&ints&&r.agree+r.disagree===r.valid&&r.valid+r.invalid===r.ballots&&r.stations&&r.stations.reported<=r.stations.total&&r.stations.total>0&&t>=opening&&t<=Date.now()+300000&&r.votes_needed===5000959&&r.electorate===20003835}catch{return false}};
 const pct=(a,b)=>b>0?(a/b*100).toFixed(2)+'%':'—';
 const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
 function bar(label,n,of){const row=el('div','rl-row');const top=el('div','rl-top');top.append(el('span','rl-label',label),el('span','rl-num',nf.format(n)+'（'+pct(n,of)+'）'));const track=el('div','rl-track');const fill=el('span','rl-fill');fill.style.width=of>0?Math.min(100,n/of*100)+'%':'0';track.append(fill);row.append(top,track);return row}
 function draw(r){refDone=r.status==='complete'&&r.stations.reported===r.stations.total;const done=r.status==='complete'&&r.stations.reported===r.stations.total;box.replaceChildren();
  const title=el('div','rl-title');const h=el('h3',null,'全國性公投第22案');const more=el('a','small');more.append(el('span',null,'主文與說明 ↓'));more.href='#referendum';title.append(h,more);
  const q=el('p','rl-q','你是否支持政府使用「核電」振興經濟，以廢除「非核家園」的能源政策？');
  const head=el('div','rl-head');head.append(el('strong',null,done?'開票完成':'開票中'),(()=>{const x=el('span','small seps'),a=el('span'),b=el('span');a.append('已送投票所 ',el('span','nw',nf.format(r.stations.reported)+'／'+nf.format(r.stations.total)));b.append((done?'資料時間 ':'更新 ')+new Date(r.published_at).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false,month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).replace(' ','\u00a0')+' 臺灣時間');x.append(a,' ',b);return x})());
  box.append(title,q,head,bar('同意',r.agree,r.valid),bar('不同意',r.disagree,r.valid));
  const th=el('div','rl-row rl-threshold');const top=el('div','rl-top');top.append(el('span','rl-label','同意票／通過門檻'),el('span','rl-num',nf.format(r.agree)+'／'+nf.format(r.votes_needed)));const track=el('div','rl-track');const fill=el('span','rl-fill');fill.style.width=Math.min(100,r.agree/r.votes_needed*100)+'%';track.append(fill);th.append(top,track);box.append(th);
  box.append(el('p','small','有效票 '+nf.format(r.valid)+'・無效票 '+nf.format(r.invalid)+'・'+(done?'投票率 ':'已完成投票所投票率 ')+pct(r.ballots,r.electorate_reported)));
  if(done&&(r.cec_result==='通過'||r.cec_result==='不通過')){const v=el('p','rl-verdict');v.append(el('span',null,'中選會計票網站標示投票結果'),el('strong',null,r.cec_result));box.append(v)}
  const note=done&&typeof r.meets_threshold==='boolean'?(r.meets_threshold?'有效同意票多於不同意票，且有效同意票達投票權人總額四分之一以上（公民投票法第29條）；正式結果以中選會公告為準。':'未同時符合「有效同意票多於不同意票」及「有效同意票達投票權人總額四分之一以上」（公民投票法第29條）；正式結果以中選會公告為準。'):'開票完成前不判定通過與否。數字取自中選會計票網站，最新以中選會為準。';
  const p=el('p','small rl-note',note+' ');const a=el('a',null,'中選會原文 ↗');a.href=r.source;a.target='_blank';a.rel='noopener noreferrer';p.append(a);box.append(p);box.hidden=false}
 function load(){if(Date.now()<opening){settled('ref');return}fetch('data/referendum-result.json?t='+Date.now(),{cache:'no-store'}).then(x=>x.ok?x.json():null).then(r=>{if(r&&ok(r))draw(r)}).catch(()=>{}).finally(()=>settled('ref'))}
 load();setInterval(()=>{if(!document.hidden&&!refDone)load()},120000);})();
// Home-page county map of mayor/magistrate races (data/results-map.json + data/taiwan-counties-map.json).
(()=>{const host=document.getElementById('results-map');if(!host)return;const opening=Date.parse('2026-11-28T16:00:00+08:00'),nf=new Intl.NumberFormat('zh-TW'),NS='http://www.w3.org/2000/svg';
 const PC={'中國國民黨':'#3f6fc9','民主進步黨':'#2e9a5a','台灣民眾黨':'#23a3a6','無':'#7b848b'},OTHER='#9c7f55',col=p=>PC[p]||OTHER,pname=p=>p==='無'?'無推薦政黨':p;const SMALL=['10017','10018','10020'];
 const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e},small=(...k)=>{const e=el('span','small');e.append(...k);return e},
  // A status line of items (「已送投票所 …」 · 「資料時間 …」): a .seps list, so no separator ends or starts a line.
  seps=(...items)=>{const e=el('span','small seps');items.forEach((t,i)=>{if(i)e.append(' ');{const x=el('span');x.append(...[].concat(t));e.append(x)}});return e},sv=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);return e};
 const time=s=>new Date(s).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false,month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).replace(' ','\u00a0');
 const okSrc=s=>{try{const u=new URL(s);return u.protocol==='https:'&&u.hostname==='vote.cec.gov.tw'}catch{return false}};
 function word(c){if(!c.leader)return c.status==='none'?'尚無票數':'同票';return c.status==='final'?'當選':c.status==='all_reported'?'預計當選':'領先'}
 function draw(geo,m){host.replaceChildren();const rows=m.counties.filter(c=>c.status==='none'||(okSrc(c.source)&&Date.parse(c.published_at)>=opening));
  const allFinal=rows.length===22&&rows.every(c=>c.status==='final'),allIn=rows.length===22&&rows.every(c=>c.status==='final'||c.status==='all_reported');
  const ttl=el('h3','rm-title','縣市長');const head=el('div','rl-head');head.append(el('strong',null,allFinal?'開票完成':allIn?'全部投票所開票完成':'開票中'),seps(...(allFinal?['中選會已標示全部 22 席當選']:[]),['已送投票所 ',nf.format(m.stations.reported)+'／'+nf.format(m.stations.total)],(allFinal?'資料時間 ':'更新 ')+time(m.published_at)+' 臺灣時間'));
  const grid=el('div','rm-grid'),fig=el('figure','rm-map'),svg=sv('svg',{viewBox:geo.viewBox,role:'group','aria-labelledby':'rm-title'});svg.append(Object.assign(sv('title',{id:'rm-title'}),{textContent:allFinal?'各縣市長當選人推薦政黨地圖（文字版見縣市清單）':'各縣市長目前得票最高者地圖（文字版見縣市清單）'}));
  for(const b of geo.insets){const [x,y,w,h]=b.box;svg.append(sv('rect',{x,y,width:w,height:h,rx:3,class:'rm-inset'}));const t=sv('text',{x:x+5,y:y+4,dy:'1em',class:'rm-inset-label'});t.textContent=geo.counties[b.code].name;svg.append(t)}
  // The island labels are sized in map units; --k (drawn width ÷ map width) keeps them at 11px however wide the map is drawn.
  if(window.ResizeObserver){const vw=svg.viewBox.baseVal.width;new ResizeObserver(()=>{const w=svg.getBoundingClientRect().width;if(w&&vw)svg.style.setProperty('--k',(w/vw).toFixed(3))}).observe(svg)}
  const by=new Map(rows.map(c=>[c.cec,c]));svg.setAttribute('aria-hidden','true');
  for(const [code,g] of Object.entries(geo.counties)){const c=by.get(code),a=sv('a',{href:c?'results.html?county='+c.code+'&office=chief':'results.html',tabindex:'-1'}),p=sv('path',{d:g.d,class:'rm-county'});
   if(c&&c.leader){const f=col(c.leader.party);p.style.fill=f;if(c.status==='counting')p.style.fillOpacity='.5';if(['09007','09020','10016'].includes(code)){p.style.stroke=f;p.style.strokeWidth='1.6';p.style.strokeOpacity=c.status==='counting'?'.5':'1'}}
   const tt=sv('title');tt.textContent=g.name+'：'+(c&&c.leader?c.leader.name+'（'+pname(c.leader.party)+'）'+word(c)+'，得票率 '+c.leader.share.toFixed(2)+'%':'尚無票數')+(c&&c.stations?.total?'，已送投票所 '+nf.format(c.stations.reported)+'／'+nf.format(c.stations.total):'');a.append(tt,p);if(SMALL.includes(code)){a.append(sv('path',{d:g.d,class:'rm-hit'}));a.dataset.small=code}svg.append(a)}
  for(const a of svg.querySelectorAll('a[data-small]'))svg.append(a);  // tiny counties last, with a wider invisible tap area
  fig.append(svg);
  const counts=new Map();for(const c of rows)if(c.leader){const k=c.leader.party;counts.set(k,(counts.get(k)||0)+1)}
  const lg=el('ul','rm-legend');for(const [k,n] of [...counts].sort((a,b)=>b[1]-a[1])){const li=el('li');const sw=el('span','rm-sw');sw.style.background=col(k);li.append(sw,document.createTextNode(pname(k)+' '+n+' 席'));lg.append(li)}
  const key=el('p','small rm-key',allFinal?'顏色為當選人推薦政黨，數字為當選席次；點選縣市可查看各候選人得票。':allIn?'各縣市依全部投票所得票數之得票最高者；中選會尚未標示當選。':'淺色：開票中目前領先；深色：投票所全數送達之得票最高者'+(rows.some(c=>c.status==='final')?'；標示「當選」者為中選會已標示當選':'')+'。');
  fig.append(lg,key);
  const list=el('ol','rm-list');for(const c of rows){const li=el('li'),a=el('a');a.href='results.html?county='+c.code+'&office=chief';if(c.leader)a.setAttribute('aria-label',c.name+'：'+c.leader.name+'（'+pname(c.leader.party)+'）'+word(c)+'，得票率 '+c.leader.share.toFixed(allFinal?2:1)+'%');const nm=el('span','rm-cn',c.name);
   const who=el('span','rm-who');if(c.leader){const d=el('span','rm-dot');d.style.background=col(c.leader.party);who.append(d,document.createTextNode(c.leader.name));const pt=el('span','rm-party',pname(c.leader.party));who.append(pt)}else who.append(document.createTextNode(word(c)));
   // small official photo (CEC registration photo, same source as the candidate list); a fixed slot keeps the row height
   const ph=el('span','rm-ph');if(c.leader&&/^[0-9a-f]{64}$/.test(c.leader.photo||'')){const im=document.createElement('img');im.alt='';im.loading='lazy';im.decoding='async';im.referrerPolicy='no-referrer';im.width=34;im.height=44;im.addEventListener('error',()=>im.remove(),{once:true});im.src='https://gazette2026.taiwangogo.tw/candidate-photos/'+c.leader.photo+'.webp';ph.append(im)}
   const st=el('span','rm-st',c.leader?c.leader.share.toFixed(allFinal?2:1)+'%':''),pr=el('span','rm-pr',(c.leader?word(c):'')+(c.stations?.total?(c.leader?'・':'')+(c.status==='counting'?'開票 '+Math.floor(c.stations.reported/c.stations.total*100)+'%':'投票所全數送達'):''));if(allFinal)who.append(el('span','sr-only','，當選'));a.append(ph,nm,st,who);if(!allFinal)a.append(pr);li.append(a);list.append(li)}
  grid.append(fig,list);
  const note=el('p','small rm-note',(allFinal?'得票率＝得票數÷有效票數，依中選會計票網站之票數計算；照片為中選會公告登記照。':'依中選會計票網站各縣市長得票數；中選會未標示當選前，僅顯示目前得票最高者，不代表當選。當選以中選會公告為準。')+'地圖依內政部國土測繪中心縣市界線（經 taiwan-atlas 轉製）簡化繪製，金門縣、連江縣以插圖表示。');
  host.append(ttl,head,grid,note);council(m);archived=allFinal&&m.council?.final_races===m.council?.races}
 const whole=s=>s&&s.final_races===s.races&&s.elected===s.seats&&Array.isArray(s.parties)&&s.parties.reduce((a,x)=>a+x.seats,0)===s.seats;
 function seatBody(s){const bar=el('div','cs-bar'),list=el('ul','cs-list');bar.setAttribute('aria-hidden','true');
  for(const x of s.parties){const seg=el('span');seg.style.width=(x.seats/s.seats*100).toFixed(3)+'%';seg.style.background=col(x.party);bar.append(seg);const li=el('li'),sw=el('span','rm-sw');sw.style.background=col(x.party);li.append(sw,el('span','cs-p',pname(x.party)),el('span','cs-n',nf.format(x.seats)+' 席'));list.append(li)}return [bar,list]}
 let scope='all';
 function council(m){const box=document.getElementById('council-sum');if(!box)return;box.hidden=true;box.replaceChildren();const c=m.council;if(!whole(c))return;
  const names=new Map(m.counties.map(x=>[x.code,x.name])),top=el('div','cs-top'),lab=el('label','cs-scope'),sel=el('select');sel.id='cs-scope';lab.append(el('span','sr-only','議員席次範圍'),sel);
  const all=el('option',null,'全國');all.value='all';sel.append(all);for(const [code,name] of names)if(whole(c.counties?.[code])){const o=el('option',null,name);o.value=code;sel.append(o)}
  if(![...sel.options].some(o=>o.value===scope))scope='all';sel.value=scope;top.append(el('h3','rm-title','縣市議員'),lab);
  const head=el('div','rl-head'),body=el('div','cs-body'),link=el('a','reader-link');
  const show=()=>{const s=scope==='all'?c:c.counties[scope];head.replaceChildren(el('strong',null,'開票完成'),seps(scope==='all'?'全國':names.get(scope),'中選會已標示全部 '+nf.format(s.seats)+' 席當選',nf.format(s.races)+' 個選區'));body.replaceChildren(...seatBody(s));link.replaceChildren(el('span',null,(scope==='all'?'各選區當選人與議員選區地圖':names.get(scope)+'各選區當選人與選區地圖')+' →'));link.href='results.html?'+(scope==='all'?'':'county='+scope+'&')+'office=council'};
  sel.addEventListener('change',()=>{scope=sel.value;show()});show();
  box.append(top,head,body,el('p','small','依各當選人之推薦政黨統計，與結果頁「政黨提名與當選席次」相同。'),link);box.hidden=false}
 function load(){if(Date.now()<opening){settled('map');return}Promise.all(['data/taiwan-counties-map.json','data/results-map.json?t='+Date.now()].map(u=>fetch(u,{cache:u.includes('?t=')?'no-store':'default'}).then(r=>r.ok?r.json():Promise.reject()))).then(([g,m])=>{if(!(Object.keys(g.counties||{}).length===22&&Array.isArray(m.counties)&&m.counties.length===22))throw Error('bad data');host.style.minHeight='';draw(g,m)}).catch(()=>{const st=document.getElementById('rm-status');if(st&&!host.querySelector('svg')){const a=st.querySelector('a');if(a)st.replaceChildren('開票資料未能載入；稍後將自動重試，亦可直接查閱 ',a,'。');host.style.minHeight='0'}}).finally(()=>settled('map'))}
 let archived=false;load();setInterval(()=>{if(!document.hidden&&!archived)load()},180000);})();
// Back/forward and reload: the browser restores the scroll position before the results map and the
// candidate list exist, so the page lands at its bottom. Remember the element at the top of the screen
// and return to it once it has been rendered again. The page stays hidden meanwhile (main.pre-jump, see
// settled() above), and is shown at that place: drawn while in view, the map moved what was below it (0.08
// at 390px, 0.32 at 1280px).
(()=>{const KEY=()=>'civiclens-pos:'+location.pathname+location.search;try{history.scrollRestoration='manual'}catch{return}
 // Saved when the page is left and when it is hidden (a phone may discard a background tab without a pagehide).
 const save=()=>{let a=null;for(const e of document.querySelectorAll('main [id], #results [id]')){if(e.closest('[hidden]'))continue;const r=e.getBoundingClientRect();if(r.height&&r.bottom>0){a={id:e.id,top:Math.round(r.top)};if(r.top>=0)break}}try{sessionStorage.setItem(KEY(),JSON.stringify({y:Math.round(scrollY),a}))}catch{}};
 addEventListener('pagehide',save);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')save()});
 const nav=performance.getEntriesByType?.('navigation')?.[0]?.type;if(nav!=='back_forward'&&nav!=='reload')return;let saved=null;try{saved=JSON.parse(sessionStorage.getItem(KEY())||'null')}catch{}if(!saved||!(saved.y>0))return;
 window.civiclensRestoring=saved;let stop=false,n=0;const quit=()=>{stop=true};for(const ev of ['wheel','touchstart','keydown','mousedown'])addEventListener(ev,quit,{once:true,passive:true});
 const place=()=>{const el=saved.a&&document.getElementById(saved.a.id);if(el&&el.getBoundingClientRect().height){scrollTo(0,el.getBoundingClientRect().top+scrollY-saved.a.top);return true}if(document.documentElement.scrollHeight>=saved.y+innerHeight)scrollTo(0,saved.y);return false};
 saved.now=()=>{if(!stop)place()};
 // A place in or below the candidate directory waits for it as well: scripts/explorer.js then starts at once
 // (saved.dir), as the directory's growth above the place would move it (0.36 at 390px).
 const a=saved.a,dir=document.getElementById('directory'),ae=a&&document.getElementById(a.id);saved.dir=!!(a&&dir&&(/^person-|^explorer|^county-panel|^directory/.test(a.id)||ae&&(dir.contains(ae)||dir.compareDocumentPosition(ae)&Node.DOCUMENT_POSITION_FOLLOWING)));if(saved.dir)jumpWait.add('dir');
 const step=()=>{if(stop||n++>60)return;if(place()&&n>8)return;setTimeout(step,100)};
 if(document.readyState==='loading')addEventListener('DOMContentLoaded',step);else step()})();
// A link to a section further down (#directory, #referendum …) is followed as soon as that section exists, before the
// results above it are drawn; their growth then pushed the section down, on tablets by up to 900 px, and the browser
// did not always compensate. Until the reader scrolls, taps or presses a key (or for ten seconds), each change in the
// height of the results returns the target to the top of the screen, as the link itself would place it.
(()=>{if(window.civiclensRestoring||location.hash.length<2||!window.ResizeObserver)return;let t=null;try{t=document.getElementById(decodeURIComponent(location.hash.slice(1)))}catch{}
 const box=document.getElementById('results');if(!t||!box||box.contains(t)&&t!==box)return;let stop=false;const ro=new ResizeObserver(()=>{if(!stop)t.scrollIntoView({block:'start',behavior:'instant'})});
 const quit=()=>{stop=true;ro.disconnect()};for(const ev of ['wheel','touchstart','keydown','mousedown'])addEventListener(ev,quit,{once:true,passive:true});ro.observe(box);setTimeout(quit,10000)})();
// A table that does not fit scrolls inside a region that takes focus (as on the results and 2024 pages); the
// statistics table fits down to 320px, so it adds a tab stop only when it does not. The markup keeps the stop for
// browsers without ResizeObserver, and a table that has focus keeps its stop.
(()=>{if(!window.ResizeObserver)return;const wraps=[...document.querySelectorAll('.tablewrap[role=region],.t11-wrap[role=region]')];if(!wraps.length)return;
 const fit=()=>{for(const w of wraps){w.dataset.label||=w.getAttribute('aria-label');
  if(w.scrollWidth>w.clientWidth+1){w.tabIndex=0;w.setAttribute('role','region');w.setAttribute('aria-label',w.dataset.label)}
  else if(document.activeElement!==w){w.removeAttribute('tabindex');w.removeAttribute('role');w.removeAttribute('aria-label')}}};
 fit();const ro=new ResizeObserver(fit);for(const w of wraps){ro.observe(w);if(w.firstElementChild)ro.observe(w.firstElementChild)}})();
