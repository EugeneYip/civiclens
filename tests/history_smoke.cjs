// Smoke test for history-2024.html (113年總統副總統及立法委員選舉紀錄). External requests are blocked intentionally.
// Needs the local server: python3 -m http.server 8765 --bind 127.0.0.1
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const BASE = "http://127.0.0.1:8765/", PAGE = BASE + "history-2024.html";
const SIMPLIFIED = /[选举数据区门时这们国会与为号页关开东网络结统计报导样础专]/;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||"/usr/bin/google-chrome",headless:true,args:["--no-sandbox"]});
 async function open(width,height,mobile,url=PAGE,tamper=null){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
  const page=await ctx.newPage(),errors=[],external=[];
  page.on("pageerror",e=>{errors.push(String(e));console.error("pageerror",String(e))});
  page.on("console",m=>{if(m.type()==="error"){errors.push(m.text());console.log("browser console",m.text())}});
  await page.route("**/*",async route=>{const u=route.request().url();if(!u.startsWith(BASE)){external.push(u);return route.abort()}
   if(tamper&&u.includes("data/history-2024.json")){const r=await route.fetch(),d=await r.json();tamper(d);return route.fulfill({response:r,json:d})}
   return route.continue()});
  await page.goto(url,{waitUntil:"networkidle"});
  return {ctx,page,errors,external};
 }
 const noOverflow=async(page,label)=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"no horizontal page scroll: "+label);
 // Tables either fit or scroll inside a focusable region with an accessible name.
 const regionsOk=async(page,label)=>assert.equal(await page.evaluate(()=>[...document.querySelectorAll(".result-table-wrap")].filter(w=>w.scrollWidth>w.clientWidth+1&&!(w.tabIndex===0&&w.getAttribute("role")==="region"&&w.getAttribute("aria-label"))).length),0,"overflowing tables are focusable named regions: "+label);
 try{
  // ---- 390px phone: every section ----
  {const {ctx,page,errors,external}=await open(390,844,true);
   await page.locator("#pres-tickets .ticket").nth(2).waitFor();
   assert.equal(await page.locator("#status").isHidden(),true,"loading status hidden after render");
   // President
   assert.equal(await page.locator("#pres-tickets .ticket").count(),3);
   const t2=await page.locator("#pres-tickets .ticket").nth(1).innerText();
   for(const s of ["2號","賴清德","蕭美琴","民主進步黨","5,586,019","40.05%","當選"])assert.ok(t2.includes(s),"ticket 2 shows "+s);assert.ok(!t2.includes("現任"),"no incumbent tag on presidential tickets");
   assert.equal(await page.locator("#pres-tickets .tag-el").count(),1,"exactly one ticket is marked elected");
   assert.ok((await page.locator("#pres-tickets .ticket").nth(0).innerText()).includes("26.46%"));
   assert.ok((await page.locator("#pres-tickets .ticket").nth(2).innerText()).includes("4,671,021"));
   const st=await page.locator("#pres-stats").innerText();
   for(const s of ["13,947,506","100,805","14,048,311","19,548,531","71.86%"])assert.ok(st.includes(s),"national figure "+s);
   // County map and its table
   assert.equal(await page.locator("#pc-map svg").getAttribute("aria-hidden"),"true","map is hidden from assistive technology; the table is the text version");
   assert.equal(await page.locator("#pc-map svg a").count(),22,"22 counties on the map");
   assert.equal(await page.locator('#pc-map svg a[tabindex="-1"]').count(),22,"map links are out of the tab order");
   assert.equal(await page.locator("#pc-map .pm-legend li").count(),3,"legend lists the three tickets");
   assert.equal(await page.locator("#pc-rows tr").count(),22,"22 county rows");
   const fill=code=>page.locator(`#pc-map a[data-code="${code}"] .pm-county`).evaluate(p=>getComputedStyle(p).fill);
   assert.equal(await fill("01"),"rgb(46, 154, 90)","Taipei: most votes for the DPP ticket");
   assert.equal(await fill("21"),"rgb(47, 94, 168)","Kinmen: most votes for the KMT ticket");
   const tp=await page.locator("#pc-01").innerText();assert.ok(tp.includes("38.13%")&&tp.includes("587,899")&&tp.includes("74.28%"),"Taipei row");
   assert.equal(await page.locator("#pc-01 td.top").count(),1);assert.ok((await page.locator("#pc-01 td.top").innerText()).includes("38.13%"));
   assert.equal(await page.locator("#pc-rows td.top").count(),22,"one bold cell per county (no ties)");
   // Seat composition
   const comp=await page.locator("#comp-rows tr").evaluateAll(rs=>rs.map(r=>[...r.children].map(c=>c.textContent.trim())));
   assert.deepEqual(comp,[["中國國民黨","36","3","13","52"],["民主進步黨","36","2","13","51"],["台灣民眾黨","0","0","8","8"],["無黨籍及未經政黨推薦","1","1","0","2"]]);
   assert.deepEqual(await page.locator("#comp-foot tr").evaluate(r=>[...r.children].map(c=>c.textContent.trim())),["合計","73","6","34","113"]);
   assert.deepEqual(await page.locator("#comp-seats .seat-n").allInnerTexts(),["52 席","51 席","8 席","2 席"]);
   // Regional districts: default county, then all 73
   assert.equal(await page.locator("#reg-county option").count(),23,"all counties plus every county");
   assert.equal(await page.locator("#reg-county").inputValue(),"01");
   assert.equal(await page.locator("#reg-list .dist").count(),8,"Taipei has 8 districts");
   assert.ok((await page.locator("#d-01-1 .dw").innerText()).includes("吳思瑤"));
   assert.ok((await page.locator("#d-01-1 h5").innerText()).includes("第1選舉區"));
   await page.locator("#d-01-1 summary").click();
   assert.equal(await page.locator("#d-01-1 table tbody tr").count(),8,"Taipei district 1 lists all 8 candidates");
   assert.ok(await page.locator("#d-01-1 table").isVisible());
   assert.ok((await page.locator("#d-01-1 .stats").innerText()).includes("74.31%"));
   await page.locator("#reg-county").selectOption("all");
   assert.equal(await page.locator("#reg-list .dist").count(),73,"73 regional districts");
   assert.equal(await page.locator("#reg-list .reg-group").count(),22);
   assert.equal(await page.locator("#reg-list .dw").count(),73,"one winner line per district");
   assert.equal(await page.locator("#reg-list tr.elected").count(),73,"one elected row per district");
   assert.equal(await page.locator("#reg-list .dist-one").count(),9,"nine counties form a single district");
   assert.ok((await page.locator("#reg-summary").innerText()).includes("73 個選舉區當選人推薦政黨：中國國民黨 36 席、民主進步黨 36 席、無黨籍及未經政黨推薦 1 席"));
   assert.ok(page.url().includes("county=all"),"selection kept in the address");
   // Indigenous
   assert.equal(await page.locator("#low-body tbody tr").count(),9);
   assert.deepEqual(await page.locator("#low-body tr.elected th").evaluateAll(a=>a.map(x=>x.firstChild.textContent)),["陳瑩","黃仁","鄭天財 Sra‧Kacaw"]);
   assert.equal(await page.locator("#high-body tbody tr").count(),10);
   assert.deepEqual(await page.locator("#high-body tr.elected th").evaluateAll(a=>a.map(x=>x.firstChild.textContent)),["盧縣一","高金素梅","伍麗華 Saidhai．Tahovecahe"]);
   // Party list
   assert.equal(await page.locator("#pl-rows tr").count(),16,"16 parties on the party ballot");
   assert.equal((await page.locator("#pl-rows td.seats").allInnerTexts()).reduce((a,s)=>a+Number(s),0),34);
   assert.equal(await page.locator("#pl-elected li").count(),34,"34 party-list members");
   assert.deepEqual(await page.locator("#pl-elected .pl-group h5").allInnerTexts().then(a=>a.map(s=>s.replace(/\s+/g,""))),["民主進步黨13席","中國國民黨13席","台灣民眾黨8席"],"groups in ballot-number order");
   const quota=page.locator("#pl-elected li",{hasText:"婦女保障名額"});
   assert.equal(await quota.count(),1);assert.ok((await quota.innerText()).includes("陳培瑜")&&(await quota.innerText()).includes("第15名"));
   assert.ok((await page.locator("#pl-elected li").first().innerText()).includes("林月琴"));
   // Sources
   const n=await page.evaluate(()=>fetch("data/history-2024.json").then(r=>r.json()).then(d=>d.source.files.length));
   assert.equal(await page.locator("#src-list a").count(),n,"every source file is listed");
   assert.ok((await page.locator("#src-list a").evaluateAll(a=>a.every(x=>(x.href.startsWith("https://db.cec.gov.tw/static/elections/data/")||x.href==="https://db.cec.gov.tw/static/webs/remarks.json")&&x.rel.includes("noopener")))),"source links point at the CEC database");
   assert.ok((await page.locator("#src-sum").innerText()).includes(String(n)));
   assert.ok((await page.locator("#high-body .db-remark").innerText()).includes("基隆市第177投票所"),"database remark on the highland race is shown");assert.ok((await page.locator("main").innerText()).includes("以平地原住民、山地原住民為選舉區"));assert.ok((await page.locator("main").innerText()).includes("以中華民國自由地區為選舉區"));
   // Structure and language
   const levels=await page.locator("h1,h2,h3,h4,h5,h6").evaluateAll(a=>a.map(h=>+h.tagName[1]));
   assert.equal(levels.filter(l=>l===1).length,1,"one h1");
   assert.ok(levels.every((l,i)=>i===0||l<=levels[i-1]+1),"no skipped heading levels");
   assert.equal(await page.locator("table:not(:has(caption))").count(),0,"every table has a caption");
   assert.ok(!SIMPLIFIED.test(await page.locator("body").innerText()),"no Simplified characters");
   for(const d of await page.locator("details").all())await d.evaluate(x=>{x.open=true});
   await noOverflow(page,"390 all open");await regionsOk(page,"390");
   assert.deepEqual(external,[],"no external requests");assert.deepEqual(errors,[],"no page errors");
   await ctx.close()}

  // ---- 320px phone and 1280px desktop: layout, a deep link and the map ----
  {const {ctx,page,errors}=await open(320,640,true,PAGE+"?county=08");
   await page.locator("#pres-tickets .ticket").nth(2).waitFor();
   assert.equal(await page.locator("#reg-county").inputValue(),"08","county from the address");
   assert.equal(await page.locator("#reg-list .dist").count(),2);
   assert.ok((await page.locator("#d-08-1 .dw").innerText()).includes("陳超明")&&(await page.locator("#d-08-1 .dw").innerText()).includes("無黨籍及未經政黨推薦"));
   await noOverflow(page,"320");await regionsOk(page,"320");
   for(const d of await page.locator("details").all())await d.evaluate(x=>{x.open=true});
   await noOverflow(page,"320 all open");await regionsOk(page,"320 all open");
   assert.deepEqual(errors,[]);await ctx.close()}
  {const {ctx,page,errors}=await open(1280,900,false);
   await page.locator("#pc-map svg a").nth(21).waitFor();
   await page.locator('#pc-map a[data-code="15"]').click();
   assert.ok(await page.locator("#pc-15").evaluate(r=>r.classList.contains("pc-sel")),"clicking a county highlights its row");
   assert.equal(await page.locator("#pc-map a.pm-sel").getAttribute("data-code"),"15");
   await noOverflow(page,"1280");await regionsOk(page,"1280");
   assert.deepEqual(errors,[]);await ctx.close()}

  // ---- Figures that do not add up are not shown ----
  {const {ctx,page}=await open(390,844,true,PAGE,d=>{d.president.national.tickets[1].votes+=1});
   await page.locator("#status.warn").waitFor();
   assert.ok((await page.locator("#status").innerText()).includes("資料檢核未通過"));
   assert.equal(await page.locator("#pres-tickets .ticket").count(),0,"nothing rendered from data that fails the checks");
   await ctx.close()}
  console.log("history smoke ok");
 }catch(e){console.error(e);process.exitCode=1}finally{await browser.close()}
})();
