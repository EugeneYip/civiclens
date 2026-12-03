// Display mode (淺色／深色) on the reader pages: results.html, districts.html, gazettes.html.
// Needs a local server on 127.0.0.1:8765; external requests are blocked intentionally.
// Set AXE_PATH to axe.min.js to also run axe in dark mode; without it the axe part is skipped.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const BASE = "http://127.0.0.1:8765/";
const local = route => route.request().url().startsWith(BASE) ? route.continue() : route.abort();
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||"/usr/bin/google-chrome",headless:true,args:["--no-sandbox"]});
 const errors=[];
 const open=async(ctx,path)=>{const p=await ctx.newPage();p.on("pageerror",e=>errors.push(path+": "+String(e)));p.on("console",m=>{if(m.type()==="error"&&!m.text().includes("Failed to load resource"))errors.push(path+": "+m.text())});await p.route("**/*",local);await p.goto(BASE+path,{waitUntil:"networkidle"});return p};
 const theme=p=>p.evaluate(()=>({mode:document.documentElement.dataset.theme,setting:document.documentElement.dataset.themeSetting}));
 const bg=(p,sel)=>p.locator(sel).first().evaluate(e=>getComputedStyle(e).backgroundColor);
 try{
  // Light device, phone width: the header switch changes the mode and the choice survives a reload.
  {const ctx=await browser.newContext({viewport:{width:320,height:700},colorScheme:"light",isMobile:true,hasTouch:true});
   for(const path of ["results.html","districts.html","gazettes.html"]){
    const p=await open(ctx,path);
    assert.deepEqual(await theme(p),{mode:"light",setting:"auto"},path+" follows a light device");
    const t=p.locator("header [data-theme-toggle]");assert.equal(await t.count(),1,path+" has one header switch");
    assert.equal(await p.locator("footer [data-theme-choice] button").count(),3,path+" footer offers 自動／淺色／深色");
    assert.ok(await p.evaluate(()=>{const h=document.querySelector("header"),k=[...h.children].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect());return document.documentElement.scrollWidth<=innerWidth&&k.every(r=>r.right<=innerWidth&&r.left>=0)&&k.every((r,i)=>!i||r.left>=k[i-1].right-0.5)}),path+" header fits 320px without overlap");
    assert.equal(await bg(p,"header"),"rgb(255, 255, 255)",path+" light header stays white");
    await t.click();
    assert.deepEqual(await theme(p),{mode:"dark",setting:"dark"},path+" switch turns dark");
    assert.equal(await p.evaluate(()=>localStorage.getItem("civiclens-theme")),"dark");
    assert.equal(await bg(p,"body"),"rgb(18, 23, 25)",path+" dark page background");
    await p.reload({waitUntil:"networkidle"});
    assert.deepEqual(await theme(p),{mode:"dark",setting:"dark"},path+" dark mode persists across a reload");
    assert.ok((await p.locator("header [data-theme-toggle]").getAttribute("aria-label")).startsWith("改為淺色顯示"),"switch names the mode it switches to");
    const g=p.locator("footer [data-theme-choice]");assert.equal(await g.getAttribute("role"),"group");
    assert.deepEqual(await g.locator("button").evaluateAll(bs=>bs.map(b=>b.textContent+":"+b.getAttribute("aria-pressed"))),["自動:false","淺色:false","深色:true"],path+" footer group marks the stored choice");
    await g.locator("button",{hasText:"淺色"}).click();
    assert.deepEqual(await theme(p),{mode:"light",setting:"light"});
    assert.deepEqual(await g.locator("button").evaluateAll(bs=>bs.map(b=>b.getAttribute("aria-pressed"))),["false","true","false"]);
    await g.locator("button",{hasText:"自動"}).click();
    assert.deepEqual(await theme(p),{mode:"light",setting:"auto"},path+" 自動 returns to the device setting");
    assert.equal(await p.evaluate(()=>localStorage.getItem("civiclens-theme")),null,"自動 clears the stored choice");
    await p.close()}
   await ctx.close()}
  // Dark device: 自動 resolves to dark before any script on the page runs, and colours come from the tokens.
  {const ctx=await browser.newContext({viewport:{width:390,height:844},colorScheme:"dark",isMobile:true,hasTouch:true});
   const p=await open(ctx,"results.html?county=03&office=council&district=1");
   assert.deepEqual(await theme(p),{mode:"dark",setting:"auto"},"colorScheme dark resolves to dark");
   assert.equal(await p.locator('meta[name="theme-color"]').getAttribute("content"),"#121719");
   await p.locator("#council-map svg").waitFor();await p.locator("#result-rows tr.elected").first().waitFor();
   const card=await bg(p,".result-card");assert.equal(card,"rgb(27, 34, 37)","dark cards");
   assert.equal(await p.locator("#council-map .cm-towns").evaluate(e=>getComputedStyle(e).stroke),card,"town lines take the card colour in dark mode");
   assert.notEqual(await p.locator("#council-map .cm-sel-outline").evaluate(e=>getComputedStyle(e).stroke),"rgb(27, 38, 43)","selected outline is not the light-mode dark line");
   assert.equal(await p.locator("#result-rows tr.elected .res").first().evaluate(e=>getComputedStyle(e).backgroundColor),"rgb(214, 226, 229)","當選 tag uses the dark tag colours");
   {const tie=p.locator("#council-map path.cm-tie");if(await tie.count()){assert.ok(await tie.evaluateAll(ps=>ps.every(x=>x.style.fill==="var(--cm-tie)")),"tied districts take the theme's grey");assert.equal(await tie.first().evaluate(e=>getComputedStyle(e).fill),"rgb(170, 180, 184)")}}
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"no sideways scroll in dark mode");
   // Printing uses the light palette (pale dark-mode text would vanish on paper) and hides the mode switches; the
   // stored choice is untouched and the screen returns to dark afterwards. page.pdf fires beforeprint/afterprint.
   await p.evaluate(()=>{window.__printed=[];
     matchMedia("print").addEventListener("change",e=>{if(e.matches)__printed.push([document.documentElement.dataset.theme,getComputedStyle(document.querySelector(".result-card")).backgroundColor,getComputedStyle(document.querySelector("[data-theme-toggle]")).display,
       [...document.querySelectorAll(".print-url")].map(s=>s.textContent).find(t=>t.startsWith("（db.cec.gov.tw"))||""])})});
   await p.pdf({format:"A4"});
   // Paper cannot follow a link, so each outside link in the text is followed by its address; they go away afterwards.
   const [printed]=await p.evaluate(()=>__printed);
   assert.deepEqual(printed.slice(0,3),["light","rgb(255, 255, 255)","none"],"printed in the light palette without the mode switch");
   assert.match(printed[3],/^（db\.cec\.gov\.tw[^）]*）$/,"printed links show their address");
   assert.equal(await p.locator(".print-url").count(),0,"addresses removed after printing");
   assert.deepEqual(await theme(p),{mode:"dark",setting:"auto"},"back to dark after printing");
   await p.close();await ctx.close()}
  // A printed address in a row of links (the county panel's 首長名單／官方目錄) sits on the same line as its link's text,
  // not at the top of the row's 44px touch height.
  {const ctx=await browser.newContext({viewport:{width:794,height:1000}});const p=await open(ctx,"index.html?county=01");await p.locator("#chief-notice[href]").waitFor();
   await p.emulateMedia({media:"print"});await p.evaluate(()=>dispatchEvent(new Event("beforeprint")));
   const off=await p.evaluate(()=>[...document.querySelectorAll(".county-doc-links .print-url")].map(s=>{const mid=e=>{const r=document.createRange();r.selectNodeContents(e);const b=[...r.getClientRects()].filter(x=>x.width).pop();return (b.top+b.bottom)/2};return Math.abs(mid(s)-mid(s.previousElementSibling))}));
   assert.equal(off.length,2,"both county links print their address");assert.ok(off.every(d=>d<=3),"printed addresses line up with their links: "+off);
   // In a row of links laid out as flex items, an address starts on its link's line rather than wrapping on its own to the
   // next line, beside the next link (the home page's source list, V0.1.169). The source folds print only if the reader
   // opened them; a closed fold gets no addresses.
   assert.equal(await p.locator(".resource-links .print-url").count(),0,"no addresses are added inside a closed fold");
   await p.evaluate(()=>{dispatchEvent(new Event("afterprint"));for(const d of document.querySelectorAll("details"))if(d.querySelector(".source,.resource-links"))d.open=true;dispatchEvent(new Event("beforeprint"))});
   const apart=await p.evaluate(()=>[...document.querySelectorAll(".resource-links .print-url,.source .print-url")].map(s=>{const rs=e=>{const r=document.createRange();r.selectNodeContents(e);return [...r.getClientRects()].filter(x=>x.width)};const a=rs(s.previousElementSibling).pop(),u=rs(s)[0];return Math.round(Math.abs((a.top+a.bottom)/2-(u.top+u.bottom)/2))}));
   assert.ok(apart.length>=4&&apart.every(d=>d<=3),"home: printed source addresses start on their links' lines: "+apart);
   await p.evaluate(()=>dispatchEvent(new Event("afterprint")));await ctx.close()}
  // The gazette reader's 「在本頁載入」 button does nothing on paper, so it is left out of the printout.
  {const ctx=await browser.newContext({viewport:{width:794,height:1000}});const p=await open(ctx,"gazettes.html?county=01");await p.locator("#load").waitFor();
   await p.emulateMedia({media:"print"});assert.equal(await p.locator("#load").evaluate(e=>getComputedStyle(e).display),"none","in-page load button hidden in print");
   await p.emulateMedia({media:"screen"});assert.notEqual(await p.locator("#load").evaluate(e=>getComputedStyle(e).display),"none","shown on screen");await ctx.close()}
  // An embedded PDF does not print, so its empty frame is left out (it took a second page of its own); where 「開啟原始 PDF」
  // is the main action, it prints as a link (its white text would come out pale grey once the browser drops the dark fill);
  // and a printed address keeps the slashes of its query readable (「?dir=115/13屏東縣/02縣議員」, not %2F).
  for(const [w,pdf] of [[1280,true],[794,false],[390,false]]){const ctx=await browser.newContext({viewport:{width:w,height:900},colorScheme:"dark"});await ctx.addInitScript(v=>Object.defineProperty(Navigator.prototype,"pdfViewerEnabled",{get:()=>v}),pdf);
   const p=await open(ctx,"gazettes.html?county=13&office=council");await p.locator("#county:not([disabled])").waitFor();await p.waitForTimeout(200);
   await p.evaluate(()=>dispatchEvent(new Event("beforeprint")));await p.emulateMedia({media:"print"});
   const r=await p.evaluate(()=>{const o=getComputedStyle(document.getElementById("original"));return {viewer:getComputedStyle(document.getElementById("viewer")).display,bg:o.backgroundColor,color:o.color,urls:[...document.querySelectorAll(".print-url")].map(s=>s.textContent)}});
   assert.equal(r.viewer,"none",w+": the PDF frame is not printed");assert.ok(r.bg==="rgba(0, 0, 0, 0)"&&r.color==="rgb(39, 75, 89)",w+": 開啟原始 PDF prints as a link ("+r.bg+", "+r.color+")");
   assert.ok(r.urls.includes("（eebulletin.cec.gov.tw/?dir=115/13屏東縣/02縣議員）")&&!r.urls.some(u=>/%2F/i.test(u)),w+": printed addresses read as text: "+r.urls.join(" "));
   assert.ok(await p.evaluate(()=>[...document.querySelectorAll(".tools .print-url")].every(s=>{const rs=e=>{const r=document.createRange();r.selectNodeContents(e);return [...r.getClientRects()].filter(x=>x.width)};const a=rs(s.previousElementSibling).pop(),u=rs(s)[0];return Math.abs((a.top+a.bottom)/2-(u.top+u.bottom)/2)<=3})),w+": each printed address starts on its link's line");
   // The short note on limits (資料與閱讀限制) prints open, and closes again afterwards (V0.1.166).
   assert.ok(await p.locator("details[data-print-open]").evaluate(d=>d.open&&d.getBoundingClientRect().height>100),w+": the notes fold prints open");
   const pages=(await p.pdf({format:"A4"})).toString("latin1").match(/\/Type\s*\/Page\b/g).length;assert.equal(pages,1,w+": the reader prints on one page");
   await p.evaluate(()=>dispatchEvent(new Event("afterprint")));await p.emulateMedia({media:"screen"});
   assert.equal(await p.locator("details[data-print-open]").evaluate(d=>d.open),false,w+": the notes fold closes after printing");await ctx.close()}
  // Focus rings round links at the edges of a table that may scroll sideways are not clipped by it: the 2024 page's tables
  // of legislators (last row; first and last columns at 320px) had one side of the ring cut off (V0.1.164).
  for(const w of [320,1280]){const ctx=await browser.newContext({viewport:{width:w,height:900}});const p=await open(ctx,"history-2024.html");await p.locator("#term11 table a").first().waitFor({timeout:15000});
   const cut=await p.evaluate(()=>[...document.querySelectorAll(".result-table-wrap")].filter(x=>x.getClientRects().length&&x.scrollWidth<=x.clientWidth+1).flatMap(x=>{const b=x.getBoundingClientRect();return [...x.querySelectorAll("a")].filter(a=>{const r=a.getBoundingClientRect();return r.width&&(r.left-5<b.left-0.5||r.right+5>b.right+0.5||r.bottom+5>b.bottom+0.5)}).map(a=>a.textContent.slice(0,10))}));
   assert.deepEqual(cut,[],w+": focus rings fit inside the table boxes");await ctx.close()}
  // Home page print: a section heading and its status line stay with the map or seat bars after them.
  {const ctx=await browser.newContext({viewport:{width:1280,height:900}});const p=await open(ctx,"");await p.emulateMedia({media:"print"});
   assert.deepEqual(await p.evaluate(()=>[".rm-title",".rl-head",".cs-top"].map(s=>getComputedStyle(document.querySelector(s)).breakAfter)),["avoid","avoid","avoid"],"result headings keep with what follows in print");await ctx.close()}
  // axe in dark mode (optional: AXE_PATH).
  if(process.env.AXE_PATH){const axe=fs.readFileSync(process.env.AXE_PATH,"utf8");
   for(const [w,h] of [[390,844],[1280,900]]){const ctx=await browser.newContext({viewport:{width:w,height:h},colorScheme:"dark",isMobile:w<700,hasTouch:w<700});
    for(const path of ["results.html?county=03&office=chief","results.html?county=01&office=council&district=1","gazettes.html"]){
     const p=await open(ctx,path);if(path.startsWith("results"))await p.locator("#result-rows tr").first().waitFor();
     await p.addScriptTag({content:axe});const r=await p.evaluate(async()=>(await window.axe.run(document,{resultTypes:["violations"]})).violations.map(v=>v.id+" "+v.nodes.map(n=>n.target.join(" ")).slice(0,3).join(", ")));
     assert.deepEqual(r,[],"axe (dark, "+w+"px) "+path);await p.close()}
    await ctx.close()}
  }else console.log("AXE_PATH not set: axe checks skipped");
  // The header holds the site name 「選舉資訊整合」, the page title, a source link and the switch; at every width from 320px
  // they fit side by side without overlap or sideways scroll (below 360px the page title, which repeats the h1, is hidden).
  {const ctx=await browser.newContext({viewport:{width:320,height:600}});
   for(const path of ["results.html","districts.html","gazettes.html","history-2024.html","404.html"]){const p=await open(ctx,path);
    for(let w=320;w<=1280;w+=(w<520?10:190)){await p.setViewportSize({width:w,height:600});
     const r=await p.evaluate(()=>{const h=document.querySelector("header"),k=[...h.children].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect());return document.documentElement.scrollWidth<=innerWidth&&k.every(r=>r.right<=innerWidth&&r.left>=0)&&k.every((r,i)=>!i||r.left>=k[i-1].right-0.5)&&h.querySelector(".back").textContent==="← 選舉資訊整合"});
     assert.ok(r,path+" header fits at "+w+"px")}
    await p.close()}
   await ctx.close()}
  // A short quotation (up to six characters, e.g. 「在本頁載入」) never splits across lines, even where the segmenter
  // knows no word there (載入 segments as 載|入). The gazette reader's phone hint names two buttons in quotes.
  {const ctx=await browser.newContext({viewport:{width:320,height:700}});const p=await open(ctx,"gazettes.html?county=01&office=council");
   await p.locator("#pdf-hint").waitFor();
   const split=async()=>p.evaluate(()=>{const out=[];for(const blk of document.querySelectorAll("main p,main li,main figcaption")){if(!blk.getClientRects().length)continue;
     const w=document.createTreeWalker(blk,NodeFilter.SHOW_TEXT),ch=[];while(w.nextNode()){const t=w.currentNode;for(let i=0;i<t.length;i++){const r=document.createRange();r.setStart(t,i);r.setEnd(t,i+1);const c=r.getClientRects()[0];ch.push([t.data[i],c?c.top:null])}}
     const s=ch.map(c=>c[0]).join("");for(const m of s.matchAll(/「[^「」\s]{2,6}」/g))for(let i=m.index+1;i<m.index+m[0].length-2;i++)if(ch[i][1]!=null&&ch[i+1][1]!=null&&ch[i+1][1]>ch[i][1]+4)out.push(m[0])}
     return out});
   for(const w of [320,340,360,390]){await p.setViewportSize({width:w,height:700});await p.waitForTimeout(100);assert.deepEqual(await split(),[],"no short quotation splits at "+w+"px")}
   // The results page keeps the CEC marks with their words (「◎當選」「●婦女保障當選」 once split after the symbol).
   await p.goto(BASE+"results.html",{waitUntil:"networkidle"});
   for(const w of [320,340,360,390]){await p.setViewportSize({width:w,height:700});await p.waitForTimeout(100);
    const tops=await p.locator(".result-card p .nw").evaluateAll(es=>es.filter(e=>/^[◎●]/.test(e.textContent)).map(e=>e.getClientRects().length));
    assert.ok(tops.length===2&&tops.every(n=>n===1),"marked terms stay on one line at "+w+"px")}
   await p.goto(BASE+"gazettes.html?county=01&office=council",{waitUntil:"networkidle"});await p.locator("#pdf-hint").waitFor();
   assert.equal(await p.locator("#pdf-hint").evaluate(e=>e.textContent),"手機瀏覽器多無法在頁內翻閱 PDF，請點「開啟原始 PDF」，以裝置的檢視器閱讀；仍可按「在本頁載入」嘗試。","the hint text is unchanged");
   // A wide window whose browser has no PDF viewer is a desktop browser, not a phone, and the hint says so.
   {const dx=await browser.newContext({viewport:{width:1280,height:900}}),q=await dx.newPage();await q.addInitScript(()=>Object.defineProperty(Navigator.prototype,"pdfViewerEnabled",{get:()=>false}));await q.route("**/*",local);
    await q.goto(BASE+"gazettes.html",{waitUntil:"networkidle"});await q.locator("#pdf-hint").waitFor();
    assert.ok((await q.locator("#pdf-hint").textContent()).startsWith("此瀏覽器無法在頁內顯示 PDF，請點"),"desktop hint without a PDF viewer");await dx.close()}
   await ctx.close()}
  // Districts page: wrapped winner names hang under the first name (not under the 當選 label); results page: the prior-term
  // note shows its date as 「2022年11月26日」.
  {const ctx=await browser.newContext({viewport:{width:320,height:700}});const p=await open(ctx,"districts.html?county=02");await p.locator("p.district-won").first().waitFor();
   const bad=await p.locator("p.district-won").evaluateAll(ps=>ps.flatMap(p=>{const n=[...p.querySelectorAll(".nw")].map(e=>{const r=e.getClientRects();return [Math.round(r[0].left),Math.round(r[0].top),r.length]});
     const tops=[...new Set(n.map(x=>x[1]))];return tops.slice(1).map(t=>n.find(x=>x[1]===t)[0]).filter(x=>x!==n[0][0]).concat(n.some(x=>x[2]>1)?["split"]:[])}));
   assert.deepEqual(bad,[],"wrapped winner names line up with the first name");
   await p.goto(BASE+"results.html?county=10&office=chief",{waitUntil:"networkidle"});
   assert.match(await p.locator("p",{hasText:"111年縣市長選舉"}).first().innerText(),/（2022年11月26日）/,"prior-term date in Chinese form");
   await ctx.close()}
  // Forced colours (Windows 對比佈景主題): the party swatches and seat bars keep their colours, since the map they key keeps
  // its colours; a selected county button takes the system highlight instead of looking like the others.
  {const ctx=await browser.newContext({viewport:{width:390,height:844},forcedColors:"active"});const p=await open(ctx,"results.html?county=01&office=council&district=1");
   await p.locator(".seat-sw").first().waitFor();
   const sw=await p.locator(".seat-sw,.seat-bar span").evaluateAll(es=>[...new Set(es.map(e=>getComputedStyle(e).backgroundColor))]);
   assert.ok(sw.length>=3,"seat swatches keep distinct party colours in forced colours: "+sw);
   // The share bar under each percentage is a background gradient, which forced colours would drop; it is redrawn
   // in the system text colour, and the text keeps the system colours. A selected indigenous-district chip takes the
   // system highlight (in forced colours its own background would be cleared and it would look like the others).
   const share=await p.locator("td.share").first().evaluate(e=>{const s=getComputedStyle(e),n=getComputedStyle(e.previousElementSibling);return {img:s.backgroundImage,color:s.color,other:n.color}});
   assert.match(share.img,/^linear-gradient/,"the share bar is still drawn in forced colours");assert.equal(share.color,share.other,"share text keeps the system text colour");
   await p.goto(BASE+"results.html?county=01&office=council&district=7",{waitUntil:"networkidle"});await p.locator(".cm-chip-sel").waitFor();
   const [chipOn,chipOff]=await p.evaluate(()=>[getComputedStyle(document.querySelector(".cm-chip-sel")).backgroundColor,getComputedStyle(document.querySelector(".cm-chip:not(.cm-chip-sel)")).backgroundColor]);
   assert.notEqual(chipOn,chipOff,"the selected indigenous-district chip stands out in forced colours");
   await p.goto(BASE+"index.html?county=01&office=council",{waitUntil:"networkidle"});await p.locator(".county button[aria-pressed=true]").first().scrollIntoViewIfNeeded();
   const [on,off]=await p.evaluate(()=>[getComputedStyle(document.querySelector(".county button[aria-pressed=true]")).backgroundColor,getComputedStyle(document.querySelector(".county button:not([aria-pressed=true])")).backgroundColor]);
   assert.notEqual(on,off,"the selected county stands out in forced colours");
   assert.ok((await p.locator(".rm-sw").evaluateAll(es=>new Set(es.map(e=>getComputedStyle(e).backgroundColor)).size))>=3,"map legend swatches keep their colours");
   // The referendum bars are painted in the system text colour on an outlined track rather than vanishing.
   const rl=await p.locator(".rl-fill").evaluateAll(es=>es.map(e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e.parentElement).backgroundColor,getComputedStyle(e.parentElement).outlineStyle]));
   assert.ok(rl.length>=3&&rl.every(([f,t,o])=>f!==t&&o==="solid"),"referendum bars stay visible in forced colours: "+JSON.stringify(rl));
   await ctx.close()}
  // Districts search: no match in this county names the counties that do match, and a tap switches county, keeps the
  // query and returns focus to the search box.
  {const ctx=await browser.newContext({viewport:{width:390,height:800}});const p=await open(ctx,"districts.html?county=02");await p.locator("#query:not([disabled])").waitFor();
   await p.locator("#query").fill("大安");await p.locator(".district-other button").first().waitFor();
   assert.deepEqual(await p.locator(".district-other button").allTextContents(),["臺北市（1 個選舉區）","臺中市（2 個選舉區）"],"other counties that match");
   await p.locator(".district-other button",{hasText:"臺北市"}).click();
   assert.equal(await p.locator("#county").inputValue(),"01");assert.equal(await p.locator("#query").inputValue(),"大安");
   assert.deepEqual(await p.locator(".district-card h2").allTextContents(),["第6選舉區"]);assert.equal(await p.evaluate(()=>document.activeElement.id),"query");
   await p.locator("#query").fill("xyz");assert.equal(await p.locator(".district-other").count(),0,"no list when nothing matches anywhere");
   await ctx.close()}
  // Reader text spacing (WCAG 1.4.12: line height 1.5, letter spacing .12em, word spacing .16em): the header title and
  // external link wrap instead of pushing the display switch off screen, and the 2024 map grid stays inside the page.
  {const SP="*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}";
   for(const [path,w] of [["results.html",360],["history-2024.html",360],["history-2024.html",390],["districts.html",390]]){
    const ctx=await browser.newContext({viewport:{width:w,height:800}});const p=await open(ctx,path);await p.addStyleTag({content:SP});await p.waitForTimeout(100);
    assert.ok(await p.evaluate(()=>document.querySelector("header .theme-toggle").getBoundingClientRect().right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth),path+" at "+w+": no sideways scroll with text spacing");
    await ctx.close()}}
  // Districts page loading: the list is drawn once, already with its winners (the third file is fetched alongside the
  // others, so cards do not grow a moment later), the source line sits above the list, and nothing on screen shifts.
  {const ctx=await browser.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();p.on("pageerror",e=>errors.push("districts load: "+String(e)));
   await p.route("**/*",async r=>{const u=r.request().url();if(!u.startsWith(BASE))return r.abort();if(/council-districts|results-snapshot/.test(u))await new Promise(f=>setTimeout(f,u.includes("snapshot")?900:300));return r.continue()});
   await p.addInitScript(()=>{window.__ls=0;window.__first=null;new PerformanceObserver(l=>{for(const e of l.getEntries())__ls+=e.value}).observe({type:"layout-shift",buffered:true});
     new MutationObserver(()=>{const c=document.querySelector(".district-card");if(c&&__first===null)__first=!!c.querySelector(".district-won")}).observe(document,{childList:true,subtree:true})});
   await p.goto(BASE+"districts.html?county=02",{waitUntil:"networkidle"});await p.locator(".district-won").first().waitFor();await p.waitForTimeout(300);
   assert.equal(await p.evaluate(()=>__first),true,"the first drawing of the list already shows the winners");
   const ls=await p.evaluate(()=>__ls);assert.ok(ls<0.01,"no layout shift while the districts page loads ("+ls+")");
   assert.equal(await p.locator("main[data-loading]").count(),0,"space held for the list is released once it is drawn");
   assert.ok(await p.evaluate(()=>document.querySelector("main>p.district-source").compareDocumentPosition(document.getElementById("districts"))&Node.DOCUMENT_POSITION_FOLLOWING),"source line above the list");
   await ctx.close()}
  // A county with few districts (嘉義市, 2) leaves the window partly empty: the footer stays invisible until the list is
  // drawn, so it does not move up into view (0.023 on a phone, V0.1.161). The 「其他縣市符合」 buttons keep their own
  // size and colour in their word pieces, and the search field has the site's focus ring and ink colour.
  {const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await ctx.newPage();p.on("pageerror",e=>errors.push("districts 20: "+String(e)));
   await p.route("**/*",async r=>{const u=r.request().url();if(!u.startsWith(BASE))return r.abort();if(/\/data\/[^?]*\.json/.test(u))await new Promise(f=>setTimeout(f,800));return r.continue()});
   await p.addInitScript(()=>{window.__ls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())__ls+=e.value}).observe({type:"layout-shift",buffered:true})});
   await p.goto(BASE+"districts.html?county=20",{waitUntil:"domcontentloaded"});await p.waitForTimeout(300);
   assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector("footer")).visibility),"hidden","footer held while loading");
   await p.locator(".district-card").first().waitFor();await p.waitForLoadState("networkidle");await p.waitForTimeout(500);
   const ls=await p.evaluate(()=>__ls);assert.ok(ls<0.01,"districts.html?county=20 on a phone: no layout shift ("+ls.toFixed(4)+")");
   await p.goto(BASE+"districts.html?county=22",{waitUntil:"networkidle"});await p.fill("#query","東區");await p.locator(".district-other button").first().waitFor();
   const st=await p.evaluate(()=>[...document.querySelectorAll(".district-other button")].map(b=>{const c=getComputedStyle(b);return [...b.querySelectorAll("span")].every(x=>{const y=getComputedStyle(x);return y.color===c.color&&y.fontSize===c.fontSize})}));
   assert.ok(st.length&&st.every(Boolean),"other-county buttons: word pieces keep the button's size and colour");
   await p.locator("#query").focus();await p.keyboard.press("Shift+Tab");await p.keyboard.press("Tab");
   const f=await p.evaluate(()=>{const q=document.getElementById("query"),c=getComputedStyle(q),ink=getComputedStyle(document.body).getPropertyValue("--ink").trim();return {id:document.activeElement.id,w:c.outlineWidth,style:c.outlineStyle,color:c.color}});
   assert.ok(f.id==="query"&&f.w==="3px"&&f.style==="solid","search field focus ring "+JSON.stringify(f));
   // Printing: cards stay whole on a page, and the 「當選」 label keeps its background when backgrounds are not printed.
   await p.fill("#query","");await p.locator(".district-won").first().waitFor();await p.emulateMedia({media:"print"});
   assert.deepEqual(await p.evaluate(()=>[getComputedStyle(document.querySelector(".district-card")).breakInside,(c=>c.printColorAdjust||c.webkitPrintColorAdjust)(getComputedStyle(document.querySelector(".dw-label"))),getComputedStyle(document.getElementById("query").closest("label")).display]),["avoid","exact","none"],"print: whole cards, labels with their background, no search field");
   await ctx.close()}
  // Results page loading (V0.1.158): everything whose place depends on the data stays invisible until the first drawing,
  // with a 「讀取」 line standing in, so nothing on screen moves when the data arrives (it had moved 0.57). Every entry is
  // summed: under phone emulation Chromium marks shifts in the first half second as following input, which hid this.
  for(const [w,path] of [[390,"results.html"],[390,"results.html?county=01&office=council&district=1"],[390,"results.html?county=18&office=chief"],[1280,"results.html?county=03&office=council&district=16"]]){
   const ctx=await browser.newContext({viewport:{width:w,height:844}});const p=await ctx.newPage();p.on("pageerror",e=>errors.push(path+": "+String(e)));
   let release;const gate=new Promise(f=>release=f);
   await p.route("**/*",async r=>{const u=r.request().url();if(!u.startsWith(BASE))return r.abort();if(/\/data\/[^?]*\.json/.test(u))await gate;return r.continue()});
   await p.addInitScript(()=>{window.__ls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())__ls+=e.value}).observe({type:"layout-shift",buffered:true})});
   await p.goto(BASE+path,{waitUntil:"domcontentloaded"});await p.waitForTimeout(400);
   const held=await p.evaluate(()=>({loading:document.querySelector("main").hasAttribute("data-loading"),stand:getComputedStyle(document.querySelector(".result-main"),"::before").content,party:getComputedStyle(document.getElementById("party-heading")).visibility}));
   assert.ok(held.loading&&held.stand.includes("讀取")&&held.party==="hidden",path+" at "+w+": data-dependent content held while loading "+JSON.stringify(held));
   release();await p.waitForLoadState("networkidle");await p.locator("#result-rows tr").first().waitFor();await p.waitForTimeout(500);
   assert.equal(await p.locator("main[data-loading]").count(),0,path+": released after the first drawing");
   const ls=await p.evaluate(()=>__ls);assert.ok(ls<0.01,path+" at "+w+": no layout shift while the results page loads ("+ls.toFixed(4)+")");
   await ctx.close()}
  // 2024 record page entered by a #fragment (V0.1.160): the results page links to ?county=NN#regional, the home page to
  // #term11 and #media. Reserved heights cannot fit every county mid-page, so the page stays invisible until the data
  // arrive (main.pre-jump) and then appears in place, scrolled to the fragment (it had moved 0.21 at 390px).
  for(const [w,path,id] of [[390,"history-2024.html?county=16#regional","regional"],[390,"history-2024.html#sources","sources"],[390,"history-2024.html#media","media"],[390,"history-2024.html#legislators","legislators"],[1280,"history-2024.html?county=02#regional","regional"]]){
   const ctx=await browser.newContext({viewport:{width:w,height:844}});const p=await ctx.newPage();p.on("pageerror",e=>errors.push(path+": "+String(e)));
   let release;const gate=new Promise(f=>release=f);
   await p.route("**/*",async r=>{const u=r.request().url();if(!u.startsWith(BASE))return r.abort();if(/\/data\/[^?]*\.json/.test(u))await gate;return r.continue()});
   await p.addInitScript(()=>{window.__ls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())__ls+=e.value}).observe({type:"layout-shift",buffered:true})});
   await p.goto(BASE+path,{waitUntil:"domcontentloaded"});await p.waitForTimeout(400);
   const held=await p.evaluate(id=>({jump:document.querySelector("main").classList.contains("pre-jump"),target:getComputedStyle(document.getElementById(id)).visibility,line:getComputedStyle(document.querySelector("main"),"::after").content}),id);
   assert.ok(held.jump&&held.target==="hidden"&&held.line.includes("讀取"),path+" at "+w+": page held while loading "+JSON.stringify(held));
   release();await p.waitForLoadState("networkidle");await p.waitForFunction(()=>!document.querySelector("main").classList.contains("loading"));await p.waitForTimeout(600);
   const at=await p.evaluate(id=>({top:document.getElementById(id).getBoundingClientRect().top,end:Math.abs(scrollY+innerHeight-document.scrollingElement.scrollHeight)<2}),id);
   assert.ok(at.top>-2&&(at.top<80||at.end),path+" at "+w+": lands on the fragment (or the end of the page) "+JSON.stringify(at));
   const ls=await p.evaluate(()=>__ls);assert.ok(ls<0.01,path+" at "+w+": no layout shift while the 2024 page loads ("+ls.toFixed(4)+")");
   await ctx.close()}
  // Home page entered at a later section: the page stays hidden (main.pre-jump) until the referendum count and the county
  // map above the target are drawn, then appears with the target at the top; their growth (about 990px at 390px) had
  // moved the target, and even with the re-anchoring Chrome recorded a shift of about 0.93.
  for(const [w,path,id] of [[390,"?county=13&office=council&district=3#directory","directory"],[390,"#referendum","referendum"],[1280,"?county=01&office=chief&candidate=01-chief-1#directory","directory"]]){
   const ctx=await browser.newContext({viewport:{width:w,height:800},isMobile:w<800,hasTouch:w<800});const p=await ctx.newPage();p.on("pageerror",e=>errors.push(path+": "+String(e)));
   let release;const gate=new Promise(f=>release=f);
   await p.route("**/*",async r=>{const u=r.request().url();if(!u.startsWith(BASE))return r.abort();if(/\/data\/[^?]*\.json/.test(u))await gate;return r.continue()});
   await p.addInitScript(()=>{window.__ls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())__ls+=e.value}).observe({type:"layout-shift",buffered:true})});
   await p.goto(BASE+path,{waitUntil:"domcontentloaded"});await p.waitForTimeout(400);
   const held=await p.evaluate(id=>({jump:document.getElementById("main").classList.contains("pre-jump"),target:getComputedStyle(document.getElementById(id)).visibility,footer:getComputedStyle(document.querySelector("footer")).visibility,line:getComputedStyle(document.getElementById("main"),"::after").content}),id);
   assert.ok(held.jump&&held.target==="hidden"&&held.footer==="hidden"&&held.line.includes("讀取"),"home "+path+" at "+w+": page held while the results load "+JSON.stringify(held));
   release();await p.waitForFunction(()=>!document.getElementById("main").classList.contains("pre-jump"),null,{timeout:8000});await p.waitForLoadState("networkidle");await p.waitForTimeout(800);
   const top=await p.evaluate(id=>document.getElementById(id).getBoundingClientRect().top,id);assert.ok(top>-2&&top<80,"home "+path+" at "+w+": lands on the target ("+top+")");
   const ls=await p.evaluate(()=>__ls);assert.ok(ls<0.01,"home "+path+" at "+w+": no layout shift ("+ls.toFixed(4)+")");
   await ctx.close()}
  // Home page entered inside the candidate directory on a tall screen (1080×1920): the sections after the directory were
  // in view and moved as the national roster and the county's details arrived (0.10 to 0.15). After the page is shown
  // they stay hidden (main.dir-hold) until the directory has been drawn with all its files.
  {const path="?county=13&office=council&district=3#directory";
   const ctx=await browser.newContext({viewport:{width:1080,height:1920}});const p=await ctx.newPage();p.on("pageerror",e=>errors.push(path+": "+String(e)));
   let release;const gate=new Promise(f=>release=f);
   await p.route("**/*",async r=>{const u=r.request().url();if(!u.startsWith(BASE))return r.abort();if(/national-roster-supplement|\/county\/13\.json/.test(u))await gate;return r.continue()});
   await p.addInitScript(()=>{window.__ls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())__ls+=e.value}).observe({type:"layout-shift",buffered:true})});
   await p.goto(BASE+path,{waitUntil:"domcontentloaded"});await p.waitForFunction(()=>!document.getElementById("main").classList.contains("pre-jump"),null,{timeout:8000});await p.waitForTimeout(400);
   const held=await p.evaluate(()=>({hold:document.getElementById("main").classList.contains("dir-hold"),target:getComputedStyle(document.getElementById("directory")).visibility,next:getComputedStyle(document.getElementById("referendum")).visibility,footer:getComputedStyle(document.querySelector("footer")).visibility}));
   assert.deepStrictEqual(held,{hold:true,target:"visible",next:"hidden",footer:"hidden"},"home "+path+" at 1080x1920: the sections after the directory wait for it");
   release();await p.waitForFunction(()=>!document.getElementById("main").classList.contains("dir-hold"),null,{timeout:8000});await p.waitForLoadState("networkidle");await p.waitForTimeout(800);
   const after=await p.evaluate(()=>({top:Math.round(document.getElementById("directory").getBoundingClientRect().top),next:getComputedStyle(document.getElementById("referendum")).visibility,ls:__ls}));
   assert.ok(after.top>-2&&after.top<80&&after.next==="visible",JSON.stringify(after));assert.ok(after.ls<0.01,"home "+path+" at 1080x1920: no layout shift ("+after.ls.toFixed(4)+")");
   await ctx.close()}
  // Home page entered at #referendum on a tall screen: the page cannot scroll the target to the top, so the lower edge of
  // the candidate directory stays in view, and its growth moved the target (0.02). The page stays hidden until the
  // directory is drawn as well; on an ordinary screen the directory is out of view and nothing waits for it.
  {const path="#referendum";
   const ctx=await browser.newContext({viewport:{width:1080,height:1920}});const p=await ctx.newPage();p.on("pageerror",e=>errors.push(path+": "+String(e)));
   let release;const gate=new Promise(f=>release=f);
   await p.route("**/*",async r=>{const u=r.request().url();if(!u.startsWith(BASE))return r.abort();if(/national-roster-supplement|\/county\/01\.json/.test(u))await gate;return r.continue()});
   await p.addInitScript(()=>{window.__ls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())__ls+=e.value}).observe({type:"layout-shift",buffered:true})});
   await p.goto(BASE+path,{waitUntil:"domcontentloaded"});
   await p.waitForFunction(()=>document.querySelector("#results-map svg")&&!document.getElementById("ref-live").hidden,null,{timeout:8000});await p.waitForTimeout(300);
   const held=await p.evaluate(()=>({jump:document.getElementById("main").classList.contains("pre-jump"),dirInView:document.getElementById("directory").getBoundingClientRect().bottom>0}));
   assert.deepStrictEqual(held,{jump:true,dirInView:true},"home #referendum at 1080x1920: after the map and the referendum count, still held while the directory in view is drawn");
   release();await p.waitForFunction(()=>!document.getElementById("main").classList.contains("pre-jump"),null,{timeout:8000});await p.waitForLoadState("networkidle");await p.waitForTimeout(800);
   const ls=await p.evaluate(()=>__ls);assert.ok(ls<0.01,"home #referendum at 1080x1920: no layout shift ("+ls.toFixed(4)+")");await ctx.close();
   const c2=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const q=await c2.newPage();
   let rel2;const gate2=new Promise(f=>rel2=f);
   await q.route("**/*",async r=>{const u=r.request().url();if(!u.startsWith(BASE))return r.abort();if(/national-roster-supplement|\/county\/01\.json|gazettes\.json|published-roster/.test(u))await gate2;return r.continue()});
   await q.goto(BASE+path,{waitUntil:"domcontentloaded"});await q.waitForFunction(()=>!document.getElementById("main").classList.contains("pre-jump"),null,{timeout:8000});
   assert.ok(await q.evaluate(()=>document.getElementById("directory").getBoundingClientRect().bottom<=0),"home #referendum at 390: shown without waiting for the directory");rel2();await c2.close()}
  // A change of width in the middle of a page (a phone turned sideways, a tablet's split view, a window resized) keeps
  // the element at the top of the screen in place (scripts/theme.js); the browser's own scroll anchoring had kept a
  // different one, and the reader lost their place by up to 3,900 px (2024 page, 1024 → 507 px).
  for(const [path,at,from,to] of [["index.html",.6,[1024,768],[507,768]],["results.html?county=63&office=council&district=1",.6,[1024,768],[507,768]],["history-2024.html",.6,[1280,800],[640,800]],["districts.html",.3,[390,844],[844,390]]]){
   const ctx=await browser.newContext({viewport:{width:from[0],height:from[1]}});const p=await ctx.newPage();p.on("pageerror",e=>errors.push(path+": "+String(e)));
   await p.route("**/*",r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
   await p.goto(BASE+path,{waitUntil:"networkidle"});await p.waitForTimeout(500);
   for(let y=0,H=await p.evaluate(()=>document.documentElement.scrollHeight);y<H*at;y+=600){await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(80)}
   await p.waitForLoadState("networkidle");await p.waitForTimeout(700);await p.evaluate(at=>scrollTo(0,Math.round(document.documentElement.scrollHeight*at)),at);await p.waitForTimeout(500);
   const mark=await p.evaluate(()=>{const e=document.elementFromPoint(innerWidth/2,56);let n=e;while(n&&getComputedStyle(n).display.startsWith("inline"))n=n.parentElement;n.dataset.keep="";return {top:Math.round(n.getBoundingClientRect().top),text:n.textContent.trim().slice(0,20)}});
   await p.setViewportSize({width:to[0],height:to[1]});await p.waitForTimeout(1200);
   const now=await p.evaluate(()=>{const n=document.querySelector("[data-keep]");const r=n.getBoundingClientRect();return {top:Math.round(r.top),over:document.documentElement.scrollWidth>document.documentElement.clientWidth+1}});
   // Measured from where the element was: the one under the probe may begin above the screen (a tall list of counties).
   assert.ok(now.top>mark.top-2&&now.top<mark.top+from[1]/2&&!now.over,path+" "+from.join("x")+" → "+to.join("x")+": the reader keeps their place "+JSON.stringify({mark,now}));
   await ctx.close()}
  // Reload from the middle of a page (also back/forward, and a phone reopening a discarded tab): the reader pages draw
  // their content after the data arrive, so the browser restored the position on a page still too short, up to 1,000 px
  // above (scripts/restore.js); the 2024 page also moved by up to 0.52. The data are held back on the reload.
  // The home page holds itself (main.pre-jump) until the map, the referendum and, for a place below it, the directory
  // are drawn: from the referendum section it had moved 0.36 at 390px.
  for(const [w,path,at] of [[390,"results.html?county=63&office=council&district=1",.5],[768,"history-2024.html",.5],[390,"districts.html",.5],[1280,"results.html",.5],[390,"index.html",.8],[1280,"index.html",.2]]){
   // Without touch emulation: Chromium's switches (pointer:coarse) off while the old page unloads, so the 44px touch
   // targets measured 36px at pagehide; a phone keeps them at 44px.
   const ctx=await browser.newContext({viewport:{width:w,height:w<500?844:w<1000?1024:800},isMobile:w<800});const p=await ctx.newPage();p.on("pageerror",e=>errors.push(path+": "+String(e)));
   let slow=false;await p.route("**/*",async r=>{const u=r.request().url();if(!u.startsWith(BASE))return r.abort();if(slow&&/\/data\//.test(u))await new Promise(f=>setTimeout(f,700));return r.continue()});
   await p.addInitScript(()=>{window.__ls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())__ls+=e.value}).observe({type:"layout-shift",buffered:true})});
   await p.goto(BASE+path,{waitUntil:"networkidle"});await p.waitForTimeout(600);
   for(let y=0,H=await p.evaluate(()=>document.documentElement.scrollHeight);y<H*at;y+=600){await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(100)}
   await p.waitForLoadState("networkidle");await p.waitForTimeout(800);await p.evaluate(at=>scrollTo(0,Math.round(document.documentElement.scrollHeight*at)),at);await p.waitForTimeout(300);
   const mark=await p.evaluate(()=>{const e=[...document.querySelectorAll("main :is(h2,h3,tr,p,li,figure)")].find(e=>{const r=e.getBoundingClientRect();return r.height&&r.top>=0&&r.top<innerHeight/2});e.dataset.mark="";const path=[];let n=e;while(n!==document.body){let i=0,s=n;while((s=s.previousElementSibling))i++;path.unshift(i);n=n.parentElement}return {path,top:Math.round(e.getBoundingClientRect().top),text:e.textContent.trim().slice(0,30)}});
   slow=true;await p.reload({waitUntil:"load"});await p.waitForLoadState("networkidle");await p.waitForTimeout(1200);
   const back=await p.evaluate(m=>{let n=document.body;for(const i of m.path)n=n&&n.children[i];return n?{top:Math.round(n.getBoundingClientRect().top),text:n.textContent.trim().slice(0,30),ls:__ls}:null},mark);
   assert.ok(back&&back.text===mark.text&&Math.abs(back.top-mark.top)<=2,path+" at "+w+": a reload returns to the same place "+JSON.stringify({mark,back}));
   assert.ok(back.ls<0.01,path+" at "+w+": no layout shift on the reload ("+back.ls.toFixed(4)+")");
   await ctx.close()}
  // Text is segmented (scripts/phrase.js) before the first paint: on the reader pages the script is render-blocking, so
  // its line breaks do not change after the page is drawn (at 430px the 2024 page's opening paragraph gained a line and
  // moved everything below it by 0.016). The script is held back for half a second to make a late start show.
  for(const path of ["history-2024.html","results.html","districts.html","gazettes.html","404.html"]){
   const ctx=await browser.newContext({viewport:{width:430,height:932},isMobile:true,hasTouch:true});const p=await ctx.newPage();p.on("pageerror",e=>errors.push(path+": "+String(e)));
   await p.route("**/*",async r=>{const u=r.request().url();if(!u.startsWith(BASE))return r.abort();if(/phrase\.js/.test(u))await new Promise(f=>setTimeout(f,500));return r.continue()});
   // The first frame has many more word breaks (span.pw, wbr) than the served HTML, which has only a few hand-written ones.
   const served=((await (await fetch(BASE+path)).text()).match(/class="pw"|<wbr>/g)||[]).length;
   await p.addInitScript(()=>{window.__f=null;requestAnimationFrame(()=>{window.__f={phrase:document.documentElement.classList.contains("phrase"),breaks:document.body.querySelectorAll(".pw,wbr").length}})});
   await p.goto(BASE+path,{waitUntil:"load"});await p.waitForFunction(()=>window.__f!==null);
   const f=await p.evaluate(()=>__f);assert.ok(f.phrase&&f.breaks>served+10,path+": the first frame already has the segmented text ("+JSON.stringify(f)+", served "+served+")");
   await ctx.close()}
  // Without JavaScript: the mode switch (which needs it) is hidden, no 「讀取…」 placeholder or empty filter is left on
  // screen, the page says what needs JavaScript and links the official source, and no tall blank area is reserved.
  {const ctx=await browser.newContext({viewport:{width:390,height:844},javaScriptEnabled:false});
   for(const [path,max] of [["results.html",1400],["districts.html",1000],["gazettes.html",1000],["history-2024.html",2600],["404.html",1200]]){
    const p=await ctx.newPage();await p.route("**/*",local);await p.goto(BASE+path,{waitUntil:"load"});
    const r=await p.evaluate(()=>({toggle:[...document.querySelectorAll("[data-theme-toggle],[data-theme-choice]")].some(e=>e.getClientRects().length),
      text:document.body.innerText,empty:[...document.querySelectorAll("select")].filter(e=>e.getClientRects().length).length,h:document.documentElement.scrollHeight,sx:document.documentElement.scrollWidth-innerWidth}));
    assert.ok(!r.toggle,path+": no mode switch without JavaScript");assert.ok(!/讀取|載入中/.test(r.text),path+": no loading placeholder without JavaScript");
    assert.equal(r.empty,0,path+": no empty filters without JavaScript");assert.ok(r.h<=max,path+": no tall blank area without JavaScript ("+r.h+")");assert.equal(r.sx,0);
    if(path!=="404.html")assert.ok(r.text.includes("JavaScript"),path+" says what needs JavaScript");
    await p.close()}
   // The space the gazette reader holds until its index loads (the phone hint, the desktop viewer) is not left behind.
   for(const w of [390,1280]){const p=await ctx.newPage();await p.setViewportSize({width:w,height:844});await p.route("**/*",local);await p.goto(BASE+"gazettes.html",{waitUntil:"load"});
    assert.ok(await p.locator("#pdf-hint").isHidden()&&await p.locator("#viewer").isHidden(),"gazettes at "+w+": no PDF hint or empty viewer without JavaScript");await p.close()}
   await ctx.close()}
  // On tablets the 2024 page's eight jump links sit in two rows of four, so none is left alone on a row of its own.
  {const ctx=await browser.newContext({viewport:{width:768,height:900}});const p=await open(ctx,"history-2024.html");
   const rows=await p.evaluate(()=>{const m=new Map();for(const a of document.querySelectorAll(".toc a")){const t=Math.round(a.getBoundingClientRect().top);m.set(t,(m.get(t)||0)+1)}return [...m.values()]});
   assert.deepEqual(rows,[4,4],"2024 jump links at 768px: two rows of four");await ctx.close()}
  // In the results page's party table the 候選人占比 figure (its bar drawn below it) lines up with the other figures
  // in its row, at phone and desktop widths.
  for(const w of [390,1280]){const ctx=await browser.newContext({viewport:{width:w,height:900}});const p=await open(ctx,"results.html?county=01&office=council&district=1");await p.locator(".party-table td.share").first().waitFor();
   const off=await p.evaluate(()=>{const mid=e=>{const g=document.createRange();g.selectNodeContents(e);const q=g.getBoundingClientRect();return (q.top+q.bottom)/2};return [...document.querySelectorAll(".party-table tbody tr")].filter(tr=>tr.querySelector("td.share")).map(tr=>Math.abs(mid(tr.querySelector("td.share"))-mid(tr.cells[1])))});
   assert.ok(off.length>0&&off.every(x=>x<=0.5),"party table at "+w+"px: share figures level with the counts "+JSON.stringify(off.filter(x=>x>0.5)));
   // The council map's <svg> is not a tab stop of its own (Chromium makes one of an SVG element with focus listeners):
   // Tab from the control before the map lands on 第1選舉區, which gets the drawn focus ring.
   await p.evaluate(()=>{const all=[...document.querySelectorAll("a[href],button,select,summary,[tabindex='0']")].filter(e=>e.getBoundingClientRect().width),first=document.querySelector("#council-map a.cm-d");all[all.indexOf(first)-1].focus()});
   await p.keyboard.press("Tab");
   assert.deepEqual(await p.evaluate(()=>[document.activeElement.matches("#council-map a.cm-d"),document.activeElement.querySelector("title")?.textContent.split("｜")[0],!!document.querySelector("#council-map .cm-focus-line").getAttribute("d")]),[true,"第1選舉區",true],"council map at "+w+"px: Tab goes straight to the first district");
   await ctx.close()}
  // Lists of links inside a fold (home 編輯原則, gazette reader 資料與閱讀限制) are full-size tap targets.
  {const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
   for(const path of ["","gazettes.html?county=01&office=council"]){const p=await open(ctx,path);await p.evaluate(()=>document.querySelectorAll("details").forEach(d=>d.open=true));
    const hs=await p.locator("details .seps a").evaluateAll(a=>a.map(e=>e.getBoundingClientRect().height));assert.ok(hs.length>=2&&hs.every(h=>h>=44),(path||"home")+": fold link lists are 44px "+JSON.stringify(hs));await p.close()}
   await ctx.close()}
  // A district card's area never splits a place name over two lines (each place is one unbreakable span).
  for(const w of [600,768,834,1180]){const ctx=await browser.newContext({viewport:{width:w,height:900}});
   for(const code of ["05","16"]){const p=await open(ctx,"districts.html?county="+code);await p.locator(".district-card").first().waitFor();
    const split=await p.evaluate(()=>{const out=[];for(const para of document.querySelectorAll(".district-card>p:first-of-type")){const nodes=[];const tw=document.createTreeWalker(para,NodeFilter.SHOW_TEXT);let t,off=0;while(t=tw.nextNode()){nodes.push([t,off]);off+=t.nodeValue.length}
     const at=i=>{for(let k=nodes.length-1;k>=0;k--)if(nodes[k][1]<=i){const g=document.createRange();g.setStart(nodes[k][0],i-nodes[k][1]);g.setEnd(nodes[k][0],i-nodes[k][1]+1);return Math.round(g.getBoundingClientRect().top)}};
     let pos=0;for(const place of para.textContent.split("、")){if(place.length>1&&at(pos)!==at(pos+place.length-1))out.push(place);pos+=place.length+1}}return out});
    assert.deepEqual(split,[],"districts "+code+" at "+w+"px: place names kept whole");
    // Two columns from 760px: the two cards of a row line up part by part (heading, areas, winners, links), so a two-line
    // list in one card no longer staggers the links of the other; a card keeps its own 4px spacing between parts.
    if(w>=760){const rows=await p.evaluate(()=>{const m=new Map();for(const c of document.querySelectorAll(".district-card")){const k=Math.round(c.getBoundingClientRect().top);m.set(k,(m.get(k)||[]).concat([[...c.children].map(x=>Math.round(x.getBoundingClientRect().top))]))}return [...m.values()].filter(r=>r.length===2)});
     assert.ok(rows.length>=3&&rows.every(([a,b])=>a.length===4&&a.join()===b.join()),"districts "+code+" at "+w+"px: parts aligned across a row "+JSON.stringify(rows.slice(0,2)));
     const gaps=await p.locator(".district-card").first().evaluate(c=>{const k=[...c.children].map(x=>x.getBoundingClientRect());return [1,2,3].map(i=>Math.round(k[i].top-k[i-1].bottom))});
     assert.ok(gaps.every(g=>g>=4),"districts "+code+" at "+w+"px: 4px or more between parts "+JSON.stringify(gaps))}
    await p.close()}
   await ctx.close()}
  // The 2024 seat chart scales with its column; on phones its 「過半 57 席」 label is still drawn at 12px or more and
  // stays clear of the line of text above the chart.
  for(const w of [320,390]){const ctx=await browser.newContext({viewport:{width:w,height:900}});const p=await open(ctx,"history-2024.html");const sv=p.locator("svg.hemi").first();await sv.waitFor();
   const [px,gap]=await sv.evaluate(s=>{const t=s.querySelector(".hemi-half-t"),b=s.getBoundingClientRect(),sub=s.closest(".comp-vis").previousElementSibling;if(!sub||!sub.classList.contains("seat-sub"))return [0,0];return [parseFloat(getComputedStyle(t).fontSize)*b.width/s.viewBox.baseVal.width,t.getBoundingClientRect().top-sub.getBoundingClientRect().bottom]});
   assert.ok(px>=12,"2024 seat chart at "+w+"px: 過半 label is "+px.toFixed(1)+"px");assert.ok(gap>=4,"2024 seat chart at "+w+"px: label clear of the text above ("+gap.toFixed(1)+")");await ctx.close()}
  // From 480px the 縣市長 list names each winner's party in text as well as by the colour dot, and every row still fits
  // on one line; below that only the dot and the legend show it (browser_smoke checks the phone side).
  for(const w of [480,600,767]){const ctx=await browser.newContext({viewport:{width:w,height:900}});const p=await open(ctx,"");await p.locator("#results-map .rm-list").waitFor();
   const r=await p.evaluate(()=>[...document.querySelectorAll(".rm-list .rm-who")].map(e=>{const pt=e.querySelector(".rm-party");return [!!pt&&getComputedStyle(pt).display!=="none",e.getBoundingClientRect().height<parseFloat(getComputedStyle(e).fontSize)*2]}));
   assert.equal(r.length,22);assert.ok(r.every(([shown,one])=>shown&&one),"縣市長 list at "+w+"px: party named in text, one line per row "+JSON.stringify(r.filter(([s,o])=>!s||!o).length));await ctx.close()}
  // Map shapes (links inside the SVG maps) show their own states, so the browser's tap flash is turned off on them.
  {const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
   for(const [path,sel] of [["","#results-map svg a"],["results.html?county=01&office=council&district=1","#council-map svg a"],["history-2024.html","#president svg a"]]){const p=await open(ctx,path);await p.locator(sel).first().waitFor();
    assert.equal(await p.locator(sel).first().evaluate(a=>getComputedStyle(a).webkitTapHighlightColor),"rgba(0, 0, 0, 0)",(path||"home")+": no tap flash on map shapes");await p.close()}
   // Standalone controls (folds, menus, the display buttons, source links, jump links, links that are a whole .seps item, and on touch screens the council
   // map's 原住民選區 buttons) are at least 44 px tall; the
   // folds keep their closed height by trading padding for it. The county panel is drawn once #directory nears view.
   for(const [path,sels] of [["",["footer [data-theme-choice] button",".stats-details>summary","#sources details>summary"]],["?county=01",["#cs-scope",".county-doc-links a","#elector-source","#directory .data-note a.tap"]],["results.html",["main>details>summary","main>details>a","#result-rows th a","[data-theme-choice] button"]],["results.html?county=01&office=council&district=1",[".cm-chip"]],["history-2024.html",[".toc a",".pm-views button","#pl-alloc>summary",".ref-links a"]],["districts.html?county=01",[".district-source a.tap"]]]){const p=await open(ctx,path);if(path.startsWith("?"))await p.evaluate(()=>document.getElementById("directory").scrollIntoView());if(path==="results.html")await p.evaluate(()=>{document.querySelector("main>details").open=true});
    for(const sel of sels){const l=p.locator(sel).first();await l.waitFor();const h=await l.evaluate(e=>e.getBoundingClientRect().height);assert.ok(h>=44,(path||"home")+" "+sel+": target "+h+"px tall")}
    if(!path)assert.equal(await p.locator(".stats-details").first().evaluate(e=>Math.round(e.getBoundingClientRect().height)),50,"home: closed statistics fold keeps its height");
    // Word spans (span.pw from phrase.js) must look exactly like the text around them: a descendant rule such as
    // 「.footer span」 or 「.district-heading span」 would restyle them (here it greyed the pressed display button).
    if(path.startsWith("districts"))await p.locator(".district-heading h2 .pw").first().waitFor();
    const odd=await p.evaluate(()=>[...document.querySelectorAll("span.pw")].filter(e=>{const a=getComputedStyle(e),b=getComputedStyle(e.parentElement);return a.color!==b.color||a.fontSize!==b.fontSize||a.fontWeight!==b.fontWeight||a.marginTop!=="0px"}).map(e=>e.parentElement.tagName+":"+e.textContent));
    assert.deepEqual(odd,[],(path||"home")+": word spans styled unlike their parent");
    await p.close()}
   await ctx.close()}
  // Gazette reader loading: until the index arrives the page holds the space the default 縣市長 gazette takes (phones:
  // the second row of links and the PDF hint; desktops with a PDF viewer: the viewer), so nothing below jumps; links to
  // other offices hold nothing. Everything from the district line down (whose height depends on the document: five
  // districts for 屏東縣 議員 8, two status lines for a fallback PDF) and the footer stay invisible meanwhile, so they may
  // move but nothing visible does (V0.1.158). The index is held back 600 ms to make the load observable; every shift
  // entry is summed, since phone emulation marks early shifts as following input.
  for(const [w,pdf,path,held] of [[390,false,"gazettes.html",true],[390,false,"gazettes.html?county=17&office=council",true],[360,false,"gazettes.html?county=13&office=council&doc=13-council-8",true],[390,false,"gazettes.html?county=21&office=chief",true],[390,false,"gazettes.html?county=17&office=chief",true],[1280,true,"gazettes.html",true],[1280,true,"gazettes.html?county=17&office=council",true],[1280,true,"gazettes.html?county=01&office=village",false],[768,false,"gazettes.html?county=21",true],[1024,false,"gazettes.html",true],[1280,false,"gazettes.html?county=13&office=council&doc=13-council-8",true]]){
   const ctx=await browser.newContext({viewport:{width:w,height:844},isMobile:w<700,hasTouch:w<700});const p=await ctx.newPage();p.on("pageerror",e=>errors.push(path+": "+String(e)));
   await p.addInitScript(v=>Object.defineProperty(Navigator.prototype,"pdfViewerEnabled",{get:()=>v}),pdf);
   await p.addInitScript(()=>{window.__ls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())__ls+=e.value}).observe({type:"layout-shift",buffered:true})});
   let release;const gate=new Promise(f=>release=f);
   await p.route("**/*",async r=>{const u=r.request().url();if(!u.startsWith(BASE))return r.abort();if(u.includes("data/gazettes.json"))await gate;return r.continue()});
   await p.goto(BASE+path,{waitUntil:"domcontentloaded"});await p.waitForTimeout(300);
   assert.equal(await p.locator("main[data-pending]").count(),held?1:0,path+" at "+w+": space held only for a 縣市長 or 議員 gazette");
   if(held)assert.ok(await p.evaluate(()=>getComputedStyle(document.querySelector("p.h24")).visibility==="hidden"&&getComputedStyle(document.getElementById("district-scope")).visibility==="hidden"&&document.querySelector("#county option")?.textContent==="讀取中…"),path+" at "+w+": what depends on the document stays invisible, and the 縣市 menu says it is loading");
   setTimeout(release,300);await p.waitForLoadState("networkidle");await p.locator("#county:not([disabled])").waitFor();await p.waitForTimeout(300);
   assert.equal(await p.locator("main[data-pending]").count(),0,path+" at "+w+": space released once the index is in");
   const ls=await p.evaluate(()=>__ls);assert.ok(ls<0.01,path+" at "+w+": no layout shift while the reader loads ("+ls+")");
   if(pdf&&held)assert.ok(await p.locator("#viewer").isVisible()&&await p.locator("#pdf").evaluate(f=>getComputedStyle(f).visibility==="visible"&&f.hasAttribute("src")),path+": the viewer opens in the held space");
   if(!pdf&&held)assert.ok(await p.locator("#viewer").isHidden()&&await p.locator("#original.primary").isVisible()&&await p.locator("#pdf-hint").isVisible(),path+" at "+w+": without a PDF viewer the link and hint take the held space");
   await ctx.close()}
  // The narrowest phones (280px, a folded phone's cover screen), as they are and with WCAG 1.4.12 text spacing: nothing
  // runs past its box or the screen, no label or name is split with one character left on its last line, and the
  // compare bar's count is not covered by its buttons (V0.1.176).
  {const SPACING="*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}";
   const helpers=()=>{window.__lines=e=>{const rg=document.createRange();rg.selectNodeContents(e);const tops=[...rg.getClientRects()].filter(q=>q.width>0).map(q=>q.top).sort((a,b)=>a-b);let n=0,last=-1e9;for(const t of tops)if(t-last>3){n++;last=t}return n};
    window.__lastLine=e=>{const rg=document.createRange(),cs=[];const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let t;while((t=w.nextNode()))for(let i=0;i<t.data.length;i++){if(!t.data[i].trim())continue;rg.setStart(t,i);rg.setEnd(t,i+1);const q=rg.getBoundingClientRect();if(q.width)cs.push(q.top)}const m=Math.max(...cs);return cs.filter(y=>y>=m-3).length};
    window.__within=(a,b)=>{const p=a.getBoundingClientRect(),q=b.getBoundingClientRect();return p.left>=q.left-1&&p.right<=q.right+1}};
   for(const spaced of [false,true]){const tag="280px"+(spaced?" with text spacing":"");
    const ctx=await browser.newContext({viewport:{width:280,height:653},isMobile:true,hasTouch:true});
    const home=await open(ctx,"index.html?county=63");if(spaced)await home.addStyleTag({content:SPACING});await home.evaluate(helpers);
    await home.evaluate(()=>document.getElementById("directory").scrollIntoView());await home.locator(".person-toggle").first().waitFor();await home.waitForLoadState("networkidle");
    await home.locator(".person-toggle").nth(0).click();await home.locator(".person-toggle").nth(1).click();await home.locator(".compare-bar").waitFor();
    const h=await home.evaluate(()=>{const n=document.querySelector(".cb-n").getBoundingClientRect(),a=document.querySelector(".cb-acts").getBoundingClientRect();
     const W=document.documentElement.clientWidth,wide=[...document.querySelectorAll("body *")].filter(e=>e.getBoundingClientRect().right>W+1).slice(-3).map(e=>e.tagName+"."+e.className);
     return {over:document.documentElement.scrollWidth-W?wide:0,nav:[...document.querySelectorAll(".shell>nav a")].filter(e=>__lines(e)!==1).map(e=>e.textContent),
      bar:n.right<=a.left+1||n.bottom<=a.top+1,metrics:[...document.querySelectorAll(".metrics>div")].filter(d=>!__within(d.querySelector("strong"),d)).map(d=>d.textContent),
      share:[...document.querySelectorAll(".rm-list>li")].filter(l=>!__within(l.querySelector(".rm-st"),l)).length,
      party:[...document.querySelectorAll(".person-party")].filter(e=>e.getBoundingClientRect().height&&__lines(e)>1&&__lastLine(e)<2).map(e=>e.textContent)}});
    assert.deepEqual(h,{over:0,nav:[],bar:true,metrics:[],share:0,party:[]},"home at "+tag+": "+JSON.stringify(h));
    const hp=await open(ctx,"history-2024.html");if(spaced)await hp.addStyleTag({content:SPACING});await hp.evaluate(helpers);await hp.locator(".pcard-cn").first().waitFor();
    const y=await hp.evaluate(()=>({over:document.documentElement.scrollWidth-document.documentElement.clientWidth?[...document.querySelectorAll("body *")].filter(e=>e.getBoundingClientRect().right>document.documentElement.clientWidth+1).slice(-3).map(e=>e.tagName+"."+e.className):0,names:[...document.querySelectorAll(".tk-name,.pcard-cn")].filter(e=>__lines(e)!==1).map(e=>e.textContent)}));
    assert.deepEqual(y,{over:0,names:[]},"2024 page at "+tag+": "+JSON.stringify(y));
    await ctx.close()}}
  // Readers' own text sizes (V0.1.177). With the browser's minimum font size at 20px (a real Chromium preference, set in
  // a temporary profile), header titles and links, party names, the section links and source links break only between
  // words, and wrapped links have line heights that follow the font size; a phone at 200% zoom (195px) fits every page.
  {const os=require("node:os"),path=require("node:path");
   const split=()=>{window.__split=root=>{const out=[],rg=document.createRange(),SP=/\s/,CLOSE=/[）」』】〉》、，。：；！？)\]]/,OPEN=/[（「『【〈《(\[]/;
     const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let t;
     while((t=w.nextNode())){if(t.parentElement.closest(".sr-only,.sr,.visually-hidden"))continue;const lh=parseFloat(getComputedStyle(t.parentElement).fontSize)*0.6;let prev=null;
      for(let i=0;i<t.data.length;i++){const ch=t.data[i];if(SP.test(ch)){prev=null;continue}rg.setStart(t,i);rg.setEnd(t,i+1);const q=rg.getBoundingClientRect();if(!q.width)continue;
       if(prev&&q.top-prev.top>lh&&!CLOSE.test(prev.ch)&&!OPEN.test(ch))out.push(t.data.slice(Math.max(0,i-4),i)+"|"+t.data.slice(i,i+4));prev={ch,top:q.top}}}
     for(const s of root.querySelectorAll(".pw,.nw")){const tops=[...s.getClientRects()].filter(q=>q.width>1).map(q=>q.top);if(tops.length>1&&Math.max(...tops)-Math.min(...tops)>parseFloat(getComputedStyle(s).fontSize)*0.6)out.push(s.textContent)}
     return out}};
   const dir=fs.mkdtempSync(path.join(os.tmpdir(),"civiclens-minfont-"));
   try{fs.mkdirSync(path.join(dir,"Default"));fs.writeFileSync(path.join(dir,"Default","Preferences"),JSON.stringify({webkit:{webprefs:{minimum_font_size:20,minimum_logical_font_size:20}}}));
    const ctx=await chromium.launchPersistentContext(dir,{executablePath:process.env.CHROME_BIN||"/usr/bin/google-chrome",headless:true,args:["--no-sandbox"],viewport:{width:390,height:844},isMobile:true});
    try{const probe=await open(ctx,"404.html");const applied=await probe.evaluate(()=>parseFloat(getComputedStyle(document.querySelector(".nf-links li>span")).fontSize)>=20);await probe.close();
     if(!applied)console.log("minimum font size: preference not applied by this browser, checks skipped");
     else{for(const path of ["results.html","districts.html","gazettes.html","history-2024.html","404.html"]){const p=await open(ctx,path);await p.evaluate(split);
       const r=await p.evaluate(()=>[...document.querySelectorAll("header strong,header a")].flatMap(e=>__split(e)));
       assert.deepEqual(r,[],path+" at a 20px minimum font size: header words stay whole");await p.close()}
      const home=await open(ctx,"index.html?county=63");await home.evaluate(split);
      const h=await home.evaluate(()=>{const rel=s=>[...document.querySelectorAll(s)].filter(e=>parseFloat(getComputedStyle(e).lineHeight)<parseFloat(getComputedStyle(e).fontSize)*1.15).map(e=>e.textContent.slice(0,12));
       return {split:[...document.querySelectorAll(".shell>nav a,.seat-p,.cs-p,.ref-sources a,.reader-link")].flatMap(e=>__split(e)),
        stack:rel(".ref-links a,.profile-fields a,.explorer-links a,.t11-law .small a,.compare-card a")}});
      assert.deepEqual(h,{split:[],stack:[]},"home at a 20px minimum font size: "+JSON.stringify(h))}}
    finally{await ctx.close()}}
   finally{fs.rmSync(dir,{recursive:true,force:true})}
   const ctx=await browser.newContext({viewport:{width:195,height:422},isMobile:true,hasTouch:true});
   for(const path of ["index.html?county=63","results.html","results.html?county=63&office=council&district=1","districts.html","gazettes.html","gazettes.html?county=63&office=council","history-2024.html","404.html"]){
    const p=await open(ctx,path);if(path.startsWith("index")){await p.evaluate(()=>document.getElementById("directory").scrollIntoView());await p.locator(".person-toggle").first().waitFor();await p.waitForLoadState("networkidle")}
    const over=await p.evaluate(()=>{const W=document.documentElement.clientWidth;return document.documentElement.scrollWidth-W>1?[...document.querySelectorAll("body *")].filter(e=>e.getBoundingClientRect().right>W+1).slice(-3).map(e=>e.tagName+"."+e.className):0});
    assert.equal(over,0,path+" at 195px (a phone at 200% zoom) fits the screen: "+JSON.stringify(over));await p.close()}
   await ctx.close()}
  // The browser's default font size (V0.1.178). Text sizes are in rem, so Chrome's and Firefox's Large (20px) and Very
  // large (24px) settings enlarge the pages' text (SVG map labels keep their px sizes). At 24px every page fits 1280px and
  // 390px, and the 2024 map beside the table stays sticky only where the window is tall enough to show it whole (the
  // media query is in em, which follows this setting: 1140px high at 24px). At 195px (a phone at 200% zoom) the results
  // heading keeps 「臺北市｜議員」 on one line, so the bar never ends a line (the zero-width break that .pw+.pw inserts
  // leaves an empty box at the end of the first line, so boxes under 1px are ignored).
  {const os=require("node:os"),path=require("node:path"),dir=fs.mkdtempSync(path.join(os.tmpdir(),"civiclens-deffont-"));
   const over=()=>{const W=document.documentElement.clientWidth;return document.documentElement.scrollWidth-W>1?[...document.querySelectorAll("body *")].filter(e=>e.getBoundingClientRect().right>W+1).slice(-3).map(e=>e.tagName+"."+e.className):0};
   try{fs.mkdirSync(path.join(dir,"Default"));fs.writeFileSync(path.join(dir,"Default","Preferences"),JSON.stringify({webkit:{webprefs:{default_font_size:24}}}));
    const ctx=await chromium.launchPersistentContext(dir,{executablePath:process.env.CHROME_BIN||"/usr/bin/google-chrome",headless:true,args:["--no-sandbox"],viewport:{width:1280,height:800}});
    try{const probe=await open(ctx,"404.html");const size=await probe.evaluate(()=>parseFloat(getComputedStyle(document.body).fontSize));await probe.close();
     if(size!==24)console.log("default font size: preference not applied by this browser ("+size+"px), checks skipped");
     else{for(const path of ["index.html?county=63","results.html","results.html?county=63&office=council&district=1","districts.html","gazettes.html","history-2024.html","404.html"]){
       const p=await open(ctx,path);if(path.startsWith("index")){await p.evaluate(()=>document.getElementById("directory").scrollIntoView());await p.locator(".person-toggle").first().waitFor();await p.waitForLoadState("networkidle")}
       for(const w of [1280,390]){await p.setViewportSize({width:w,height:800});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        const r=await p.evaluate(over);assert.equal(r,0,path+" at "+w+"px with a 24px default font size fits the screen: "+JSON.stringify(r))}
       if(path==="history-2024.html"){await p.locator(".pc-map svg").first().waitFor();
        const pos=[];for(const h of [800,1200]){await p.setViewportSize({width:1280,height:h});pos.push(await p.locator(".pc-map").first().evaluate(e=>getComputedStyle(e).position))}
        assert.deepEqual(pos,["static","sticky"],"2024 map is sticky only in a window tall enough for it at a 24px default font size")}
       await p.close()}}}
    finally{await ctx.close()}}
   finally{fs.rmSync(dir,{recursive:true,force:true})}
   const ctx=await browser.newContext({viewport:{width:195,height:422},isMobile:true,hasTouch:true});
   const p=await open(ctx,"results.html?county=63&office=council&district=1");await p.locator("#result-heading .pw").nth(1).waitFor();
   const h=await p.evaluate(()=>{const [a,b]=document.querySelectorAll("#result-heading .pw");const tops=e=>[...e.getClientRects()].filter(q=>q.width>1).map(q=>Math.round(q.top)),ta=tops(a),tb=tops(b);
    return {lead:a.textContent,leadLines:new Set(ta).size,district:b.textContent,districtLines:new Set(tb).size,below:Math.min(...tb)>Math.max(...ta)}});
   assert.deepEqual(h,{lead:"臺北市｜議員",leadLines:1,district:"第1選舉區",districtLines:1,below:true},"results heading at 195px: "+JSON.stringify(h));
   await ctx.close()}
  assert.deepEqual(errors,[],"no page or console errors");
  console.log("reader theme smoke ok");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
