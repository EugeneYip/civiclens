// Smoke test for history-2024.html (113年總統副總統及立法委員選舉紀錄). External requests are blocked intentionally.
// Needs the local server: python3 -m http.server 8765 --bind 127.0.0.1
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const BASE = "http://127.0.0.1:8765/", PAGE = BASE + "history-2024.html";
const SIMPLIFIED = /[选举数据区门时这们国会与为号页关开东网络结统计报导样础专]/;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||"/usr/bin/google-chrome",headless:true,args:["--no-sandbox"]});
 async function open(width,height,mobile,url=PAGE,tamper=null,opts={}){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,...opts});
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
 // The deep link's row is fully inside the window.
 const inView=(page,sel)=>page.locator(sel).evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight});
 const regionsOk=async(page,label)=>assert.equal(await page.evaluate(()=>[...document.querySelectorAll(".result-table-wrap")].filter(w=>w.scrollWidth>w.clientWidth+1&&!(w.tabIndex===0&&w.getAttribute("role")==="region"&&w.getAttribute("aria-label"))).length),0,"overflowing tables are focusable named regions: "+label);
 try{
  // ---- 390px phone: every section ----
  {const {ctx,page,errors,external}=await open(390,844,true);
   await page.locator("#pres-tickets .ticket").nth(2).waitFor();
   assert.equal(await page.locator("#status").isHidden(),true,"loading status hidden after render");
   assert.ok(!(await page.locator("main").getAttribute("class")||"").includes("loading"),"reserved heights released after render");
   // Head: lede wording, key results built from the data, page-specific preview text
   const lede=await page.locator(".lede").first().innerText();
   assert.ok(lede.includes("113年結果與115年地方選舉候選人無必然關係，本站不據以預測或評分")&&!lede.includes("無關"),"lede does not claim the 2026 candidates are unrelated");
   const key=await page.locator("#key .key-line").innerText();
   for(const s of ["總統副總統","賴清德、蕭美琴當選","40.05%","立法委員 113 席","中國國民黨 52","民主進步黨 51","台灣民眾黨 8","無推薦政黨 2"])assert.ok(key.includes(s),"key result shows "+s);
   assert.ok((await page.locator("#key .key-line").boundingBox()).y<(await page.locator("#president").boundingBox()).y,"key result comes before the sections");
   for(const m of ['meta[property="og:image:alt"]','meta[name="twitter:image:alt"]','meta[name="twitter:description"]']){const c=await page.locator(m).getAttribute("content");assert.ok(c&&!c.includes("115年")&&!c.includes("地方公職"),m+" describes this page, not the 2026 election")}
   // President
   assert.equal(await page.locator("#pres-tickets .ticket").count(),3);
   const t2=await page.locator("#pres-tickets .ticket").nth(1).innerText();
   for(const s of ["2號","賴清德","蕭美琴","民主進步黨","5,586,019","40.05%","當選"])assert.ok(t2.includes(s),"ticket 2 shows "+s);assert.ok(!t2.includes("現任")&&!t2.includes("時任"),"no incumbency on presidential tickets");
   assert.ok(!(await page.locator("#president").innerText()).includes("現任"),"the database flag is explained in the legislator section only");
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
   assert.equal(await page.locator("#pc-rows tr.pc-sel").count(),0,"no county selected without ?county=");
   assert.ok(await page.locator("#pc-summary").isHidden(),"no county summary without a selection");
   // Seat composition
   const comp=await page.locator("#comp-rows tr").evaluateAll(rs=>rs.map(r=>[...r.children].map(c=>c.textContent.trim())));
   assert.deepEqual(comp,[["中國國民黨","36","3","13","52"],["民主進步黨","36","2","13","51"],["台灣民眾黨","0","0","8","8"],["無推薦政黨","1","1","0","2"]]);
   assert.deepEqual(await page.locator("#comp-foot tr").evaluate(r=>[...r.children].map(c=>c.textContent.trim())),["合計","73","6","34","113"]);
   assert.deepEqual(await page.locator("#comp-seats .seat-n").allInnerTexts(),["52 席","51 席","8 席","2 席"]);
   // Regional districts: default county, then all 73
   assert.equal(await page.locator("#reg-county option").count(),23,"all counties plus every county");
   assert.equal(await page.locator("#reg-county").inputValue(),"01");
   assert.equal(await page.locator("#reg-list .dist").count(),8,"Taipei has 8 districts");
   assert.ok((await page.locator("#d-01-1 .dw").innerText()).includes("吳思瑤"));
   // One county: the select names it and its districts, the summary gives only the seats; no county heading.
   assert.equal(await page.locator("#reg-list .reg-group").count(),0,"no county heading when one county is shown");
   assert.ok((await page.locator("#d-01-1 h4").innerText()).includes("第1選舉區"),"district headings are h4 under 區域立法委員");
   assert.equal(await page.locator("#reg-summary").innerText(),"當選人推薦政黨：中國國民黨 5 席、民主進步黨 3 席。");
   assert.equal(await page.locator("#reg-summary .nw").count(),2,"each party and its seats stay on one line");
   assert.equal(await page.locator("#reg-2026 a").getAttribute("href"),"results.html?county=01&office=council");
   assert.equal(await page.locator("#reg-2026 a").innerText(),"115年臺北市議員選舉結果 →");
   await page.locator("#d-01-1 summary").click();
   assert.equal(await page.locator("#d-01-1 table tbody tr").count(),8,"Taipei district 1 lists all 8 candidates");
   assert.deepEqual(await page.locator("#d-01-1 thead th").allInnerTexts(),["號次","候選人","得票","得票率","結果"],"column headers as on the results page");
   assert.equal(await page.locator("#d-01-1 tbody tr").first().locator("th").evaluate(t=>t.textContent),"吳思瑤（時任立委）民主進步黨","incumbency worded as a historical record");
   assert.equal(await page.locator("main .tag",{hasText:"現任"}).count(),0,"no 現任 tags");
   // Share bars: drawn for shares of 1% or more, none for tiny shares (賴宗育 0.43%).
   assert.deepEqual(await page.locator("#d-01-1 td.share").evaluateAll(a=>a.map(x=>x.style.getPropertyValue("--w"))),["47.22%","36.89%","","14.64%","","","",""]);
   assert.ok(await page.locator("#d-01-1 table").isVisible());
   assert.ok((await page.locator("#d-01-1 .stats").innerText()).includes("74.31%"));
   await page.locator("#reg-county").selectOption("all");
   assert.equal(await page.locator("#reg-list .dist").count(),73,"73 regional districts");
   assert.equal(await page.locator("#reg-list .reg-group").count(),22);
   assert.equal(await page.locator("#reg-list .dw").count(),73,"one winner line per district");
   assert.equal(await page.locator("#reg-list tr.elected").count(),73,"one elected row per district");
   assert.equal(await page.locator("#reg-list .dist-one").count(),9,"nine counties form a single district");
   assert.equal(await page.locator("#reg-summary").innerText(),"當選人推薦政黨：中國國民黨 36 席、民主進步黨 36 席、無推薦政黨 1 席。");
   assert.ok(await page.locator("#reg-2026").isHidden(),"no 115年 link for all counties");
   assert.equal(await page.locator("#reg-list .reg-group h4").count(),22,"county headings when every county is listed");
   assert.equal(await page.locator("#reg-list .dist h5").count(),73,"district headings are h5 under each county");
   assert.ok(page.url().includes("county=all"),"selection kept in the address");
   // Indigenous
   assert.equal(await page.locator("#low-body tbody tr").count(),9);
   assert.deepEqual(await page.locator("#low-body tr.elected th .cn").allTextContents(),["陳瑩","黃仁","鄭天財 Sra‧Kacaw"]);
   // Names break only after a separator or at a space; party names keep their swatch and break only between words.
   assert.deepEqual(await page.locator("#low-body .cn",{hasText:"米甘幹"}).locator(".nw").allTextContents(),["米甘幹．","理佛克"]);
   assert.deepEqual(await page.locator("#low-body .cn",{hasText:"鄭天財"}).locator(".nw").allTextContents(),["鄭天財","Sra‧","Kacaw"]);
   assert.equal(await page.locator("#high-body tbody tr").count(),10);
   assert.deepEqual(await page.locator("#high-body tr.elected th .cn").allTextContents(),["盧縣一","高金素梅","伍麗華 Saidhai．Tahovecahe"]);
   assert.equal(await page.locator("#high-body .inc").count(),3,"three incumbents in the highland race");
   // Party list
   assert.equal(await page.locator("#pl-rows tr").count(),16,"16 parties on the party ballot");
   assert.ok((await page.locator(".pl-table thead").innerText()).includes("得票")&&!(await page.locator(".pl-table thead").innerText()).includes("得票數"));
   const pnParts=name=>page.locator("#pl-rows th .pn",{hasText:name}).locator(":scope > .nw").allTextContents();
   assert.deepEqual(await pnParts("台灣團結聯盟"),["台灣團結","聯盟"]);assert.deepEqual(await pnParts("民主進步黨"),["民主進步黨"]);
   assert.equal(await page.locator("#pl-rows th .pn").first().locator(":scope > .nw").first().locator(".sw").count(),1,"swatch stays with the first part of the name");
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
   const body=await page.locator("body").innerText();
   assert.ok(!SIMPLIFIED.test(body),"no Simplified characters");
   assert.equal(body.split("無黨籍及未經政黨推薦").length-1,1,"the database's wording appears once, in the note");
   assert.equal(body.split("現任").length-1,1,"「現任」 appears only in the note on the database flag");
   for(const d of await page.locator("details").all())await d.evaluate(x=>{x.open=true});
   await noOverflow(page,"390 all open");await regionsOk(page,"390");
   assert.deepEqual(external,[],"no external requests");assert.deepEqual(errors,[],"no page errors");
   await ctx.close()}

  // ---- 320px phone and 1280px desktop: layout, a deep link and the map ----
  {const {ctx,page,errors}=await open(320,640,true,PAGE+"?county=08");
   await page.locator("#pres-tickets .ticket").nth(2).waitFor();
   assert.equal(await page.locator("#reg-county").inputValue(),"08","county from the address");
   assert.equal(await page.locator("#reg-list .dist").count(),2);
   assert.ok((await page.locator("#d-08-1 .dw").innerText()).includes("陳超明")&&(await page.locator("#d-08-1 .dw").innerText()).includes("無推薦政黨"));
   await noOverflow(page,"320");await regionsOk(page,"320");
   for(const d of await page.locator("details").all())await d.evaluate(x=>{x.open=true});
   await noOverflow(page,"320 all open");await regionsOk(page,"320 all open");
   assert.deepEqual(errors,[]);await ctx.close()}
  {const {ctx,page,errors}=await open(1280,900,false);
   await page.locator("#pc-map svg a").nth(21).waitFor();
   await page.locator('#pc-map a[data-code="15"]').click();
   assert.ok(await page.locator("#pc-15").evaluate(r=>r.classList.contains("pc-sel")),"clicking a county highlights its row");
   assert.equal(await page.locator("#pc-map a.pm-sel").getAttribute("data-code"),"15");
   assert.ok((await page.locator("#pc-summary").innerText()).includes("花蓮縣得票最多：3號 侯友宜・趙少康"),"summary of the clicked county");
   assert.equal(await page.locator("#pc-summary a").getAttribute("href"),"results.html?county=15&office=chief");
   await noOverflow(page,"1280");await regionsOk(page,"1280");
   assert.deepEqual(errors,[]);await ctx.close()}

  // ---- Deep links from the results page: ?county=09#president (縣市長) and ?county=09#regional (議員) ----
  for(const [w,h,mobile] of [[390,844,true],[768,1024,true],[1280,900,false]]){
   const {ctx,page,errors}=await open(w,h,mobile,PAGE+"?county=09#president",null,{reducedMotion:"reduce"});
   await page.locator("#pc-09.pc-sel").waitFor();
   assert.equal(await page.locator("#pc-rows tr.pc-sel").count(),1,w+": one county row selected");
   assert.equal(await page.locator("#pc-map a.pm-sel").getAttribute("data-code"),"09",w+": 彰化縣 outlined on the map");
   assert.ok(await inView(page,"#pc-09"),w+": the 彰化縣 row is in view");
   assert.ok(await inView(page,"#pc-summary"),w+": the county summary is in view");
   const sum=await page.locator("#pc-summary").innerText();
   for(const s of ["彰化縣","2號 賴清德・蕭美琴","民主進步黨","38.11%","282,514","72.41%"])assert.ok(sum.includes(s),w+": summary shows "+s);
   assert.equal(await page.locator("#pc-summary a").getAttribute("href"),"results.html?county=09&office=chief");
   assert.equal(await page.locator("#pc-summary a").innerText(),"115年彰化縣長選舉結果 →");
   assert.equal(await page.evaluate(()=>document.activeElement===document.body),true,w+": focus is not moved");
   await page.keyboard.press("Tab");
   assert.equal(await page.evaluate(()=>document.activeElement.closest("#pc-summary")!==null),true,w+": after the #president fragment, Tab reaches the summary's link first");
   assert.equal(await page.locator("#reg-county").inputValue(),"09");
   await noOverflow(page,w+" deep link");assert.deepEqual(errors,[]);await ctx.close()}
  {const {ctx,page,errors}=await open(390,844,true,PAGE+"?county=09#president");
   // Smooth scrolling (no reduced-motion preference) ends with the row in view as well.
   await page.locator("#pc-09.pc-sel").waitFor();await page.waitForFunction(()=>{const r=document.getElementById("pc-09").getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight},null,{timeout:5000});
   assert.deepEqual(errors,[]);await ctx.close()}
  {const {ctx,page,errors}=await open(390,844,true,PAGE+"?county=09#regional",null,{reducedMotion:"reduce"});
   await page.locator("#reg-list .dist").first().waitFor();
   assert.equal(await page.locator("#reg-county").inputValue(),"09");
   assert.equal(await page.locator("#reg-list .dist").count(),4,"彰化縣 has 4 districts");
   assert.equal(await page.locator("#reg-summary").innerText(),"當選人推薦政黨：中國國民黨 1 席、民主進步黨 3 席。");
   assert.equal(await page.locator("#reg-2026 a").getAttribute("href"),"results.html?county=09&office=council");
   assert.equal(await page.locator("#reg-2026 a").innerText(),"115年彰化縣議員選舉結果 →");
   const top=await page.locator("#regional").evaluate(e=>e.getBoundingClientRect().top);assert.ok(top>=0&&top<60,"the page returns to #regional after rendering ("+top+")");
   assert.ok(await page.locator("#pc-09").evaluate(r=>r.classList.contains("pc-sel")),"the county is also selected in the presidential table");
   assert.deepEqual(errors,[]);await ctx.close()}

  // ---- Figures that do not add up are not shown ----
  {const {ctx,page}=await open(390,844,true,PAGE,d=>{d.president.national.tickets[1].votes+=1});
   await page.locator("#status.warn").waitFor();
   assert.ok((await page.locator("#status").innerText()).includes("資料檢核未通過"));
   assert.equal(await page.locator("#pres-tickets .ticket").count(),0,"nothing rendered from data that fails the checks");
   assert.ok(!(await page.locator("main").getAttribute("class")||"").includes("loading"),"reserved heights released on failure");
   await ctx.close()}
  console.log("history smoke ok");
 }catch(e){console.error(e);process.exitCode=1}finally{await browser.close()}
})();
