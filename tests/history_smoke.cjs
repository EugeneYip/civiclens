// Smoke test for history-2024.html (113年總統副總統及立法委員選舉紀錄). External requests are blocked intentionally.
// Needs the local server: python3 -m http.server 8765 --bind 127.0.0.1
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const BASE = "http://127.0.0.1:8765/", PAGE = BASE + "history-2024.html";
const SIMPLIFIED = /[选举数据区门时这们国会与为号页关开东网络结统计报导样础专]/;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||"/usr/bin/google-chrome",headless:true,args:["--no-sandbox"]});
 async function open(width,height,mobile,url=PAGE,tamper=null,opts={}){
  // opts.block: files that fail (404); the browser then logs the failed request, which is expected.
  const {block=[],...ctxOpts}=opts;
  const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,...ctxOpts});
  const page=await ctx.newPage(),errors=[],external=[];
  page.on("pageerror",e=>{errors.push(String(e));console.error("pageerror",String(e))});
  page.on("console",m=>{if(m.type()==="error"&&!(block.length&&m.text().includes("404"))){errors.push(m.text());console.log("browser console",m.text())}});
  // tamper: a function for data/history-2024.json, or {file: function} for any data file; opts.block: files to fail.
  const tampers=typeof tamper==="function"?{"data/history-2024.json":tamper}:(tamper||{});
  await page.route("**/*",async route=>{const u=route.request().url();if(!u.startsWith(BASE)){external.push(u);return route.abort()}
   if(block.some(f=>u.includes(f)))return route.fulfill({status:404,body:"blocked"});
   for(const [f,fn] of Object.entries(tampers))if(u.includes(f)){const r=await route.fetch(),d=await r.json();fn(d);return route.fulfill({response:r,json:d})}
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
   // Hero: two cards from the same data, before the sections
   assert.equal(await page.locator("#key .hc").count(),2,"two summary cards");
   const hp=(await page.locator("#key .hc-pres").innerText()).replace(/\s+/g," ");
   for(const s of ["總統副總統","當選","2號","賴清德","蕭美琴","民主進步黨","40.05%","5,586,019 票","投票率 71.86%"])assert.ok(hp.includes(s),"hero shows "+s);
   // The count and 票 stay on one line (a no-break space; \s+ above also matches it, so read the element itself; V0.1.178).
   assert.equal(await page.locator("#key .hc-pres .hc-votes").textContent(),"5,586,019\u00a0票","hero joins the vote count and 票 with a no-break space");
   const hl=(await page.locator("#key .hc-ly").innerText()).replace(/\s+/g," ");
   for(const s of ["立法委員 113 席","中國國民黨 52 席","民主進步黨 51 席","台灣民眾黨 8 席","無推薦政黨 2 席","過半 57 席"])assert.ok(hl.includes(s),"hero shows "+s);
   assert.ok((await page.locator("#key .hc").first().boundingBox()).y<(await page.locator("#president").boundingBox()).y,"key result comes before the sections");
   const [b1,b2]=await page.locator("#key .hc").evaluateAll(a=>a.map(x=>x.getBoundingClientRect().toJSON()));assert.ok(b2.y>b1.y+b1.height-1,"390: summary cards stacked");
   // Photos: the hero's two and six on the tickets, the same size, alt="", width and height set, lazy except the hero
   assert.deepEqual(await page.locator("#key .hc-pres img").evaluateAll(a=>a.map(i=>[i.getAttribute("src"),i.alt,i.loading,i.getAttribute("width"),i.getAttribute("height")])),
    [["assets/people/2024/lai-ching-te.webp","","auto","56","70"],["assets/people/2024/hsiao-bi-khim.webp","","auto","56","70"]],"hero photos load at once");
   assert.equal(await page.locator("#pres-tickets img.ph").count(),6,"six ticket photos");
   assert.ok(await page.locator("#pres-tickets img.ph").evaluateAll(a=>a.every(i=>i.alt===""&&i.loading==="lazy"&&i.getAttribute("width")&&i.getAttribute("height"))),"ticket photos: alt, lazy, sizes");
   const sizes=await page.locator("#pres-tickets img.ph, #key img.ph").evaluateAll(a=>[...new Set(a.map(i=>{const r=i.getBoundingClientRect();return r.width+"x"+r.height}))]);
   assert.deepEqual(sizes,["56x70"],"every ticket photo has the same size on phones");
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
   assert.equal(await fill("21"),"rgb(63, 111, 201)","Kinmen: most votes for the KMT ticket");
   const tp=await page.locator("#pc-01").innerText();assert.ok(tp.includes("38.13%")&&tp.includes("587,899")&&tp.includes("74.28%"),"Taipei row");
   assert.equal(await page.locator("#pc-01 td.top").count(),1);assert.ok((await page.locator("#pc-01 td.top").innerText()).includes("38.13%"));
   assert.equal(await page.locator("#pc-rows td.top").count(),22,"one bold cell per county (no ties)");
   // Margin between the top two tickets, by subtraction: 臺北市 587,899 − 587,258
   assert.equal(await page.locator("#pc-01 td.top .pc-m").innerText(),"差 641");
   assert.ok((await page.locator("#pc-01 td.top").textContent()).includes("與得票次多之一組相差 641 票"));
   assert.equal(await page.locator("#pc-rows .pc-m").count(),22);assert.equal(await page.locator("#pc-05 .pc-m").innerText(),"差 321,914");
   // Map views: aria-pressed buttons; shares in the ticket's party colour with the same breaks; the table column marked
   const btn=v=>page.locator(`#pm-views button[data-view="${v}"]`),pressed=()=>page.locator("#pm-views button").evaluateAll(a=>a.map(b=>b.getAttribute("aria-pressed")));
   assert.deepEqual(await page.locator("#pm-views button").allInnerTexts(),["得票最多","1號得票率","2號得票率","3號得票率"]);
   assert.deepEqual(await pressed(),["true","false","false","false"]);
   const tint=(hex,t,base)=>{const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),a=p(hex),b=p(base);return "rgb("+a.map((v,i)=>Math.round(b[i]+(v-b[i])*t)).join(", ")+")"};
   await btn(2).click();
   assert.deepEqual(await pressed(),["false","false","true","false"]);
   assert.equal(await fill("01"),tint("#2e9a5a",.66,"#ffffff"),"臺北市 38.13%: 30–40% class");
   assert.equal(await fill("04"),tint("#2e9a5a",.64,"#000000"),"臺南市 50.95%: 50% and over");
   assert.equal(await fill("21"),tint("#2e9a5a",.2,"#ffffff"),"金門縣 10.02%: under 20%");
   assert.equal(await page.locator("#pc-map .pm-scale li").count(),5,"five classes in the legend");
   assert.ok((await page.locator("#pm-legend").innerText()).includes("2號 賴清德・蕭美琴"));
   assert.equal(await page.locator("#pc-head th.pc-on").count(),1);assert.ok((await page.locator("#pc-head th.pc-on").innerText()).includes("2號"));
   assert.equal(await page.locator("#pc-rows td.pc-on").count(),22,"the ticket's column is marked in the table");
   assert.equal(await page.locator('#pc-map a[data-code="01"] title').textContent(),"臺北市：2號 賴清德・蕭美琴 得票率 38.13%");
   await btn(3).click();assert.equal(await fill("22"),tint("#3f6fc9",.64,"#000000"),"連江縣 62.67% for ticket 3");assert.equal(await fill("01"),tint("#3f6fc9",.66,"#ffffff"));
   await btn(1).click();assert.equal(await fill("07"),tint("#23a3a6",.66,"#ffffff"),"新竹縣 35.55% for ticket 1");
   await btn("lead").click();assert.deepEqual(await pressed(),["true","false","false","false"]);
   assert.equal(await fill("01"),"rgb(46, 154, 90)","back to the leading ticket");assert.equal(await page.locator(".pc-table .pc-on").count(),0);
   assert.equal(await page.locator("#pc-rows tr.pc-sel").count(),0,"no county selected without ?county=");
   assert.ok(await page.locator("#pc-summary").isHidden(),"no county summary without a selection");
   // Seat composition
   const comp=await page.locator("#comp-rows tr").evaluateAll(rs=>rs.map(r=>[...r.children].map(c=>c.textContent.trim())));
   assert.deepEqual(comp,[["中國國民黨","36","3","13","52"],["民主進步黨","36","2","13","51"],["台灣民眾黨","0","0","8","8"],["無推薦政黨","1","1","0","2"]]);
   assert.deepEqual(await page.locator("#comp-foot tr").evaluate(r=>[...r.children].map(c=>c.textContent.trim())),["合計","73","6","34","113"]);
   assert.deepEqual(await page.locator("#comp-seats .seat-n").allInnerTexts(),["52 席","51 席","8 席","2 席"]);
   // Hemicycle: 113 seats coloured in the composition order, hidden from assistive technology (the table is the text)
   const hemi=page.locator("#comp-seats svg.hemi");
   assert.equal(await hemi.getAttribute("aria-hidden"),"true");
   assert.equal(await hemi.locator("circle").count(),113,"113 seats");
   assert.deepEqual(await hemi.locator("g[data-party]").evaluateAll(gs=>gs.map(g=>[g.dataset.party,g.getAttribute("fill"),g.querySelectorAll("circle").length])),
    [["中國國民黨","#3f6fc9",52],["民主進步黨","#2e9a5a",51],["台灣民眾黨","#23a3a6",8],["無","#7b848b",2]],"seat colours 52/51/8/2");
   assert.ok((await hemi.textContent()).includes("過半 57 席"),"majority line labelled");
   const xs=await hemi.locator("circle").evaluateAll(cs=>cs.map(c=>+c.getAttribute("cx")));
   assert.ok(xs.slice(0,52).reduce((a,b)=>a+b,0)<0&&xs.slice(-10).every(x=>x>0),"seats fill from the left in composition order");
   // Party chairs at the time (Wikipedia, not CEC data), with photos; 無推薦政黨 has none
   assert.deepEqual(await page.locator("#comp-seats .pcard-cn").allInnerTexts(),["朱立倫","賴清德","柯文哲"]);
   assert.equal(await page.locator("#comp-seats .pcard-cl",{hasText:"選舉時黨主席"}).count(),3);
   assert.equal(await page.locator("#comp-seats .pcard-chair img.ph").count(),3,"three chair photos");
   assert.equal(await page.locator("#comp-seats .pcard").nth(3).locator(".pcard-chair").count(),0,"no chair for 無推薦政黨");
   assert.equal(await page.locator("#comp-seats .pcard-src").innerText(),"黨主席資料取自維基百科「2024年中華民國立法委員選舉」條目 ↗，非中選會資料。");
   assert.ok((await page.locator("#comp-seats .pcard-src a").getAttribute("href")).startsWith("https://zh.wikipedia.org/wiki/2024%E5%B9%B4"));
   const seatFont=await page.locator("#comp-seats .seat-n b").evaluateAll(a=>[...new Set(a.map(b=>getComputedStyle(b).fontSize))]);assert.equal(seatFont.length,1,"seat counts equally prominent");
   // Party cards: the seat breakdown on every card, the four cards of equal height in each row
   assert.deepEqual((await page.locator("#comp-seats .pcard-br").allInnerTexts()).map(s=>s.replace(/\s+/g," ").trim()),["區域 36 原住民 3 不分區 13","區域 36 原住民 2 不分區 13","區域 0 原住民 0 不分區 8","區域 1 原住民 1 不分區 0"]);
   // The counts are a .seps list: the separating dot is drawn by CSS, so it never ends or starts a line.
   assert.equal(await page.locator("#comp-seats .pcard-br.seps>span").count(),12);
   const ch=await page.locator("#comp-seats .pcard").evaluateAll(a=>a.map(x=>Math.round(x.getBoundingClientRect().height)));assert.equal(ch[0],ch[1]);assert.equal(ch[2],ch[3],"cards in a row share a height");
   // Seat tiles: one per seat; districts grouped by county in the data's order; hidden from assistive technology
   const tiles=page.locator("#seat-tiles .tiles");
   assert.equal(await tiles.getAttribute("aria-hidden"),"true");
   assert.equal(await tiles.locator(".tile").count(),113,"113 tiles");
   const tileCols=await tiles.locator(".tile").evaluateAll(a=>{const m={};for(const x of a){const c=x.style.backgroundColor;m[c]=(m[c]||0)+1}return m});
   assert.deepEqual(tileCols,{"rgb(63, 111, 201)":52,"rgb(46, 154, 90)":51,"rgb(35, 163, 166)":8,"rgb(123, 132, 139)":2},"tiles coloured 52/51/8/2");
   const groups=await tiles.locator(".tg").evaluateAll(a=>a.map(g=>[g.querySelector(".tg-n").textContent,g.querySelectorAll(".tile").length]));
   assert.equal(groups.length,25,"22 counties, two indigenous races, party list");
   assert.deepEqual(groups.slice(0,3),[["臺北市",8],["新北市",12],["臺中市",8]]);assert.deepEqual(groups.slice(-3),[["平地原住民",3],["山地原住民",3],["全國不分區",34]]);
   assert.equal(groups.slice(0,22).reduce((s,g)=>s+g[1],0),73);
   const counties=await page.evaluate(()=>fetch("data/history-2024.json").then(r=>r.json()).then(d=>[...new Set(d.legislators.regional.map(r=>r.county_name))]));
   assert.deepEqual(groups.slice(0,22).map(g=>g[0]),counties,"counties in the data's order");
   assert.equal(await tiles.locator(".tile").first().getAttribute("title"),"臺北市第1選舉區：吳思瑤（民主進步黨）");
   assert.deepEqual(await tiles.locator(".tg").nth(22).locator(".tile").evaluateAll(a=>a.map(x=>x.title)),["平地原住民（得票第 1）：鄭天財 Sra‧Kacaw（中國國民黨）","平地原住民（得票第 2）：陳瑩（民主進步黨）","平地原住民（得票第 3）：黃仁（中國國民黨）"],"in order of votes");
   const plt=await tiles.locator(".tg").nth(24).locator(".tile").evaluateAll(a=>a.map(x=>x.title));
   assert.equal(plt[0],"全國不分區（中國國民黨第1名）：韓國瑜");assert.ok(plt[13].startsWith("全國不分區（民主進步黨第1名）："),"party-list tiles by party in seat order, then rank");
   assert.equal(await tiles.locator(".tile").evaluateAll(a=>a.filter(x=>x.tabIndex>=0||x.matches("a,button")).length),0,"tiles are not in the tab order");
   assert.ok((await page.locator("#seat-tiles .tiles-note").innerText()).startsWith("示意圖：每格代表 1 席；區域立委依縣市分組，非實際地理位置或面積。"));
   const fg=await tiles.locator(".tile").evaluateAll(a=>[...new Set(a.map(x=>x.style.backgroundColor+">"+x.style.color))]);
   assert.equal(fg.length,4,"one text colour per party colour");
   // Votes and seats by party: the parties with seats, 無推薦政黨, then one row for the rest; totals reconcile
   const pvRow=name=>page.locator("#pv-rows tr",{has:page.locator("th",{hasText:new RegExp("^"+name+"$")})});
   const cells=async loc=>(await loc.locator("td").allInnerTexts()).map(t=>t.replace(/\s+/g," ").trim());
   assert.deepEqual(await cells(pvRow("中國國民黨")),["5,401,933 40.42% 36 席","108,917 41.37% 3 席","4,764,576 34.58% 13 席","52 46.02%"]);
   assert.deepEqual(await cells(pvRow("民主進步黨")),["6,035,971 45.17% 36 席","59,305 22.53% 2 席","4,982,062 36.16% 13 席","51 45.13%"]);
   assert.deepEqual(await cells(pvRow("台灣民眾黨")),["397,214 2.97% 0 席","6,143 2.33% 0 席","3,040,615 22.07% 8 席","8 7.08%"]);
   assert.deepEqual(await cells(pvRow("無推薦政黨")),["983,115 7.36% 1 席","86,643 32.91% 1 席","— 未提名","2 1.77%"]);
   const agg=page.locator("#pv-rows tr.pv-agg");
   assert.equal((await agg.locator("th").innerText()).replace(/\s+/g,""),"其他31個政黨未獲席次");
   assert.deepEqual(await cells(agg),["545,547 4.08% 0 席","2,269 0.86% 0 席","989,483 7.18% 0 席","0 0.00%"],"the other parties summed");
   assert.deepEqual(await cells(page.locator("#pv-foot tr")),["13,363,780 73 席","263,277 6 席","13,776,736 34 席","113"],"totals");
   const want=await page.evaluate(()=>fetch("data/history-2024.json").then(r=>r.json()).then(d=>{const L=d.legislators;return [L.regional.reduce((s,r)=>s+r.valid,0),L.lowland.valid+L.highland.valid,L.party_list.valid]}));
   assert.deepEqual(want,[13363780,263277,13776736],"totals equal the district valid votes");
   const num=s=>+s.split(" ")[0].replace(/,/g,"");
   const visible=()=>page.locator("#pv-rows tr:visible th").allInnerTexts();
   let names=await visible();assert.deepEqual(names.map(s=>s.replace(/\s+/g,"")),["中國國民黨","民主進步黨","台灣民眾黨","無推薦政黨","其他31個政黨未獲席次"],"five rows at first");
   for(const k of [0,1,2]){const col=await page.locator("#pv-rows tr:visible").evaluateAll((rs,k)=>rs.map(r=>r.querySelectorAll("td")[k].innerText.replace(/\s+/g," ").trim()),k);
    assert.equal(col.filter(s=>!s.startsWith("—")).reduce((a,s)=>a+num(s),0),want[k],"column "+k+" adds up to the total")}
   assert.equal(await page.locator("#pv-more").getAttribute("aria-expanded"),"false");assert.equal(await page.locator("#pv-more").innerText(),"逐一顯示其他 31 個政黨");
   await page.locator("#pv-more").click();names=await visible();
   assert.equal(names.length,35,"every party after the button");assert.ok(await agg.isHidden(),"the summed row gives way to its parties");
   assert.deepEqual(names.slice(0,4),["中國國民黨","民主進步黨","台灣民眾黨","無推薦政黨"]);assert.equal(names[4],"時代力量","then by party-list votes");
   assert.equal(await page.locator("#pv-more").getAttribute("aria-expanded"),"true");assert.ok(names.includes("社會民主黨"));
   assert.deepEqual(await cells(pvRow("親民黨")),["— 未提名","— 未提名","69,818 0.51% 0 席","0 0.00%"],"no candidates: —");
   for(const k of [0,1,2]){const col=await page.locator("#pv-rows tr:visible").evaluateAll((rs,k)=>rs.map(r=>r.querySelectorAll("td")[k].innerText.replace(/\s+/g," ").trim()),k);
    assert.equal(col.filter(s=>!s.startsWith("—")).reduce((a,s)=>a+num(s),0),want[k],"expanded column "+k+" adds up")}
   await page.locator("#pv-more").click();assert.equal((await visible()).length,5);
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
   assert.ok(page.url().includes("reg=all")&&!page.url().includes("county="),"selection kept in the address");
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
   // Seat allocation: computed from the official votes, equal to the official seats
   const alloc=page.locator("#pl-alloc");assert.ok(await alloc.isVisible());assert.equal(await alloc.getAttribute("open"),null,"collapsed at first");
   await alloc.locator("summary").click();
   assert.deepEqual(await alloc.locator("tbody tr").evaluateAll(rs=>rs.map(r=>[...r.children].map(c=>c.textContent))),
    [["民主進步黨","0.3896","13.2464","13：整數 13"],["中國國民黨","0.3726","12.6684","13：整數 12＋剩餘 1"],["台灣民眾黨","0.2378","8.0852","8：整數 8"]],"allocation 13/13/8");
   const at=await alloc.innerText();
   for(const s of ["12,787,253 票","其餘 13 個政黨未達 5%","剩餘 1 席依剩餘數大小分配予中國國民黨（剩餘數 0.6684）","與中選會選舉資料庫所載當選席次相同","民主進步黨 7 人（共 13 人）","台灣民眾黨 4 人（共 8 人）","第五位以下四捨五入","婦女不得低於二分之一"])assert.ok(at.includes(s),"allocation shows "+s);
   assert.deepEqual(await alloc.locator("a").evaluateAll(a=>a.map(x=>[x.textContent,x.href])),[["中華民國憲法增修條文第4條 ↗","https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=A0000002"],["公職人員選舉罷免法第67條 ↗","https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=D0020010"]]);
   // Photo credits: every photo shown, in page order, with author, licence and file page
   assert.ok(await page.locator("#ph-credits").isVisible());assert.equal(await page.locator("#ph-sum").innerText(),"照片來源（7 張）");
   await page.locator("#ph-sum").click();
   assert.equal(await page.locator("#ph-list li").count(),7,"seven credits");
   assert.deepEqual(await page.locator("#ph-list li b").allInnerTexts(),["賴清德","蕭美琴","柯文哲","吳欣盈","侯友宜","趙少康","朱立倫"]);
   const jaw=await page.locator("#ph-list li",{hasText:"趙少康"});assert.ok((await jaw.innerText()).includes("作者 Jerrymonkey"));
   assert.equal(await jaw.locator("a",{hasText:"CC BY-SA 4.0"}).getAttribute("href"),"https://creativecommons.org/licenses/by-sa/4.0");
   assert.ok((await page.locator("#ph-list li",{hasText:"賴清德"}).innerText()).includes("授權 Attribution（須標示作者）"));
   assert.ok(await page.locator("#ph-list li a[href^='https://commons.wikimedia.org/wiki/File']").count()===7,"links to every file page");
   assert.ok((await page.locator("#ph-notice").innerText()).includes("縮小為 160 像素寬，未作其他修改"));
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
   // #term11 loads when it nears the viewport; wait for it so these page-wide checks do not depend on timing.
   await page.locator("#term11").scrollIntoViewIfNeeded();await page.locator("#term11 table").first().waitFor({state:"attached"});
   const body=await page.locator("body").innerText(),t11=await page.locator("#term11").innerText(),cnt=(s,w)=>s.split(w).length-1;
   assert.ok(!SIMPLIFIED.test(body),"no Simplified characters");
   assert.equal(cnt(body,"無黨籍及未經政黨推薦"),1,"the database's wording appears once, in the note");
   // 「現任」 in #term11 means sitting members now (2026); elsewhere it is only the database's flag, explained once.
   assert.equal(cnt(body,"現任")-cnt(t11,"現任"),1,"「現任」 appears only in the note on the database flag");
   for(const d of await page.locator("details").all())await d.evaluate(x=>{x.open=true});
   await noOverflow(page,"390 all open");await regionsOk(page,"390");
   assert.deepEqual(external,[],"no external requests");assert.deepEqual(errors,[],"no page errors");
   await ctx.close()}

  // ---- Election bulletins (選舉公報): closed panels, loaded when opened; 影音與公投 ----
  {const {ctx,page,errors,external}=await open(390,844,true);
   await page.locator("#pres-tickets .ticket").nth(2).waitFor();
   // legislators-term11.json is not counted: since V0.1.161 the 立委現況 section fetches it once the browser is idle.
   const loaded=()=>page.evaluate(()=>performance.getEntriesByType("resource").filter(e=>/bulletins-2024/.test(e.name)).length);
   assert.equal(await loaded(),0,"no bulletin data before a panel opens");
   assert.equal(await page.locator("details.bp").count(),3+9+10+16,"panels for the tickets, the indigenous candidates and the parties");
   assert.equal(await page.locator("details.bp[open]").count(),0,"panels closed by default");
   const J=f=>page.evaluate(u=>fetch(u).then(r=>r.json()),"data/"+f),flat=t=>t.replace(/\s+/g," ").trim();
   const has=async(loc,list,label)=>{const t=flat(await loc.innerText());for(const x of list)assert.ok(t.includes(flat(x)),label+" shows "+x)};
   const [r01,r16,pres,ind,pl,ly]=await Promise.all(["bulletins-2024/regional-01.json","bulletins-2024/regional-16.json","bulletins-2024/president.json","bulletins-2024/indigenous.json","bulletins-2024/party-list.json","legislators-term11.json"].map(J));
   const WH="〔本項指涉可辨識之第三人違法，依本站原則不刊登全文，請見公報原文〕",src=f=>"公報原件：中選會開放資料〈113選舉公報.zip〉（約 276 MB）內 "+f.path.replace(/^113\//,"");
   const reqs=[];page.on("request",r=>reqs.push(r.url()));
   // Regional: one panel per candidate inside the district's expansion, in ballot order
   const d1=r01.districts.find(d=>d.number===1),wu=d1.candidates.find(c=>c.number===1);
   await page.locator("#d-01-1 > details > summary").click();
   const items=page.locator("#d-01-1 .bul details.bp");await items.first().waitFor({state:"attached"});
   assert.equal(await items.count(),8,"a panel for each of the 8 candidates");
   assert.equal(await page.locator("#d-01-1 .bul-t").innerText(),"候選人公報資料");
   const db=await J("history-2024.json"),r1=db.legislators.regional.find(r=>r.county==="01"&&r.number===1);
   assert.deepEqual(await items.locator("summary").allTextContents(),r1.candidates.map(c=>c.number+"號 "+c.name+(c.elected?"，當選":"")+"，政見、學歷、經歷"),"summaries name each candidate, in ballot order");
   const wuP=items.nth(0);await wuP.locator("summary").click();
   assert.deepEqual(await wuP.locator(".bp-t").allInnerTexts(),["政見","學歷","經歷","政績與政見履行"],"four parts in order");
   await has(wuP.locator(".bp-body"),[wu.policy[0].items[0].text,wu.education[0],wu.experience[0],"第11屆立法委員：2024年2月1日就職","本站尚未收錄經查核的政見履行紀錄",src(d1.file)+"，第 "+wu.page+" 頁","本站逐字轉錄，未查證內容；學歷、經歷為候選人自填","中選會原公報網址已無法開啟，說明見「資料來源」"],"吳思瑤");
   if(wu.record.length)await has(wuP.locator(".bp-body"),["公報自述政績（候選人自述，本站未查證）",wu.record[0].items[0].text],"吳思瑤 record");
   assert.equal(await wuP.locator("a",{hasText:"立法院委員資訊 ↗"}).getAttribute("href"),ly.members.find(m=>m.name==="吳思瑤").page);
   assert.equal(await wuP.locator(".bp-src a").first().getAttribute("href"),r01.source.archive.url,"the source links the CEC archive");
   // Withheld items (privacy rule) render as muted notes, as many as the data hold: 侯漢廷 (臺北市第1選舉區 4號)
   const hou=items.filter({hasText:"侯漢廷"});await hou.locator("summary").click();
   const houRec=d1.candidates.find(c=>c.name==="侯漢廷"),houN=JSON.stringify(houRec).split(WH).length-1;
   assert.ok(houN>=2&&houN===houRec.withheld,"the data mark "+houN+" withheld items for 侯漢廷");
   assert.deepEqual(await hou.locator(".bp-wh").allInnerTexts(),Array(houN).fill(WH),"one placeholder per withheld item");
   assert.equal(await hou.locator(".bp-wh").first().evaluate(e=>getComputedStyle(e).color),"rgb(83, 99, 107)","muted");
   await has(hou,["政見原為圖片，本站依原圖逐字轉錄",d1.candidates.find(c=>c.number===4).experience[0]],"侯漢廷");
   // 「本筆依本站隱私原則略去」; the county file is fetched once for every district
   await page.locator("#d-01-2 > details > summary").click();
   const xiong=page.locator("#d-01-2 .bul details.bp",{hasText:"熊嘉玲"});await xiong.waitFor({state:"attached"});await xiong.locator("summary").click();
   await has(xiong,["本筆依本站隱私原則略去：網址"],"熊嘉玲");
   assert.equal(reqs.filter(u=>u.endsWith("/data/bulletins-2024/regional-01.json")).length,1,"one request per county file");
   // A low-resolution original (宜蘭縣)
   await page.locator("#reg-county").selectOption("16");
   await page.locator("#d-16-1 > details > summary").click();
   const low=page.locator("#d-16-1 .bul details.bp",{hasText:r16.districts[0].candidates.find(c=>c.low_resolution).name});await low.waitFor({state:"attached"});await low.locator("summary").click();
   assert.equal(await low.locator(".bp-low").innerText(),"公報原圖解析度低，個別字可能有誤，請以公報原件為準。");
   // President: one panel per ticket for both candidates; 學歷 and 經歷 from the CEC's CSV
   const lai=pres.tickets.find(t=>t.number===2),tp=page.locator("#pres-bul details.bp").nth(1);
   assert.equal(await tp.locator("summary .bp-what").innerText(),"政見、學歷、經歷");assert.equal(await tp.locator("summary").textContent(),"2號 賴清德・蕭美琴：政見、學歷、經歷");
   await tp.locator("summary").click();await tp.locator(".bp-sec").first().waitFor();
   await has(tp,["登記方式：民主進步黨推薦",lai.headline,lai.policy[0].items[0].text,"總統候選人 賴清德",lai.president.education[0],"副總統候選人 蕭美琴",lai.vice.experience[0],src(pres.source.file)+"，第 "+lai.page+" 頁","學歷、經歷：中選會開放資料〈bulletin.csv〉"],"ticket 2");
   assert.equal(await tp.locator("a",{hasText:"bulletin.csv"}).getAttribute("href"),pres.source.csv.url);
   // Indigenous: a list under each table; the first panel opened loads both races
   assert.equal(await page.locator("#low-bul details.bp").count(),9);assert.equal(await page.locator("#high-bul details.bp").count(),10);
   const zheng=page.locator("#low-bul details.bp",{hasText:"鄭天財"});await zheng.locator("summary").click();await zheng.locator(".bp-sec").first().waitFor();
   const zr=ind.lowland.candidates.find(c=>c.name.startsWith("鄭天財"));
   await has(zheng,[zr.education[0],zr.experience[0],"第11屆立法委員：2024年2月1日就職",src(ind.lowland.file)],"鄭天財");
   assert.ok(await page.locator("#high-bul details.bp").first().locator(".bp-sec").count()>0,"the highland panels are filled from the same file");
   // Party list: the parties' platforms and registered lists
   assert.equal(await page.locator("#pl-bul details.bp").count(),16,"one panel per party");
   assert.ok(await page.locator("#pl-bul .bp-what").evaluateAll(ws=>ws.every(w=>{const t=w.textContent;if(!/（\d+\u00a0人）$/.test(t))return false;const r=document.createRange();r.selectNodeContents(w.firstChild);const lines=new Set([...r.getClientRects()].map(x=>Math.round(x.top)));return lines.size===1})),"「政見與登記名單」 stays whole; only the count may move to the next line");
   // A long party or candidate name wraps beside its number (「1號 小民參政／歐巴桑聯盟」), never leaving 「1號」 alone on a line.
   assert.ok(await page.locator(".bp-sl").evaluateAll(ls=>ls.filter(l=>l.getClientRects().length).every(l=>{const no=l.querySelector(".bp-no"),name=no.nextElementSibling.nextElementSibling;return Math.abs(no.getBoundingClientRect().top-name.getClientRects()[0].top)<=6})),"each summary keeps its number on the name's first line at 390px");
   const dpp=page.locator("#pl-bul details.bp",{hasText:"民主進步黨"});await dpp.locator("summary").click();await dpp.locator(".bp-nom").first().waitFor();
   assert.equal(await dpp.locator(".bp-nom").count(),34,"民主進步黨 registered 34 nominees");
   assert.equal(await dpp.locator(".bp-nom .tag",{hasText:/^當選$/}).count(),13,"13 elected");
   const nom=n=>dpp.locator(".bp-nom",{has:page.locator(".pl-name",{hasText:n})});
   await has(nom("王正旭"),["遞補，2024年2月19日就職"],"王正旭");await has(nom("游錫堃"),["當選","2024年2月2日 辭職"],"游錫堃");
   assert.equal(await nom("林月琴").locator(".rk").innerText(),"第1名");
   const dn=pl.parties.find(p=>p.party==="民主進步黨").nominees.find(n=>n.rank===34);await has(nom(dn.name),[dn.education[0]||"公報此欄空白",dn.experience[0]||"公報此欄空白"],"rank 34");
   const tpp=page.locator("#pl-bul details.bp",{hasText:"台灣民眾黨"});await tpp.locator("summary").click();await tpp.locator(".bp-nom").first().waitFor();
   await has(tpp.locator(".bp-nom",{has:page.locator(".pl-name",{hasText:"李貞秀"})}),["遞補，2026年2月3日就職；2026年4月13日 開除黨籍"],"李貞秀");
   await has(tpp.locator(".bp-nom",{has:page.locator(".pl-name",{hasText:"黃國昌"})}),["當選","2026年2月1日 辭職"],"黃國昌");
   const zd=page.locator("#pl-bul details.bp",{hasText:"制度救世島"});await zd.locator("summary").click();
   await has(zd,["本筆依本站隱私原則略去：網址"],"制度救世島");assert.equal(await zd.locator(".bp-wh").count(),1);
   // The archive path in a source note breaks between words or after a slash, never inside 「.pdf」 (it once read 「公報.pd／f」).
   for(const w of [320,360,390,430]){await page.setViewportSize({width:w,height:844});await page.waitForTimeout(100);
    const bad=await page.evaluate(()=>[...document.querySelectorAll(".bp-path")].filter(p=>p.getClientRects().length).filter(p=>{const t=[...p.childNodes].filter(n=>n.nodeType===3).pop()||p.lastChild;const n=t.nodeType===3?t:t.lastChild;const i=n.data.lastIndexOf(".pdf");if(i<0)return false;const top=k=>{const r=document.createRange();r.setStart(n,k);r.setEnd(n,k+1);return r.getClientRects()[0].top};return new Set([i,i+1,i+2,i+3].map(top)).size>1}).map(p=>p.textContent));
    assert.deepEqual(bad,[],"source paths keep 「.pdf」 on one line at "+w+"px")}
   await page.setViewportSize({width:390,height:844});
   // 影音與公投: seven CEC recordings linked (not embedded), the referendum statement and its basis
   assert.ok((await page.locator(".toc").innerText()).includes("影音與公投"));assert.equal(await page.locator('.toc a[href="#media"]').count(),1);
   assert.ok((await page.locator(".lede-ref").innerText()).includes("同日未舉行全國性公民投票。"));
   const vids=page.locator('#media a[href^="https://www.youtube.com/watch?v="]');
   assert.equal(await vids.count(),7,"seven recordings");
   assert.ok(await vids.evaluateAll(a=>a.every(x=>x.firstChild.textContent==="觀看錄影（中選會 YouTube）↗"&&x.querySelector(".sr").textContent.startsWith("：第"))),"link wording; the title follows for screen readers");
   assert.ok(await vids.evaluateAll(a=>a.every(x=>x.target==="_blank"&&x.rel.includes("noopener")&&x.textContent.length>20)),"new tab, titled for screen readers");
   assert.equal(await page.locator("iframe").count(),0,"no embedded video");
   assert.equal(await page.locator("#tv-body .tv").first().locator("time").innerText(),"2023年12月20日（三）19:00");
   const ref=await page.locator("#ref-body").innerText();
   for(const x of ["113年1月13日未舉行全國性公民投票。","公民投票法第23條","八月第四個星期六"])assert.ok(ref.includes(x),"referendum box shows "+x);
   assert.ok((await page.locator("#ref-body a").first().getAttribute("href")).startsWith("https://law.moj.gov.tw/LawClass/LawOldVer.aspx?pcode=D0020050&lnndate=20190621"));
   // The long source links wrap between words (inline-block, so phrase.js splits them) and keep a 40px target.
   assert.ok(await page.locator("#ref-body .ref-links a").evaluateAll(as=>as.length===2&&as.every(a=>a.querySelectorAll(".pw").length>=2&&a.getBoundingClientRect().height>=40&&!a.innerText.includes("\n"))),"referendum source links are split into words and stay full-size targets");
   assert.equal(await page.locator('#ref-body a[href="https://db.cec.gov.tw/static/referendums/list/N.json"]').count(),1);
   for(const x of ["區域立委政見發表會由各直轄市、縣市選舉委員會辦理，本站尚未收錄"])assert.ok((await page.locator("#tv-body").innerText()).includes(x));
   assert.ok((await page.locator("#audio-body").innerText()).startsWith("尚未取得。"));
   const levels=await page.locator("h1,h2,h3,h4,h5,h6").evaluateAll(a=>a.map(h=>+h.tagName[1]));
   assert.ok(levels.every((l,i)=>i===0||l<=levels[i-1]+1),"no skipped heading levels with the panels filled");
   const own=await page.locator(".bp-t, .bul-t, .bul-h, .bp-src, .bp-empty, .bp-note, #media").allInnerTexts();assert.ok(!own.some(t=>SIMPLIFIED.test(t)),"no Simplified characters in the site's own wording");
   await noOverflow(page,"390 panels open");await regionsOk(page,"390 panels open");
   assert.deepEqual(external,[],"no external requests");assert.deepEqual(errors,[],"no page errors");
   await ctx.close()}
  // A county whose bulletin file cannot be fetched
  {const {ctx,page,errors}=await open(390,844,true,PAGE,null,{block:["data/bulletins-2024/regional-01.json"]});
   await page.locator("#d-01-1").waitFor();await page.locator("#d-01-1 > details > summary").click();
   await page.locator("#d-01-1 .bul",{hasText:"本縣市公報資料尚未收錄"}).waitFor();
   assert.equal(await page.locator("#d-01-1 details.bp").count(),0,"no panels without the file");
   assert.ok(await page.locator("#d-01-1 table").isVisible(),"the vote table is still shown");
   assert.deepEqual(errors,[]);await ctx.close()}

  // ---- 320px phone and 1280px desktop: layout, a deep link and the map ----
  {const {ctx,page,errors}=await open(320,640,true,PAGE+"?county=08");
   await page.locator("#pres-tickets .ticket").nth(2).waitFor();
   assert.equal(await page.locator("#reg-county").inputValue(),"08","county from the address");
   assert.equal(await page.locator("#reg-list .dist").count(),2);
   assert.ok((await page.locator("#d-08-1 .dw").innerText()).includes("陳超明")&&(await page.locator("#d-08-1 .dw").innerText()).includes("無推薦政黨"));
   await noOverflow(page,"320");await regionsOk(page,"320");
   // The island inset labels of the map stay legible on a 320px phone (they rendered at about 6px).
   assert.ok(await page.evaluate(()=>{const l=[...document.querySelectorAll(".pm-inset-label")].filter(t=>t.getClientRects().length);return l.length>0&&l.every(t=>parseFloat(getComputedStyle(t).fontSize)*t.getScreenCTM().a>=9)}),"inset labels render at 9px or more");
   for(const d of await page.locator("details").all())await d.evaluate(x=>{x.open=true});
   await noOverflow(page,"320 all open");await regionsOk(page,"320 all open");
   // Bulletin panels filled and open: long prose and archive paths wrap
   await page.locator("#d-08-2 .bul details.bp").first().waitFor({state:"attached"});await page.locator("#pl-bul .bp-nom").first().waitFor({state:"attached"});
   await page.locator("#low-bul .bp-sec").first().waitFor({state:"attached"});await page.locator("#pres-bul .bp-sec").first().waitFor({state:"attached"});
   for(const d of await page.locator("details").all())await d.evaluate(x=>{x.open=true});
   await noOverflow(page,"320 panels open");
   assert.deepEqual(errors,[]);await ctx.close()}
  {const {ctx,page,errors}=await open(1280,900,false);
   await page.locator("#pc-map svg a").nth(21).waitFor();
   await page.locator('#seat-tiles .tile[title^="桃園市第3選舉區"]').click();
   assert.equal(await page.locator("#reg-county").inputValue(),"06","a tile selects its county");
   await page.waitForFunction(()=>document.activeElement&&document.activeElement.id==="d-06-3",null,{timeout:3000});
   await page.waitForFunction(()=>{const r=document.getElementById("d-06-3").getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight},null,{timeout:5000});assert.ok(page.url().includes("reg=06"));
   const [w1,w2]=await page.locator("#key .hc").evaluateAll(a=>a.map(x=>x.getBoundingClientRect().toJSON()));assert.ok(Math.abs(w1.y-w2.y)<1&&w2.x>w1.x+w1.width,"1280: summary cards side by side");
   assert.deepEqual(await page.locator("#pres-tickets img.ph, #key img.ph").evaluateAll(a=>[...new Set(a.map(i=>{const r=i.getBoundingClientRect();return r.width+"x"+r.height}))]),["72x90"],"photos 72×90 on wide screens");
   await page.locator('#pm-views button[data-view="3"]').click();assert.equal(await page.locator('#pm-views button[aria-pressed="true"]').innerText(),"3號得票率");
   await page.locator('#pc-map a[data-code="15"]').click();
   assert.ok(await page.locator("#pc-15").evaluate(r=>r.classList.contains("pc-sel")),"clicking a county highlights its row");
   assert.equal(await page.locator("#pc-map a.pm-sel").getAttribute("data-code"),"15");
   assert.ok((await page.locator("#pc-summary").innerText()).includes("花蓮縣得票最多：3號 侯友宜・趙少康"),"summary of the clicked county");
   assert.equal(await page.locator("#pc-summary a").getAttribute("href"),"results.html?county=15&office=chief");
   // The address follows the three choices (map county, regional list, map view) and a reload shows the same view.
   {const q=new URL(page.url()).searchParams;assert.deepEqual([q.get("county"),q.get("reg"),q.get("map")],["15","06","3"],"the address follows the choices")}
   await page.reload({waitUntil:"networkidle"});await page.locator("#pc-15.pc-sel").waitFor();
   assert.equal(await page.locator("#reg-county").inputValue(),"06","reload: the regional list");
   assert.equal(await page.locator('#pm-views button[aria-pressed="true"]').innerText(),"3號得票率","reload: the map view");
   assert.equal(await page.locator("#pc-map").getAttribute("data-view"),"3");
   assert.ok((await page.locator("#pc-summary").innerText()).includes("花蓮縣"),"reload: the county summary");
   await page.locator("#reg-county").selectOption("15");
   {const q=new URL(page.url()).searchParams;assert.deepEqual([q.get("county"),q.get("reg"),q.get("map")],["15",null,"3"],"reg is dropped when county alone picks it")}
   await page.locator('#pm-views button[data-view="lead"]').click();assert.equal(new URL(page.url()).searchParams.get("map"),null,"the default view leaves the address");
   await noOverflow(page,"1280");await regionsOk(page,"1280");
   const tk=page.locator("#pres-bul details.bp").first();await tk.locator("summary").click();await tk.locator(".bp-sec").first().waitFor();
   const [pw,tw]=await page.evaluate(()=>[document.querySelector("#pres-bul details.bp").getBoundingClientRect().width,document.getElementById("pres-tickets").getBoundingClientRect().width]);assert.ok(Math.abs(pw-tw)<2,"1280: ticket panels sit below the cards at full width ("+pw+" vs "+tw+")");
   await noOverflow(page,"1280 panel open");
   assert.deepEqual(errors,[]);await ctx.close()}

  // ---- Tablet (1024 and 768): cards in a row and stacked blocks line up ----
  for(const w of [1024,768]){const {ctx,page,errors}=await open(w,900,false);
   await page.locator("#tv-body .tv").nth(6).waitFor();await page.locator("#reg-list .dist details").first().waitFor();
   // TV debate cards: the titles in one row start on one line even where a broadcaster name wraps (原住民族電視台 did).
   const rows=await page.locator("#tv-body .tv").evaluateAll(a=>{const m=new Map();for(const c of a){const k=Math.round(c.getBoundingClientRect().top);m.set(k,(m.get(k)||[]).concat(Math.round(c.querySelector(".tv-title").getBoundingClientRect().top)))}return [...m.values()]});
   assert.ok(rows.length>=3&&rows.every(r=>r.every(t=>t===r[0])),w+": TV card titles share a line in each row "+JSON.stringify(rows));
   // An open district card: the candidate table is inset like the heading (it ran into the card's left border and stopped
   // short on the right), and the vote statistics under it take the table's width.
   const d=page.locator("#reg-list .dist").first();await d.locator("details>summary").click();
   const [tb,st,hd]=await d.evaluate(c=>[".cand-table","details>.stats",".dist-h"].map(q=>{const r=c.querySelector(q).getBoundingClientRect();return [Math.round(r.left),Math.round(r.right)]}));
   assert.ok(tb[0]===st[0]&&tb[1]===st[1]&&Math.abs(tb[0]-hd[0])<=1,w+": district table, statistics and heading aligned "+JSON.stringify([tb,st,hd]));
   const [pt,ps]=await page.evaluate(()=>{const t=document.querySelector(".pl-table");return [t,t.parentElement.nextElementSibling].map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right)]})});
   assert.deepEqual(pt,ps,w+": the party-list table and its statistics share one width");
   // The island labels of the map are 10px or more however narrow the map column (they were 7.6px from 740 to 959px).
   assert.ok(await page.evaluate(()=>{const l=[...document.querySelectorAll(".pm-inset-label")];return l.length===2&&l.every(t=>Math.round(parseFloat(getComputedStyle(t).fontSize)*t.getScreenCTM().a*10)>=100)}),w+": inset labels 10px or more");
   // Every gazette list uses one filled bullet however deeply it sits in other lists (nested lists had drawn circles and
   // squares), and a nominee's 學歷 or 經歷 is a list whether it holds one entry or several.
   const openAll=()=>page.evaluate(()=>{for(const e of document.querySelectorAll("details"))e.open=true});
   await openAll();await page.locator("#pl-bul .bp-nom").first().waitFor({state:"attached"});await page.locator("#low-bul .bp-sec").first().waitFor({state:"attached"});
   await page.locator("#reg-list .bul details.bp").first().waitFor({state:"attached"});await openAll();await page.locator("#reg-list .bul .bp-sec").first().waitFor({state:"attached"});
   assert.deepEqual(await page.evaluate(()=>[...new Set([...document.querySelectorAll(".bp-list>li:not(.bp-wh)")].map(li=>getComputedStyle(li).listStyleType))]),["disc"],w+": one bullet shape");
   assert.equal(await page.locator("#pl-bul .bp-dl dd>span:not(.bp-empty)").count(),0,w+": nominee entries are lists");
   await noOverflow(page,w+" all open");
   assert.deepEqual(errors,[]);await ctx.close()}

  // ---- Display mode (scripts/theme.js): the header switch, the footer choice and the map's shades ----
  const tint=(hex,t,base)=>{const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),a=p(hex),b=p(base);return "rgb("+a.map((v,i)=>Math.round(b[i]+(v-b[i])*t)).join(", ")+")"};
  const mode=page=>page.evaluate(()=>[document.documentElement.dataset.theme,document.documentElement.dataset.themeSetting]);
  const shade=(page,code)=>page.locator(`#pc-map a[data-code="${code}"] .pm-county`).evaluate(p=>getComputedStyle(p).fill);
  const steps=page=>page.locator("#pm-legend .pm-step").evaluateAll(a=>a.map(s=>getComputedStyle(s).backgroundColor));
  const DPP="#2e9a5a",DARK_CARD="#1b2225";
  {const {ctx,page,errors,external}=await open(390,844,true);
   await page.locator("#pc-map svg a").nth(21).waitFor();
   assert.deepEqual(await mode(page),["light","auto"],"light by default on a device in light mode");
   const tog=page.locator("header button[data-theme-toggle]");
   assert.equal(await tog.getAttribute("aria-label"),"改為深色顯示（目前淺色，依裝置設定）");
   assert.deepEqual(await page.locator("footer [data-theme-choice] button").allInnerTexts(),["自動","淺色","深色"]);
   await page.locator('#pm-views button[data-view="2"]').click();
   assert.equal(await shade(page,"01"),tint(DPP,.66,"#ffffff"),"light: shades towards white");
   await tog.click();
   assert.deepEqual(await mode(page),["dark","dark"],"the header switch turns the page dark");
   // The map paints again in the same view: the classes start from the dark card colour and the top one is lighter.
   assert.equal(await page.locator('#pm-views button[aria-pressed="true"]').innerText(),"2號得票率","the view is kept");
   assert.equal(await shade(page,"01"),tint(DPP,.66,DARK_CARD),"dark: 臺北市 30–40% from the dark base");
   assert.equal(await shade(page,"21"),tint(DPP,.2,DARK_CARD),"dark: 金門縣 under 20%");
   assert.equal(await shade(page,"04"),tint(DPP,.64,"#ffffff"),"dark: 臺南市 50% and over, lighter than the party colour");
   assert.deepEqual(await steps(page),[tint(DPP,.2,DARK_CARD),tint(DPP,.42,DARK_CARD),tint(DPP,.66,DARK_CARD),tint(DPP,1,DARK_CARD),tint(DPP,.64,"#ffffff")],"the legend follows the map");
   assert.equal(await page.locator(".toc a").first().evaluate(a=>getComputedStyle(a).backgroundColor),"rgb(27, 34, 37)","cards take the dark card colour");
   assert.equal(await page.locator('#pc-map .pm-county').first().evaluate(p=>getComputedStyle(p).stroke),"rgb(27, 34, 37)","county borders take the card colour");
   await page.locator('#pm-views button[data-view="lead"]').click();
   assert.equal(await shade(page,"01"),"rgb(46, 154, 90)","party colours stay the same in dark mode");
   await page.reload({waitUntil:"networkidle"});await page.locator("#pc-map svg a").nth(21).waitFor();
   assert.deepEqual(await mode(page),["dark","dark"],"the choice persists across a reload");
   assert.equal(await page.locator('footer [data-theme-choice] button[aria-pressed="true"]').innerText(),"深色");
   await page.locator('#pm-views button[data-view="2"]').click();assert.equal(await shade(page,"01"),tint(DPP,.66,DARK_CARD),"dark base after the reload");
   await page.locator('footer [data-theme-choice] button[data-value="light"]').click();
   assert.deepEqual(await mode(page),["light","light"]);assert.equal(await shade(page,"01"),tint(DPP,.66,"#ffffff"),"back to the light shades");
   await page.locator('footer [data-theme-choice] button[data-value="auto"]').click();
   assert.deepEqual(await mode(page),["light","auto"]);assert.equal(await page.evaluate(()=>localStorage.getItem("civiclens-theme")),null,"自動 keeps nothing");
   assert.deepEqual(external,[]);assert.deepEqual(errors,[]);await ctx.close()}
  // A device in dark mode: dark from the first paint; the header fits at 320px and nothing overflows with every panel open.
  {const {ctx,page,errors,external}=await open(320,640,true,PAGE,null,{colorScheme:"dark"});
   await page.locator("#pc-map svg a").nth(21).waitFor();
   assert.deepEqual(await mode(page),["dark","auto"],"colorScheme dark resolves to dark");
   assert.equal(await page.locator("header button[data-theme-toggle]").getAttribute("aria-label"),"改為淺色顯示（目前深色，依裝置設定）");
   const hb=await page.locator("header").evaluate(h=>[...h.querySelectorAll("a,strong,button")].map(e=>e.getBoundingClientRect().toJSON()));
   assert.ok(hb.every(r=>r.left>=0&&r.right<=320&&r.height<=44.5),"320: back link, title, database link and switch fit on one line");
   assert.ok(hb.every((r,i)=>hb.slice(i+1).every(o=>r.right<=o.left+.5||o.right<=r.left+.5)),"320: header items do not overlap");
   await page.locator('#pm-views button[data-view="2"]').click();assert.equal(await shade(page,"01"),tint(DPP,.66,DARK_CARD),"dark base on the first paint");
   await noOverflow(page,"320 dark");
   await page.locator("#term11").scrollIntoViewIfNeeded();await page.locator("#t11-chg tbody tr").first().waitFor();
   const openAll=()=>page.evaluate(()=>{for(const d of document.querySelectorAll("details"))d.open=true});
   await openAll();await page.locator("#d-01-1 .bul details.bp").first().waitFor({state:"attached"});await page.locator("#pl-bul .bp-nom").first().waitFor({state:"attached"});
   await page.locator("#low-bul .bp-sec").first().waitFor({state:"attached"});await openAll();await page.locator("#d-01-1 .bul .bp-sec").first().waitFor({state:"attached"});
   await noOverflow(page,"320 dark, panels open");
   assert.deepEqual(external,[]);assert.deepEqual(errors,[]);await ctx.close()}

  // ---- Deep links from the results page: ?county=09#president (縣市長) and ?county=09#regional (議員) ----
  for(const [w,h,mobile] of [[390,844,true],[768,1024,true],[1280,900,false]]){
   const {ctx,page,errors}=await open(w,h,mobile,PAGE+"?county=09#president",null,{reducedMotion:"reduce"});
   await page.locator("#pc-09.pc-sel").waitFor();
   assert.equal(await page.locator("#pc-rows tr.pc-sel").count(),1,w+": one county row selected");
   {await page.locator(".ind-grid>section").nth(1).waitFor({state:"attached"});const [a,b]=await page.locator(".ind-grid>section").evaluateAll(x=>x.map(e=>e.getBoundingClientRect().toJSON()));assert.ok(w<960?b.top>=a.bottom-1:Math.abs(a.top-b.top)<1&&b.left>a.right,w+": indigenous tables stack below 960px and sit side by side above")}
   assert.equal(await page.locator("#pc-map a.pm-sel").getAttribute("data-code"),"09",w+": 彰化縣 outlined on the map");
   assert.ok(await inView(page,"#pc-09"),w+": the 彰化縣 row is in view");
   assert.ok(await inView(page,"#pc-summary"),w+": the county summary is in view");
   const sum=await page.locator("#pc-summary").innerText();
   for(const s of ["彰化縣","2號 賴清德・蕭美琴","民主進步黨","38.11%","282,514","72.41%"])assert.ok(sum.includes(s),w+": summary shows "+s);
   assert.equal(await page.locator("#pc-summary a").getAttribute("href"),"results.html?county=09&office=chief");
   assert.equal(await page.locator("#pc-summary a").innerText(),"115年彰化縣長選舉結果 →");
   assert.equal(await page.evaluate(()=>document.activeElement===document.body),true,w+": focus is not moved");
   assert.ok(page.url().endsWith("?county=09#president"),w+": the address keeps its fragment");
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

  // ---- Photos: all or nothing per group ----
  {const {ctx,page,errors}=await open(390,844,true,PAGE,null,{block:["data/people-2024-photos.json"]});
   await page.locator("#pres-tickets .ticket").nth(2).waitFor();
   assert.equal(await page.locator("main img").count(),0,"no photos without the photo data");
   assert.deepEqual(await page.locator("#comp-seats .pcard-cn").allInnerTexts(),["朱立倫","賴清德","柯文哲"],"chairs still named");
   assert.ok(await page.locator("#ph-credits").isHidden(),"no credits without photos");
   await noOverflow(page,"390 no photos");assert.deepEqual(errors,[]);await ctx.close()}
  {const {ctx,page,errors}=await open(390,844,true,PAGE,{"data/people-2024-photos.json":j=>{j.photos=j.photos.filter(x=>x.person!=="趙少康")}});
   await page.locator("#pres-tickets .ticket").nth(2).waitFor();
   assert.equal(await page.locator("#pres-tickets img, #key img").count(),0,"one missing ticket photo removes all six and the hero's");
   assert.equal(await page.locator("#comp-seats img.ph").count(),3,"chair photos are a separate group");
   assert.deepEqual(await page.locator("#ph-list li b").allTextContents(),["朱立倫","賴清德","柯文哲"],"credits list only the photos shown");
   assert.deepEqual(errors,[]);await ctx.close()}
  {const {ctx,page,errors}=await open(390,844,true,PAGE,{"data/people-2024-photos.json":j=>{j.photos=j.photos.filter(x=>x.person!=="朱立倫")}});
   await page.locator("#pres-tickets .ticket").nth(2).waitFor();
   assert.equal(await page.locator("#pres-tickets img").count(),6);assert.equal(await page.locator("#comp-seats img").count(),0,"one missing chair photo removes all three");
   assert.equal(await page.locator("#ph-list li").count(),6);assert.deepEqual(errors,[]);await ctx.close()}
  // ---- An allocation that does not match the official seats is not explained ----
  {const {ctx,page,errors}=await open(390,844,true,PAGE,d=>{const p=d.legislators.party_list.parties,dpp=p.find(x=>x.party==="民主進步黨"),tpp=p.find(x=>x.party==="台灣民眾黨");dpp.votes-=400000;tpp.votes+=400000});
   await page.locator("#pres-tickets .ticket").nth(2).waitFor();
   assert.ok(await page.locator("#pl-alloc").isHidden(),"explanation hidden when the computed seats differ");
   assert.equal(await page.locator("#pl-rows tr").count(),16,"the official table is still shown");
   assert.deepEqual(errors,[]);await ctx.close()}

  // ---- Desktop: an open district card spans both columns, and the summary clicked stays where it was ----
  {const {ctx,page,errors}=await open(1280,900,false,PAGE.replace(/#.*$/,"")+"?county=01#regional");
   const s=page.locator("#d-01-2 > details > summary");await s.scrollIntoViewIfNeeded();
   const top0=await s.evaluate(e=>e.getBoundingClientRect().top),w0=await page.locator("#d-01-2").evaluate(e=>e.getBoundingClientRect().width);
   await s.click();await page.waitForTimeout(200);
   const top1=await s.evaluate(e=>e.getBoundingClientRect().top),w1=await page.locator("#d-01-2").evaluate(e=>e.getBoundingClientRect().width),full=await page.locator("#reg-list .dists").first().evaluate(e=>e.getBoundingClientRect().width);
   assert.ok(Math.abs(w1-full)<2&&w1>w0*1.8,"1280: the open card spans both columns ("+w0+" -> "+w1+" of "+full+")");
   assert.ok(Math.abs(top1-top0)<3,"1280: the clicked summary stays in place ("+top0+" -> "+top1+")");
   await s.click();await page.waitForTimeout(200);assert.ok(Math.abs(await page.locator("#d-01-2").evaluate(e=>e.getBoundingClientRect().width)-w0)<2,"closing restores the column");
   await noOverflow(page,"1280 open district");assert.deepEqual(errors,[]);await ctx.close()}
  // ---- 第11屆立法委員現況: loaded near the window or once the browser is idle (V0.1.161); seats now, changes since the election, sitting legislators elected
  // in 2026, the law and by-elections (none announced) ----
  for(const [w,h,mobile] of [[320,640,true],[1280,900,false]]){
   const {ctx,page,errors,external}=await open(w,h,mobile);
   await page.locator("#pres-tickets .ticket").nth(2).waitFor();
   assert.equal(await page.locator('.toc a[href="#term11"]').innerText(),"立委現況","chip in the page navigation");
   const T=await page.evaluate(()=>fetch("data/term11-status.json").then(r=>r.json()));
   await page.locator("#term11").scrollIntoViewIfNeeded();await page.locator("#t11-src .src-list").waitFor({state:"attached"});
   assert.ok(!(await page.locator("#term11").evaluate(e=>e.classList.contains("t11-wait"))),"reserved height released");
   const sec=page.locator("#term11"),flat=t=>t.replace(/\s+/g," ").trim(),txt=flat(await sec.innerText());
   // 1. Seats now against the 2024 result
   assert.equal(await page.locator("#t11-now .t11-lead").innerText(),"依立法院資料（2026年12月1日取得），第11屆立法委員現有 113 席，各政黨席次與113年選舉結果相同。");
   const cells=loc=>loc.evaluateAll(rs=>rs.map(r=>[...r.cells].map(c=>c.textContent.replace(/\s+/g," ").trim())));
   assert.deepEqual(await cells(page.locator("#t11-now tbody tr")),[["中國國民黨","52","52"],["民主進步黨","51","51"],["台灣民眾黨","8","8"],["無黨籍","2","2"]],"party rows: 113年當選 and 現有");
   assert.deepEqual(await cells(page.locator("#t11-now tfoot tr")),[["合計","113","113"]]);
   assert.deepEqual(await page.locator("#t11-now thead th").allInnerTexts(),["政黨","113年當選","現有"]);
   // 2. Changes, in date order, each linked to the member's 立法院 page; checked as party-list seats from the same party
   const rows=page.locator("#t11-chg tbody tr");assert.equal(await rows.count(),20,"20 changes");
   const dates=await page.locator("#t11-chg tbody time").evaluateAll(a=>a.map(t=>t.dateTime));
   assert.deepEqual(dates,[...dates].sort(),"changes in date order");assert.deepEqual(dates,T.changes.map(c=>c.date));
   const rc=await cells(rows);
   assert.deepEqual(rc[0],["2024年2月2日","離職（辭職）","游錫堃 ↗（立法院委員資訊）民主進步黨"]);
   assert.deepEqual(rc[1],["2024年2月19日","遞補","王正旭 ↗（立法院委員資訊）民主進步黨"]);
   assert.deepEqual(rc[18],["2026年4月13日","離職（開除黨籍）","李貞秀 ↗（立法院委員資訊）台灣民眾黨"]);
   assert.deepEqual(rc[19],["2026年4月22日","遞補","許忠信 ↗（立法院委員資訊）台灣民眾黨"]);
   assert.deepEqual(await page.locator("#t11-chg tbody a").evaluateAll(a=>a.map(x=>x.getAttribute("href"))),T.changes.map(c=>c.page),"each change links to the 立法院 page");
   const intro=flat(await page.locator("#t11-chg > p").first().innerText());
   for(const s of ["離職 10 人次、遞補 10 人次","民主進步黨離職 2、遞補 2","台灣民眾黨離職 8、遞補 8","以上均為全國不分區及僑居國外國民立委，離職者之缺額均由同一政黨登記之候選人名單遞補。","區域及原住民立委 79 席未有離職或遞補。"])assert.ok(intro.includes(s),"changes: "+s);
   const plLaw=page.locator("#t11-chg p.note");assert.ok((await plLaw.innerText()).includes("「"+T.law.party_list+"」"),"party-list rule quoted");
   assert.equal(await plLaw.locator("a").getAttribute("href"),T.law.url);
   // 3. Sitting legislators the CEC marks as elected in 2026
   assert.equal(await page.locator("#t11-26-h").innerText(),"當選115年直轄市長、縣市長之現任立委");
   const r26=page.locator("#t11-26 tbody tr");assert.equal(await r26.count(),8,"8 sitting legislators elected");
   assert.deepEqual((await cells(r26))[0],["何欣純 ↗（立法院委員資訊）民主進步黨","臺中市第7選舉區","臺中市長","開票結果 ↗：臺中市長選舉"]);
   assert.equal(await r26.first().locator("td a").getAttribute("href"),"https://vote.cec.gov.tw/2026-local/zh-TW/TC/66000000000000000.html","中選會計票網站 link");
   assert.equal(await r26.first().locator("th a").getAttribute("href"),T.elected_2026[0].ly_page);
   assert.deepEqual(await r26.locator("td:nth-child(3)").allInnerTexts(),T.elected_2026.map(e=>e.office));
   const law=page.locator("#t11-26 > p",{hasText:"如其立委職務出缺"});
   assert.equal(flat(await law.innerText()),"如其立委職務出缺，依公職人員選舉罷免法第73條 ↗，區域及原住民立委應於出缺之日起三個月內完成補選投票；但所遺任期不足一年時，不予補選。補選日期以中選會公告為準，本站將於公告後更新。");
   assert.equal(await law.locator("a").getAttribute("href"),"https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=D0020010&flno=73","law link");
   assert.equal(await page.locator("#t11-26 .t11-by").innerText(),"中選會尚未公告補選。");
   assert.ok(txt.includes("當選依中選會計票網站之當選標示（2026年11月29日 00:21）；正式當選以中選會審定公告為準。"));
   assert.ok(!/預計|已出缺|補選日期為/.test(txt),"no predicted date or claimed vacancy");
   // 4. Notice and sources
   assert.ok(txt.includes(T.notice),"notice");
   assert.equal(await page.locator('#t11-src a[href="https://data.ly.gov.tw/"]').count(),1,"立法院資料開放平臺");
   const srcs=await page.locator("#t11-src .src-list a").evaluateAll(a=>a.map(x=>x.getAttribute("href")));
   for(const e of T.elected_2026)assert.ok(srcs.includes(e.source),"source list has "+e.source);
   assert.ok(!SIMPLIFIED.test(txt),"no simplified characters");
   await noOverflow(page,w+" term11");await regionsOk(page,w+" term11");
   assert.equal(await page.locator("#term11 .result-table-wrap[role=region]").count(),0,w+": the section's tables fit without scrolling");
   for(const d of await page.locator("#term11 details").all())await d.evaluate(x=>{x.open=true});
   await noOverflow(page,w+" term11 open");
   assert.deepEqual(external,[]);assert.deepEqual(errors,[]);await ctx.close()}
  // A deep link to the section loads it at once.
  {const {ctx,page,errors}=await open(390,844,true,PAGE+"#term11",null,{reducedMotion:"reduce"});
   await page.locator("#t11-chg tbody tr").nth(19).waitFor();
   assert.ok(Math.abs(await page.locator("#term11").evaluate(e=>e.getBoundingClientRect().top))<12,"#term11 at the top of the window");
   assert.deepEqual(errors,[]);await ctx.close()}
  // Figures that differ from the 2024 result are stated; announced by-elections are listed; data that fail the checks are not shown.
  {const {ctx,page,errors}=await open(390,844,true,PAGE+"#term11",{"data/term11-status.json":t=>{const k=t.current.by_party.find(r=>r.party==="中國國民黨");k.seats-=1;t.current.total-=1;
    t.by_elections=[{district:"臺中市第7選舉區",date:"2027-03-06",source:"https://www.cec.gov.tw/"}]}});
   await page.locator("#t11-chg tbody tr").first().waitFor();
   assert.equal(await page.locator("#t11-now .t11-lead").innerText(),"依立法院資料（2026年12月1日取得），第11屆立法委員現有 112 席（113年選出 113 席），各政黨席次與113年選舉結果不同：中國國民黨現有 51 席（113年當選 52 席）。");
   assert.equal(await page.locator("#t11-26 .t11-by-list li").innerText(),"臺中市第7選舉區：2027年3月6日 投票（中選會公告 ↗）");
   assert.equal(await page.locator("#t11-26 .t11-by").innerText(),"中選會已公告之補選：");
   assert.deepEqual(errors,[]);await ctx.close()}
  {const {ctx,page,errors}=await open(390,844,true,PAGE+"#term11",{"data/term11-status.json":t=>{t.changes[0].page="https://example.com/"}});
   await page.locator("#t11-body .t11-st",{hasText:"檢核未通過"}).waitFor();
   assert.equal(await page.locator("#term11 table").count(),0,"nothing from data that fail the checks");
   assert.ok(!(await page.locator("#term11").evaluate(e=>e.classList.contains("t11-wait"))));
   assert.deepEqual(errors,[]);await ctx.close()}
  // ---- Figures that do not add up are not shown ----
  {const {ctx,page}=await open(390,844,true,PAGE,d=>{d.president.national.tickets[1].votes+=1});
   await page.locator("#status.warn").waitFor();
   assert.ok((await page.locator("#status").innerText()).includes("資料檢核未通過"));
   assert.equal(await page.locator("#pres-tickets .ticket").count(),0,"nothing rendered from data that fails the checks");
   assert.equal(await page.locator("#key .hc").count(),0);assert.equal(await page.locator("main img").count(),0);assert.ok(await page.locator("#pl-alloc").isHidden());
   assert.ok(!(await page.locator("main").getAttribute("class")||"").includes("loading"),"reserved heights released on failure");
   await ctx.close()}
  // ---- Forced colours: party swatches and the seat bar keep their colours (they key the coloured figures) ----
  {const {ctx,page}=await open(390,844,true,PAGE,null,{forcedColors:"active"});await page.locator("#pres-tickets .ticket").first().waitFor();
   const n=await page.locator(".sw,.hc-bar>span").evaluateAll(es=>new Set(es.filter(e=>e.offsetParent).map(e=>getComputedStyle(e).backgroundColor)).size);
   assert.ok(n>=3,"swatches keep distinct colours in forced colours");
   // The ticket vote bars and seat tiles are party-coloured figures too; the share bars are redrawn in system colours.
   assert.ok((await page.locator(".tk-bar span").evaluateAll(es=>new Set(es.map(e=>getComputedStyle(e).backgroundColor)).size))>=3,"ticket bars keep their colours");
   assert.ok((await page.locator(".tile").evaluateAll(es=>new Set(es.map(e=>getComputedStyle(e).backgroundColor)).size))>=3,"seat tiles keep their colours");
   assert.ok((await page.locator("td.share").evaluateAll(es=>es.every(e=>/^linear-gradient.*linear-gradient/.test(getComputedStyle(e).backgroundImage)))),"share bars are drawn in forced colours");
   await ctx.close()}
  // V0.1.167: in the party vote table every cell of a column is laid out alike (share and seats on separate lines below
  // 540px, side by side above); the 立委現況 section's reserved height matches its rendered height; the marking time
  // keeps date and time together; source addresses keep their last characters together; a failed load says 未能載入.
  for(const [w,stacked] of [[430,true],[480,true],[600,false]]){const ctx=await browser.newContext({viewport:{width:w,height:900}}),page=await ctx.newPage();await page.route("**/*",r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
   await page.goto(PAGE,{waitUntil:"networkidle"});await page.waitForFunction(()=>!document.getElementById("term11").classList.contains("t11-wait")&&document.querySelectorAll("#term11 table").length>0,null,{timeout:15000});
   const lay=await page.evaluate(()=>[...document.querySelectorAll("#pv-rows .pv-s")].map(s=>[...s.children].filter(c=>c.getClientRects().length&&c.textContent.trim())).filter(k=>k.length>1).map(k=>k.some(c=>Math.abs(c.getBoundingClientRect().top-k[0].getBoundingClientRect().top)>3)));
   assert.ok(lay.length>=10&&lay.every(x=>x===stacked),w+"px: share and seats "+(stacked?"on separate lines":"side by side")+" in every cell: "+lay);
   const r=await page.evaluate(()=>{const t=document.getElementById("term11"),h=t.getBoundingClientRect().height;t.classList.add("t11-wait");const m=parseFloat(getComputedStyle(t).minHeight);t.classList.remove("t11-wait");return [h,m]});
   // The heights were measured with this container's CJK font (WenQuanYi Zen Hei); CI and readers' browsers have other fonts
   // and other line heights (CI: 2988 against 3167px at 430px), so there the reservation is only required to be close.
   assert.ok(Math.abs(r[0]-r[1])<(process.env.CI?r[0]*0.1:1),w+"px: 立委現況 reserved "+r[1]+"px, rendered "+r[0]+"px");
   if(w===430){assert.ok((await page.locator("#term11 .note .nw").allTextContents()).some(t=>/^\d{4}年\d{1,2}月\d{1,2}日 \d\d:\d\d$/.test(t)),"marking date and time kept together");
    const tails=await page.locator("#src-list a").evaluateAll(a=>a.map(x=>[x.textContent===x.getAttribute("href"),x.lastElementChild?.className,x.lastElementChild?.textContent.length]));
    assert.ok(tails.length>40&&tails.every(([same,c,n])=>same&&c==="nw"&&n===6),"source addresses: text is the address, last six characters kept together")}
   await ctx.close()}
  {const ctx=await browser.newContext({viewport:{width:1280,height:900}}),page=await ctx.newPage();await page.route("**/*",r=>{const u=r.request().url();if(/\/data\/term11-status\.json/.test(u))return r.fulfill({status:500,body:""});return u.startsWith(BASE)?r.continue():r.abort()});
   await page.goto(PAGE,{waitUntil:"networkidle"});await page.locator("#t11-body").getByText("立委現況資料未能載入；請重新整理。",{exact:true}).waitFor({timeout:15000});
   assert.ok(!(await page.locator("#term11").evaluate(e=>e.classList.contains("t11-wait"))),"reserved height released on failure");
   await ctx.close()}
  // Printing (V0.1.161): the 立委現況 section loads once the browser is idle, so a page printed from the top includes it
  // instead of its reserved blank (it had printed 「讀取資料…」 and a blank page); reserved heights do not print.
  {const ctx=await browser.newContext({viewport:{width:1280,height:900}}),page=await ctx.newPage();await page.route("**/*",r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
   await page.goto(PAGE,{waitUntil:"networkidle"});await page.waitForFunction(()=>!document.getElementById("term11").classList.contains("t11-wait")&&document.querySelectorAll("#term11 table").length>0,null,{timeout:15000});
   assert.equal(await page.evaluate(()=>Math.round(scrollY)),0,"loaded without scrolling");
   await page.evaluate(()=>{document.getElementById("main").classList.add("loading");document.getElementById("term11").classList.add("t11-wait")});await page.emulateMedia({media:"print"});
   assert.deepEqual(await page.evaluate(()=>[getComputedStyle(document.getElementById("term11")).minHeight,getComputedStyle(document.querySelector(".pc-side")).minHeight]),["0px","0px"],"reserved heights do not print");
   // A table's 合計 row prints once, at its end, not again at the foot of each page the table runs onto (on a page holding
   // only the header it read as a total of nothing); short tables stay on one page; the contents list is left off (V0.1.170).
   assert.deepEqual(await page.evaluate(()=>[[...document.querySelectorAll("tfoot")].every(f=>getComputedStyle(f).display==="table-row-group"),getComputedStyle(document.querySelector(".comp-table")).breakInside,getComputedStyle(document.querySelector(".t11-seats")).breakInside,getComputedStyle(document.querySelector(".toc")).display]),[true,"avoid","avoid","none"],"totals print once; short tables are kept whole; no contents list on paper");
   await ctx.close()}
  console.log("history smoke ok");
 }catch(e){console.error(e);process.exitCode=1}finally{await browser.close()}
})();
