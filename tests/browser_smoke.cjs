// Local static-site smoke test. External requests are blocked intentionally.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||"/usr/bin/google-chrome",headless:true,args:["--no-sandbox"]});
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await ctx.newPage(),errors=[],requests=[];
 page.on("pageerror",e=>{errors.push(String(e));console.error("pageerror",String(e))});
 page.on("console",m=>{if(m.type()==="error"&&!m.text().includes("Failed to load resource"))console.log("browser console",m.text())});
 page.on("request",r=>requests.push(r.url()));
 await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
 try{
  await page.goto("http://127.0.0.1:8765/?county=01&office=council&district=1",{waitUntil:"networkidle"});
  await page.locator(".person-row").first().waitFor();
  if(Date.now()>=Date.parse("2026-11-28T16:00:00+08:00")){await page.locator(".seat-block").waitFor();assert.ok((await page.locator(".seat-block").innerText()).includes("本選區當選 12 席"),"district seat block in the candidate list");await page.locator(".person-row .person-result").first().waitFor();assert.equal(await page.locator(".person-row .elected-tag").count(),12,"Taipei council district 1 shows its 12 CEC-marked winners");assert.equal(await page.locator(".person-row .person-result").count(),20,"every candidate shows the official vote count")}
  assert.equal(await page.locator(".person-open .person-chev").count(),await page.locator(".person-row").count(),"expand control uses a chevron");
  {const fold=page.locator("#district-options .district-fold");assert.equal(await fold.count(),1,"phone folds the district buttons");assert.equal(await fold.evaluate(d=>d.open),false);assert.ok((await fold.locator("summary").innerText()).includes("第1選舉區"));
   await fold.locator("summary").click();await fold.locator(".district-grid button",{hasText:"第2選舉區"}).click();await page.locator("#district-options .district-fold summary",{hasText:"第2選舉區"}).waitFor();
   assert.equal(await page.locator("#district-options .district-fold").evaluate(d=>d.open),false,"fold closes after a pick");await page.locator(".person-row").first().waitFor();
   await page.goto("http://127.0.0.1:8765/?county=01&office=council&district=1",{waitUntil:"networkidle"});await page.locator(".person-row").first().waitFor()}
  assert.equal(requests.filter(u=>/chief-policy-sources|policy-review-baseline|reviewed-policy-pilot|historical-review/.test(u)).length,0,"chief-only data requested on council page");
  await page.goto("http://127.0.0.1:8765/?county=05&office=chief&candidate=05-chief-4",{waitUntil:"networkidle"});
  await page.locator("#person-05-chief-4").waitFor();
  const row=page.locator("#person-05-chief-4");
  if(await row.locator(".profile-fields").count()===0)await row.locator(".person-open").click();
  await row.getByText("城市安全：詐騙減少80%",{exact:true}).waitFor();
  await row.locator(".person-close").click();assert.equal(await page.locator("#person-05-chief-4 .person-open").getAttribute("aria-expanded"),"false","collapse control at the end of a profile");
  await page.locator("#person-05-chief-1 .person-toggle").click();
  await page.locator("#person-05-chief-4 .person-toggle").click();
  await page.locator('[data-view="compare"]').click();
  if(Date.now()>=Date.parse("2026-11-28T16:00:00+08:00")){await page.locator(".compare-chip .person-result").first().waitFor();assert.equal(await page.locator(".compare-chip .person-result").count(),2,"compare chips show official votes");assert.equal(await page.locator(".compare-chip .elected-tag").count(),0,"neither compared candidate is marked elected");assert.ok((await page.locator(".compare-chip").first().innerText()).includes("7,245 票")&&(await page.locator(".compare-chip").first().innerText()).includes("0.49%"),"compare chip vote count and share")}
  await page.locator('select[aria-label="政策主題"]').selectOption("治理與安全");
  await page.locator(".topic-comparison").getByText("城市安全：詐騙減少80%",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=09&office=chief&candidate=09-chief-2",{waitUntil:"networkidle"});
  const z=page.locator("#person-09-chief-2");await z.waitFor();if(await z.locator(".profile-fields").count()===0)await z.locator(".person-open").click();await z.getByText(/^育兒加碼再支持：「558 育兒專案」/).waitFor();await z.locator(".bp-intro").first().waitFor();
  await page.goto("http://127.0.0.1:8765/?county=13&office=chief&candidate=13-chief-1",{waitUntil:"networkidle"});
  const pt=page.locator("#person-13-chief-1");await pt.waitFor();if(await pt.locator(".profile-fields").count()===0)await pt.locator(".person-open").click();await pt.getByText("增設公共及準公共托嬰中心；0至18歲每月5,000元成長津貼，補助0至6歲門、急診部分負擔。",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=22&office=council&district=2&candidate=22-council-2-3",{waitUntil:"networkidle"});
  const lc=page.locator("#person-22-council-2-3");await lc.waitFor();if(await lc.locator(".profile-fields").count()===0)await lc.locator(".person-open").click();await lc.getByText("建設看得到--重大工程每季公開進度，議會一路追到底。",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/gazettes.html?county=17&office=chief",{waitUntil:"networkidle"});
  console.log("reader status",await page.locator("#status").textContent());
  await page.locator("#original").waitFor({timeout:10000});
  assert.ok(await page.evaluate(()=>{const st=document.getElementById("status"),h=document.querySelector("p.h24");return !!(h&&st.compareDocumentPosition(h)&Node.DOCUMENT_POSITION_FOLLOWING)&&h.querySelector("a").textContent==="113年（2024）總統副總統及立法委員選舉公報 →"}),"the 2024 link follows the reader status, so the status is not read as its caption");
  assert.ok(await page.locator("p.h24 a wbr").count()===0&&await page.locator("p.h24 a > span > .pw").count()===3,"the 2024 link breaks only between its three phrases, without <wbr>, which would add spaces to its name");
  assert.equal(await page.locator("#county").inputValue(),"17");
  assert.equal(decodeURIComponent(await page.locator("#original").getAttribute("href")),"https://bulletin.cec.gov.tw/01選舉公報/04縣市長/115年/澎湖縣縣長.pdf");
  // Whenever the reader does not embed the PDF (a narrow screen, or a browser without a PDF viewer at any width), 「開啟原始 PDF」 is the primary action.
  for(const width of [390,1280]){await page.setViewportSize({width,height:844});await page.goto("http://127.0.0.1:8765/gazettes.html?county=17&office=chief",{waitUntil:"networkidle"});await page.locator("#original").waitFor();
   assert.ok(await page.evaluate(()=>document.getElementById("original").classList.contains("primary")===(navigator.pdfViewerEnabled===false||innerWidth<700)&&document.getElementById("pdf-hint").hidden===!document.getElementById("original").classList.contains("primary")),"the primary style follows the same decision as the phone hint at "+width+"px")}
  // The status names the gazette, since a 縣市 change replaces it without a word otherwise; a 縣市 change keeps the 職務 the new
  // 縣市 has; an address that cannot be followed says what is shown instead. The frame's load event cannot tell a PDF from
  // an error page, so nothing is announced as loaded (V0.1.162).
  {const gx=await browser.newContext({viewport:{width:1280,height:844}});await gx.addInitScript(()=>Object.defineProperty(Navigator.prototype,"pdfViewerEnabled",{get:()=>true}));const gp=await gx.newPage();await gp.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:8765/")?r.continue():r.abort());
   await gp.goto("http://127.0.0.1:8765/gazettes.html?county=01&office=council",{waitUntil:"networkidle"});await gp.locator("#county:not([disabled])").waitFor();
   assert.equal(await gp.locator("#status").textContent(),"臺北市市議員・第1選舉區：官方 PDF；若畫面空白或無法翻頁，請開啟原始 PDF。");
   const at=()=>gp.evaluate(()=>["county","office"].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return [r.left,r.width]}));const before=await at();
   await gp.selectOption("#county","13");assert.equal(await gp.locator("#office").inputValue(),"council","a 縣市 change keeps 議員");assert.match(await gp.locator("#status").textContent(),/^屏東縣縣議員・第1選舉區：/);
   await gp.selectOption("#office","chief");assert.deepEqual(await at(),before,"the menus stay in place when the document menu goes");
   await gp.goto("http://127.0.0.1:8765/gazettes.html?county=13&office=town-chief",{waitUntil:"networkidle"});await gp.locator("#county:not([disabled])").waitFor();
   await gp.selectOption("#county","01");assert.equal(await gp.locator("#office").inputValue(),"chief");assert.match(await gp.locator("#status").textContent(),/^臺北市無鄉鎮市長選舉，改顯示市長公報。臺北市市長：官方 PDF；/);
   await gp.goto("http://127.0.0.1:8765/gazettes.html?county=99",{waitUntil:"networkidle"});await gp.locator("#county:not([disabled])").waitFor();assert.match(await gp.locator("#status").textContent(),/^網址所指定之縣市代碼無法辨識，改顯示臺北市。臺北市市長：/);
   await gx.close()}
  await page.setViewportSize({width:390,height:844});
  await page.goto("http://127.0.0.1:8765/?county=01&office=chief&candidate=01-chief-5",{waitUntil:"networkidle"});
  const jwa=page.locator("#person-01-chief-5");await jwa.waitFor();if(await jwa.locator(".profile-fields").count()===0)await jwa.locator(".person-open").click();
  await jwa.getByText("提供1萬戶婚育居住資源",{exact:true}).waitFor();
  assert.equal(await jwa.locator(".bp-heading",{hasText:"安心守護 生命的每一個階段"}).count(),1);
  await page.locator("#person-01-chief-3 .person-toggle").click();await page.locator("#person-01-chief-5 .person-toggle").click();
  await page.locator('[data-view="compare"]').click();
  await page.locator('select[aria-label="政策主題"]').selectOption("交通");
  await page.locator(".topic-comparison").getByText("人本交通，目標通學區零死亡",{exact:true}).waitFor();
  await page.locator(".topic-comparison").getByText("建構捷運站周邊300公尺舒適步行圈",{exact:true}).waitFor();
  assert.ok(/^交通（\d 人提及）$/.test(await page.locator('select[aria-label="政策主題"] option[value="交通"]').textContent()),"topic options show how many compared candidates mention the topic");
  assert.equal(await page.locator("details.compare-fold").count(),2);assert.equal(await page.locator("details.compare-fold[open]").count(),0,"phone compare keeps full platforms folded");
  assert.equal(await page.locator("details.compare-fold > summary",{hasText:"沈伯洋"}).locator(".compare-count").textContent(),"全文 36 項");
  assert.equal(await page.getByText(/選擇性摘要；學經歷/).count(),0,"stale compare footnote removed");
  await page.locator("#person-01-chief-3 .person-toggle").click().catch(()=>{});
  await page.goto("http://127.0.0.1:8765/?county=01&office=council&district=1&candidate=01-council-1-1",{waitUntil:"networkidle"});
  const pr=page.locator("#person-01-council-1-1");await pr.waitFor();if(await pr.locator(".profile-fields").count()===0)await pr.locator(".person-open").click();
  await pr.getByText("111年參選：臺北市議員第1選舉區（5號，中國國民黨，時為現任）",{exact:true}).waitFor();
  await pr.locator(".prior-result.seps",{hasText:"得票 18,450（6.70%）"}).waitFor();assert.deepEqual(await pr.locator(".prior-result.seps>span").allTextContents(),["得票 18,450（6.70%）","當選"],"previous run: votes, then outcome, as a .seps row");
  assert.equal(await pr.locator(".bp-heading, .bp-group").count(),0,"excluded low-resolution transcription must fall back to the reviewed summary");
  await page.goto("http://127.0.0.1:8765/?county=01&office=council&district=2&candidate=01-council-2-8",{waitUntil:"networkidle"});
  const kjy=page.locator("#person-01-council-2-8");await kjy.waitFor();if(await kjy.locator(".profile-fields").count()===0)await kjy.locator(".person-open").click();
  await kjy.locator(".bp-heading",{hasText:"敬老尊老｜打造健康宜居城市"}).waitFor();
  await kjy.getByText("敬老卡點數跨月累積，健康使用再加碼，用於醫療、健檢、運動，回饋更多",{exact:true}).waitFor();
  await page.locator("#person-01-council-2-8 .person-toggle").click();await page.locator("#person-01-council-2-4 .person-toggle").click();
  await page.locator('[data-view="compare"]').click();
  await page.locator('select[aria-label="政策主題"]').selectOption("醫療與健康");
  await page.locator(".topic-comparison").getByText("敬老卡點數跨月累積，健康使用再加碼，用於醫療、健檢、運動，回饋更多",{exact:true}).waitFor();
  await page.locator(".topic-comparison").getByText(/^長輩更健康：/).first().waitFor();
  await page.goto("http://127.0.0.1:8765/?county=01&office=council&district=2&candidate=01-council-2-4",{waitUntil:"networkidle"});
  const cyx=page.locator("#person-01-council-2-4");await cyx.waitFor();if(await cyx.locator(".profile-fields").count()===0)await cyx.locator(".person-open").click();
  await cyx.getByText(/公報原圖解析度低/).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=02&office=council&district=9&candidate=02-council-9-7",{waitUntil:"networkidle"});
  const cny=page.locator("#person-02-council-9-7");await cny.waitFor();if(await cny.locator(".profile-fields").count()===0)await cny.locator(".person-open").click();
  await cny.locator(".bp-heading",{hasText:"顧台灣"}).waitFor();
  await cny.getByText("建立72小時基本醫療持續運作機制",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=02&office=council&district=6&candidate=02-council-6-3",{waitUntil:"networkidle"});
  const cjd=page.locator("#person-02-council-6-3");await cjd.waitFor();if(await cjd.locator(".profile-fields").count()===0)await cjd.locator(".person-open").click();
  await cjd.locator(".bp-intro",{hasText:"手機（號碼略）專線24小時服務"}).waitFor();
  assert.equal(await cjd.getByText(/0936/).count(),0,"personal phone numbers must not be shown");
  await page.goto("http://127.0.0.1:8765/?county=03&office=council&district=17&candidate=03-council-17-1",{waitUntil:"networkidle"});
  const lxh=page.locator("#person-03-council-17-1");await lxh.waitFor();if(await lxh.locator(".profile-fields").count()===0)await lxh.locator(".person-open").click();
  await lxh.locator(".bp-heading",{hasText:"秀惠五支箭 把族人權益寫進制度"}).waitFor();
  await lxh.getByText("文健站接駁、營養餐食、送餐及健康升級",{exact:true}).waitFor();assert.equal(await lxh.getByText("原住民族心理諮詢與青少年心理健康支持",{exact:true}).count(),1);
  await page.goto("http://127.0.0.1:8765/?county=03&office=council&district=8&candidate=03-council-8-1",{waitUntil:"networkidle"});
  const pzf=page.locator("#person-03-council-8-1");await pzf.waitFor();if(await pzf.locator(".profile-fields").count()===0)await pzf.locator(".person-open").click();
  await pzf.getByText("打通松安街與遼寧路口。",{exact:true}).waitFor();
  assert.equal(await pzf.getByText(/松竹寺/).count(),0,"third-party accusations must not be transcribed");
  await page.goto("http://127.0.0.1:8765/?county=04&office=council&district=9&candidate=04-council-9-5",{waitUntil:"networkidle"});
  const lqw=page.locator("#person-04-council-9-5");await lqw.waitFor();if(await lqw.locator(".profile-fields").count()===0)await lqw.locator(".person-open").click();
  await lqw.locator(".bp-heading",{hasText:"交通建設持續推進 打通城市任督二脈"}).waitFor();
  await lqw.getByText("建平八街、華平路拓寬、3-23號道路和緯路開闢陸續完成！",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=04&office=council&district=7&candidate=04-council-7-7",{waitUntil:"networkidle"});
  const lgw=page.locator("#person-04-council-7-7");await lgw.waitFor();if(await lgw.locator(".profile-fields").count()===0)await lgw.locator(".person-open").click();
  await lgw.getByText("公報政見欄僅列候選人自述之過往成果，見「政績與政見履行」。",{exact:true}).waitFor();
  await lgw.getByText("公報自述政績",{exact:false}).first().waitFor();
  await page.goto("http://127.0.0.1:8765/?county=05&office=council&district=7&candidate=05-council-7-1",{waitUntil:"networkidle"});
  const hqf=page.locator("#person-05-council-7-1");await hqf.waitFor();if(await hqf.locator(".profile-fields").count()===0)await hqf.locator(".person-open").click();
  await hqf.getByText("力促捷運黃線2034年全線完工通車",{exact:true}).waitFor();
  await hqf.locator(".bp-group",{hasText:"下一步"}).first().waitFor();
  await page.goto("http://127.0.0.1:8765/?county=06&office=council&district=7&candidate=06-council-7-11",{waitUntil:"networkidle"});
  const lx=page.locator("#person-06-council-7-11");await lx.waitFor();if(await lx.locator(".profile-fields").count()===0)await lx.locator(".person-open").click();
  await lx.locator(".bp-heading",{hasText:"四、尊重大自然生命，落實寵物福利"}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=07&office=council&district=2&candidate=07-council-2-12",{waitUntil:"networkidle"});
  const fgl=page.locator("#person-07-council-2-12");await fgl.waitFor();if(await fgl.locator(".profile-fields").count()===0)await fgl.locator(".person-open").click();
  await fgl.locator(".bp-heading",{hasText:"長輩的好菱居"}).waitFor();
  await fgl.getByText("強化社區照顧據點",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=07&office=council&district=3&candidate=07-council-3-9",{waitUntil:"networkidle"});
  const hjh=page.locator("#person-07-council-3-9");await hjh.waitFor();if(await hjh.locator(".profile-fields").count()===0)await hjh.locator(".person-open").click();
  await hjh.locator(".bp-intro",{hasText:"服務不分藍綠"}).waitFor();
  assert.equal(await hjh.getByText("公報政見欄僅列候選人自述之過往成果，見「政績與政見履行」。").count(),0,"intro-only platforms are not achievement-only");
  await page.goto("http://127.0.0.1:8765/?county=08&office=council&district=4&candidate=08-council-4-5",{waitUntil:"networkidle"});
  const lwb=page.locator("#person-08-council-4-5");await lwb.waitFor();if(await lwb.locator(".profile-fields").count()===0)await lwb.locator(".person-open").click();
  await lwb.getByText("札實服務、捍衛基層公平正義。",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=09&office=council&district=1&candidate=09-council-1-6",{waitUntil:"networkidle"});
  const hyr=page.locator("#person-09-council-1-6");await hyr.waitFor();if(await hyr.locator(".profile-fields").count()===0)await hyr.locator(".person-open").click();
  await hyr.locator(".bp-heading",{hasText:"成家｜CARE 安心托得到"}).waitFor();
  await hyr.getByText(/公報原圖解析度低/).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=10&office=council&district=1&candidate=10-council-1-16",{waitUntil:"networkidle"});
  const wcy=page.locator("#person-10-council-1-16");await wcy.waitFor();if(await wcy.locator(".profile-fields").count()===0)await wcy.locator(".person-open").click();
  await wcy.locator(".bp-heading",{hasText:"水岸再生・山城觀光"}).waitFor();
  assert.equal(await wcy.getByText(/大同街185號/).count(),0,"service-office addresses must not be transcribed");
  await page.goto("http://127.0.0.1:8765/?county=11&office=council&district=1&candidate=11-council-1-11",{waitUntil:"networkidle"});
  const zgy=page.locator("#person-11-council-1-11");await zgy.waitFor();if(await zgy.locator(".profile-fields").count()===0)await zgy.locator(".person-open").click();
  await zgy.locator(".bp-heading",{hasText:"青年政策"}).waitFor();
  await zgy.getByText("擴大青年創業補助計畫",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=12&office=council&district=3&candidate=12-council-3-3",{waitUntil:"networkidle"});
  const jzm=page.locator("#person-12-council-3-3");await jzm.waitFor();if(await jzm.locator(".profile-fields").count()===0)await jzm.locator(".person-open").click();
  await jzm.getByText("爭取山區自來水普遍化，山區觀光產業提升（纜車進度），帶動嘉義觀光。",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=13&office=council&district=6&candidate=13-council-6-1",{waitUntil:"networkidle"});
  const lyc=page.locator("#person-13-council-6-1");await lyc.waitFor();if(await lyc.locator(".profile-fields").count()===0)await lyc.locator(".person-open").click();
  await lyc.locator(".bp-heading",{hasText:"偏鄉交通公平方案"}).waitFor();
  await lyc.getByText("9189納入TPASS月票",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=14&office=council&district=9&candidate=14-council-9-2",{waitUntil:"networkidle"});
  const t92=page.locator("#person-14-council-9-2");await t92.waitFor();if(await t92.locator(".profile-fields").count()===0)await t92.locator(".person-open").click();
  await t92.getByText("建請政府有效規劃金崙觀光署38公頃土地及大鳥遊憩區南北端土地之開發及利用，以促進地方發展。",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=15&office=council&district=5&candidate=15-council-5-2",{waitUntil:"networkidle"});
  const dbs=page.locator("#person-15-council-5-2");await dbs.waitFor();if(await dbs.locator(".profile-fields").count()===0)await dbs.locator(".person-open").click();
  await dbs.locator(".bp-heading",{hasText:"法律 Likec"}).waitFor();
  await dbs.getByText("設置原住民族法律服務中心。",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=17&office=council&district=2&candidate=17-council-2-4",{waitUntil:"networkidle"});
  const ljh=page.locator("#person-17-council-2-4");await ljh.waitFor();if(await ljh.locator(".profile-fields").count()===0)await ljh.locator(".person-open").click();
  await ljh.getByText("堅持主張湖西鄉民免健保費",{exact:true}).waitFor();
  assert.equal(await ljh.getByText(/龍門村47號/).count(),0,"service-office addresses must not be transcribed");
  await page.goto("http://127.0.0.1:8765/?county=16&office=council&district=9&candidate=16-council-9-1",{waitUntil:"networkidle"});
  const yyx=page.locator("#person-16-council-9-1");await yyx.waitFor();if(await yyx.locator(".profile-fields").count()===0)await yyx.locator(".person-open").click();
  await yyx.locator(".bp-heading",{hasText:"守護長輩・完善長照服務"}).waitFor();
  await yyx.getByText("推動森林鐵路復駛，帶動觀光發展。",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=18&office=council&district=5&candidate=18-council-5-2",{waitUntil:"networkidle"});
  const hsl=page.locator("#person-18-council-5-2");await hsl.waitFor();if(await hsl.locator(".profile-fields").count()===0)await hsl.locator(".person-open").click();
  await hsl.getByText("提倡跳蛙公車：站點直達，不等車即上車",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=18&office=council&district=2&candidate=18-council-2-8",{waitUntil:"networkidle"});
  const ljh2=page.locator("#person-18-council-2-8");await ljh2.waitFor();if(await ljh2.locator(".profile-fields").count()===0)await ljh2.locator(".person-open").click();
  await ljh2.getByText("建置市政數據儀表板，公開各局處KPI",{exact:true}).waitFor();
  assert.equal(await ljh2.getByText(/深溪路50號/).count(),0,"service-office addresses must not be transcribed");
  await page.goto("http://127.0.0.1:8765/?county=21&office=council&district=1&candidate=21-council-1-9",{waitUntil:"networkidle"});
  const hyd=page.locator("#person-21-council-1-9");await hyd.waitFor();if(await hyd.locator(".profile-fields").count()===0)await hyd.locator(".person-open").click();
  await hyd.getByText("爭取擴大小三通航能，推動「兩岸生活圈常態化」",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=22&office=council&district=4&candidate=22-council-4-1",{waitUntil:"networkidle"});
  const fyc=page.locator("#person-22-council-4-1");await fyc.waitFor();if(await fyc.locator(".profile-fields").count()===0)await fyc.locator(".person-open").click();
  await fyc.getByText("爭取將東引酒廠還給東引：產業升級，永續經營，回饋鄉親。",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=19&office=council&district=5&candidate=19-council-5-1",{waitUntil:"networkidle"});
  const lzq=page.locator("#person-19-council-5-1");await lzq.waitFor();if(await lzq.locator(".profile-fields").count()===0)await lzq.locator(".person-open").click();
  await lzq.locator(".bp-heading",{hasText:"人本交通"}).waitFor();
  await lzq.getByText("爭取內湖設火車站",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=20&office=council&district=2&candidate=20-council-2-8",{waitUntil:"networkidle"});
  const wh=page.locator("#person-20-council-2-8");await wh.waitFor();if(await wh.locator(".profile-fields").count()===0)await wh.locator(".person-open").click();
  await wh.locator(".bp-heading",{hasText:"安居幸福 親子前行"}).waitFor();
  await wh.getByText("加速劉厝、湖子內等新徵收區公共建設推展",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/#referendum",{waitUntil:"networkidle"});
  {// external images are blocked in this test, so every hearing thumbnail fails: each is removed and the dark play button stays
   const hb=page.locator("#referendum details",{hasText:/意見發表會（\d+ 場）/}).first();await hb.locator("summary").click();await page.locator(".ref-play").first().scrollIntoViewIfNeeded();
   await page.waitForFunction(()=>document.querySelectorAll(".ref-play img.video-thumb").length===0,null,{timeout:5000});
   assert.equal(await page.locator(".ref-play .video-play-icon").count(),5,"five play buttons remain");await hb.locator("summary").click()}
  const ref=page.locator("#referendum");
  await ref.locator(".ref-question",{hasText:"你是否支持政府使用「核電」振興經濟，以廢除「非核家園」的能源政策？"}).waitFor();
  assert.equal(await page.locator("#bring").isVisible(),Date.now()<Date.parse("2026-11-28T16:00:00+08:00"),"voting-items reminder shows only until polls close");
  assert.deepEqual((await page.locator("#bring .bring-list li").allTextContents()).map(t=>t.trim()),["國民身分證","印章","投票通知單"]);
  await ref.getByText("有效同意票多於不同意票，且達 5,000,959 票以上",{exact:true}).waitFor();
  assert.equal(await ref.locator(".ref-hearing").count(),5);
  await ref.locator("summary",{hasText:"理由書全文"}).click();
  await ref.getByText(/^綜上，提高核能占比以廢除非核家園的能源政策/).waitFor();
  assert.equal(await ref.locator("details.ref-block",{hasText:/意見發表會（\d+ 場）/}).evaluate(d=>d.open),false,"hearings folded in the archive");assert.ok((await ref.locator(".ref-outcome").textContent()).includes("投票結果：通過"),"referendum section opens with the CEC outcome");
  await ref.locator("summary",{hasText:"正反方意見發表會"}).click();
  await ref.locator(".ref-play").first().click();
  assert.ok(/^https:\/\/www\.youtube-nocookie\.com\/embed\/-_5M7gAlFFM/.test(await ref.locator("iframe.video-frame").first().getAttribute("src")),"referendum hearing plays in-site");
  assert.equal(await ref.locator(".ref-question .clause").count(),2,"question keeps each clause together");
  if(Date.now()>=Date.parse("2026-11-28T16:00:00+08:00")){await page.locator("#results-map svg").waitFor();assert.equal(await page.locator("#results-map path.rm-county").count(),22);assert.equal(await page.locator(".rm-list li").count(),22);assert.equal(await page.locator("#results-map a[data-small] .rm-hit").count(),3,"tiny counties get a wider tap area");assert.equal(await page.locator(".rm-list .rm-ph").count(),22,"photo slot for every winner");assert.ok(await page.locator(".rm-list .rm-party").first().isHidden(),"on phones the colour dot shows the party");assert.ok((await page.locator(".rm-list a").first().getAttribute("aria-label")).includes("（中國國民黨）"),"party still read out by screen readers");assert.ok(await page.locator("#results-map path.rm-county").evaluateAll(ps=>ps.filter(p=>p.style.fill).length)>=20,"counties coloured by leading party");const fin=(await page.locator("#results-map .rl-head").innerText()).startsWith("開票完成");assert.ok((await page.locator(".rm-note").textContent()).includes(fin?"得票率＝得票數÷有效票數":"不代表當選"));if(fin){assert.ok((await page.locator("#results-map .rl-head").innerText()).includes("中選會已標示全部 22 席當選"));assert.equal(await page.locator(".rm-list .rm-pr").count(),0,"no per-county status line once every county is marked");await page.locator("#results #council-sum").waitFor({state:"visible"});assert.equal(await page.locator("#council-sum .cs-list li").count(),10,"council seats by party");assert.equal(await page.locator("#y2024 .sectionhead a.reader-link").getAttribute("href"),"history-2024.html","home links the 2024 national election record");await page.locator("#cs-scope").selectOption("01");assert.ok((await page.locator("#council-sum").innerText()).includes("臺北市 中選會已標示全部 61 席當選"),"county scope on the home seat block");assert.equal(await page.locator("#council-sum .cs-list li").count(),6);assert.equal(await page.locator("#council-sum a").getAttribute("href"),"results.html?county=01&office=council");await page.locator("#cs-scope").selectOption("all");assert.ok((await page.locator("#council-sum").innerText()).includes("中國國民黨\n344 席")||(await page.locator("#council-sum").innerText()).replace(/\s+/g," ").includes("中國國民黨 344 席"),"council seat count shown");assert.ok(await page.evaluate(()=>{const r=document.getElementById("ref-live"),c=document.getElementById("council-sum");return !!(r.compareDocumentPosition(c)&Node.DOCUMENT_POSITION_FOLLOWING)}),"council summary follows the referendum card");assert.ok(await page.locator(".hero").isHidden(),"finished countdown banner hidden")}}
  if(Date.now()>=Date.parse("2026-11-28T16:00:00+08:00")){await page.locator("#results #ref-live").waitFor({state:"visible"});assert.ok(/已送投票所 [\d,]+／18,248/.test(await page.locator("#results #ref-live").innerText()),"official referendum count shown after polls close")}
  assert.ok(await page.evaluate(()=>document.documentElement.classList.contains("phrase")&&document.querySelectorAll("#referendum .ref-reason wbr").length>100),"phrase-aware line breaks applied");
  assert.equal(await page.locator(".source a wbr").count(),0,"nowrap links are not given break points");
  await ref.locator("summary",{hasText:"誰可以投、怎麼投"}).click();
  await ref.getByText(/國民身分證如有遺失，請於投票日前至戶籍地戶政事務所申請補發/).waitFor();
  await ref.getByText("攜帶武器或危險物品入場。",{exact:true}).waitFor();
  await ref.locator(".ref-ballot .rb-opt",{hasText:"不同意"}).waitFor();
  assert.equal(await ref.locator("li",{hasText:"公民投票法第44條"}).count(),1,"voter-facing penalty excerpt shown");
  await page.goto("http://127.0.0.1:8765/?county=02&office=chief&candidate=02-chief-3",{waitUntil:"networkidle"});
  const lsc=page.locator("#person-02-chief-3");await lsc.waitFor();if(await lsc.locator(".profile-fields").count()===0)await lsc.locator(".person-open").click();
  await lsc.getByText("補助2次，讓女性安心選擇",{exact:true}).waitFor();await lsc.locator(".bp-group",{hasText:"解凍卵6萬元"}).waitFor();await lsc.locator(".bp-intro").first().waitFor();
  await page.goto("http://127.0.0.1:8765/?county=04&office=council&district=2&candidate=04-council-2-4",{waitUntil:"networkidle"});
  const lc4=page.locator("#person-04-council-2-4");await lc4.waitFor();if(await lc4.locator(".profile-fields").count()===0)await lc4.locator(".person-open").click();
  const more4=lc4.locator(".list-more summary",{hasText:"另 10 項"});await more4.waitFor();
  assert.equal(await lc4.getByText("七股海岸保護協會理事長",{exact:true}).isVisible(),false);
  await more4.click();await lc4.getByText("七股海岸保護協會理事長",{exact:true}).waitFor();
  await page.goto("http://127.0.0.1:8765/?county=15&office=chief&candidate=15-chief-1",{waitUntil:"networkidle"});
  const hl=page.locator("#person-15-chief-1");await hl.waitFor();if(await hl.locator(".profile-fields").count()===0)await hl.locator(".person-open").click();
  await hl.getByText("花蓮高工",{exact:true}).waitFor();assert.equal(await hl.getByText("國立空中大學公共行政學學士",{exact:true}).count(),0);
  await page.goto("http://127.0.0.1:8765/?county=02&office=council&district=4&candidate=02-council-4-12",{waitUntil:"networkidle"});
  await page.locator("#person-02-council-4-12").waitFor();
  assert.equal(await page.locator('#person-02-council-4-12 img[src*="/candidate-photos/"]').count(),0);
  {const h=JSON.parse(require("fs").readFileSync(require("path").join(__dirname,"../data/county/02.json"),"utf8")).official.records["02-council-4-11"].photo;await page.locator("#person-02-council-4-11").scrollIntoViewIfNeeded();for(let i=0;i<20&&!requests.some(u=>u.includes(h));i++)await page.waitForTimeout(150);assert.ok(requests.some(u=>u.endsWith("/candidate-photos/"+h+".webp")),"neighbouring candidate's official photo requested")}
  await page.goto("http://127.0.0.1:8765/gazettes.html?county=14&office=council&doc=14-council-1",{waitUntil:"networkidle"});
  assert.equal(await page.locator("h1").textContent(),"公報閱讀器","gazette page heading matches its header");
  await page.locator("#original").waitFor({timeout:10000});
  assert.equal(decodeURIComponent(await page.locator("#original").getAttribute("href")),"https://bulletin.cec.gov.tw/01選舉公報/06縣市議員/115年/14臺東縣/02-臺東市(1、7、14選區).pdf");
  assert.match(await page.locator("#district-scope").textContent(),/臺東市之平地原住民/);
  assert.ok(await page.locator("#viewer").isHidden()&&await page.locator("#pdf-hint").isVisible(),"phones get the open-PDF guidance instead of a blank in-page frame");
  assert.equal(await page.locator("#policy-link").getAttribute("href"),"./?county=14&office=council&district=1#directory","gazette links to the transcribed policies");
  await page.locator("#load").click();assert.ok(await page.locator("#viewer").isVisible()&&(await page.locator("#load").textContent())==="重新載入","in-page load stays available");
  assert.ok(await page.locator("#doc option").count()>=8);
  await page.goto("http://127.0.0.1:8765/districts.html?county=04",{waitUntil:"networkidle"});
  assert.equal(await page.locator("a[href^=\"gazettes.html?county=04&office=council&doc=\"]").count(),13);
  assert.equal(await page.locator("a[href^=\"results.html?county=04&office=council&district=\"]").count(),await page.locator(".district-card").count(),"every district links to its results");
  {// the address follows the chosen 縣市, as on the results page and the gazette reader, so a reload or a shared link shows it (V0.1.170)
   await page.selectOption("#county","13");await page.waitForFunction(()=>new URLSearchParams(location.search).get("county")==="13");assert.match(await page.locator("#summary").textContent(),/^屏東縣/);
   await page.goto("http://127.0.0.1:8765/districts.html?county=04",{waitUntil:"networkidle"});await page.locator(".district-won").first().waitFor()}
  {// elected councillors per district, from the snapshot the results page also reads; counts equal each district's seats
   await page.locator(".district-won").first().waitFor();assert.ok(await page.locator("#won-note").isVisible());
   const snap=JSON.parse(require("fs").readFileSync(__dirname+"/../data/results-snapshot.json","utf8")).races,dist=JSON.parse(require("fs").readFileSync(__dirname+"/../data/council-districts.json","utf8")).counties.find(c=>c.code==="04").districts;
   const shown=await page.locator(".district-card").evaluateAll(cs=>cs.map(c=>[...c.querySelectorAll(".district-won .nw")].map(n=>n.textContent)));
   assert.deepEqual(shown,dist.map(d=>snap["04-council-"+d.number].candidates.filter(c=>c.elected).sort((a,b)=>b.votes-a.votes).map(c=>c.name+(c.mark==="●"?"（婦女保障）":""))),"names, order and quota marks follow the snapshot");
   assert.ok(shown.every((n,i)=>n.length===dist[i].seats));
   await page.goto("http://127.0.0.1:8765/districts.html?county=11",{waitUntil:"networkidle"});await page.locator(".district-won").first().waitFor();
   assert.ok((await page.locator(".district-card").first().locator(".district-won").innerText()).includes("廖郁賢（婦女保障）"),"women's quota seat is labelled");assert.ok((await page.locator(".district-won").first().textContent()).startsWith("當選：陳芳盈"),"label and names read as one phrase");}
  await page.goto("http://127.0.0.1:8765/?county=06&office=chief&view=video",{waitUntil:"networkidle"});
  await page.getByText("桃園市長公辦政見發表會",{exact:true}).waitFor();
  assert.ok(await page.locator("a[href=\"https://www.youtube.com/watch?v=fEEFbC13-U0\"]").count());
  assert.ok(await page.locator(".video-play[aria-label^=\"站內播放\"]").count());
  assert.equal(await page.locator(".video-national .video-mini").count(),5);
  await page.goto("http://127.0.0.1:8765/?county=01&office=council&district=3&candidate=01-council-3-8",{waitUntil:"networkidle"});
  const portrait=page.locator("#person-01-council-3-8");await portrait.waitFor();
  if(await portrait.locator(".profile-fields").count()===0)await portrait.locator(".person-open").click();
  await portrait.locator(".profile-sources summary").click();
  await portrait.getByText("內政部公職資料 ↗",{exact:true}).waitFor();
  // V0.1.167: with a registration photo, its note comes first and the other portraits read as fallbacks.
  {const t=await portrait.locator(".profile-sources").innerText();assert.ok(/顯示照片已逐張比對中選會登記照。\s*登記照無法顯示時改用：/.test(t)&&/登記照無法顯示時改用：[^\n]*非本屆登記照）；姓名與縣市配對/.test(t),"registration photo note first, the reference portrait marked as a fallback: "+t.slice(0,400))}
  // The portrait loads lazily once the candidate is scrolled into view (two frames after it is drawn), so the request
  // is checked after the slot reports its result. Each fallback is itself a lazy image, and opening the sources above
  // scrolls the slot about 1,570px out of view, past the browser's lazy-load distance; the slot is brought back into
  // view first, as a reader would, so the last fallback is requested whatever the timing (V0.1.178).
  await portrait.locator(".portrait-slot").scrollIntoViewIfNeeded();
  await portrait.locator(".portrait-slot").getByText("未能載入",{exact:true}).waitFor();
  assert.ok(requests.includes("https://ws.moi.gov.tw/001/Upload/localofficial/urllink/6601518f-d5f4-473d-b5bf-ad1889929a9e.jpg"));
  assert.ok(requests.some(u=>/^https:\/\/gazette2026\.taiwangogo\.tw\/candidate-photos\/[0-9a-f]{64}\.webp$/.test(u)),"official registration photo requested first");
  await portrait.locator(".official-basics",{hasText:"出生地"}).waitFor();
  for(const h of ["政見","學歷","經歷","政績與政見履行"])await portrait.locator(".profile-sec h5",{hasText:h}).first().waitFor();
  assert.ok(await portrait.locator(".profile-fields").evaluate(e=>e.scrollWidth<=e.clientWidth+1),"profile must not overflow horizontally");
  await page.goto("http://127.0.0.1:8765/?county=04&office=council&district=8&candidate=04-council-8-1",{waitUntil:"networkidle"});
  const tn=page.locator("#person-04-council-8-1");await tn.waitFor();if(await tn.locator(".profile-fields").count()===0)await tn.locator(".person-open").click();
  await tn.locator(".profile-fields").waitFor();assert.ok((await tn.locator(".person-party").first().textContent()).includes("中國國民黨"));
  assert.equal(await tn.getByText(/民進黨團總召/).count(),0,"quarantined transcription must not be shown");
  await tn.getByText("臺南市北區小康里長",{exact:true}).waitFor();
  await page.clock.setFixedTime(new Date("2026-11-27T12:00:00+08:00"));
  await page.goto("http://127.0.0.1:8765/results.html?county=17&office=chief",{waitUntil:"networkidle"});
  await page.locator("#result-rows tr").first().waitFor();
  assert.equal(await page.locator("#result-county").inputValue(),"17");
  assert.ok((await page.locator("#result-data-status").textContent()).includes("尚未取得"));
  await page.locator("#result-refresh").click();assert.ok((await page.locator("#result-refresh-status").textContent()).includes("尚未達"))
  assert.ok((await page.locator("#result-rows tr td:nth-child(3)").allTextContents()).every(x=>x==="—"));
  await page.locator("#party-rows tr").first().waitFor();
  assert.ok((await page.locator("#party-status").textContent()).includes("尚無開票完成之選區"));
  assert.ok((await page.locator("#party-rows tr td:nth-child(4)").allTextContents()).every(x=>x==="—"));
  await page.locator("#party-scope").selectOption("county");await page.locator("#party-office").selectOption("chief");
  assert.ok((await page.locator("#party-heading").textContent()).includes("澎湖縣｜縣市長"));
  assert.equal((await page.locator("#party-rows tr td:nth-child(2)").allTextContents()).reduce((a,x)=>a+Number(x),0),6);
  assert.ok((await page.locator("#history-status").textContent()).includes("投票率"));
  assert.equal(await page.locator("#history-rows tr").count(),await page.locator("#history-rows tr").filter({hasText:"當選"}).count());
  assert.equal(await page.locator("#history-rows tr td:nth-child(5)",{hasText:/^當選$/}).count(),1);assert.equal(await page.locator("#history-rows tr.elected").count(),1);
  await page.locator("#result-office").selectOption("council");await page.locator("#result-district").selectOption("2");
  assert.ok((await page.locator("#history-status").textContent()).includes("本屆應選"));
  assert.ok((await page.locator("#result-heading").textContent()).includes("第2選舉區"));
  await page.locator("#council-map svg").waitFor();assert.equal(await page.locator("#council-map a.cm-d").count(),6,"Penghu council map draws its 6 districts");
  await page.locator("#council-map a.cm-d").nth(3).click();assert.ok((await page.locator("#result-heading").textContent()).includes("第4選舉區"),"tapping a district selects it");
  await page.clock.setFixedTime(new Date("2026-11-29T12:00:00+08:00"));
  await page.goto("http://127.0.0.1:8765/results.html?county=01&office=chief",{waitUntil:"networkidle"});
  await page.locator("#result-rows tr").first().waitFor();
  const liveStatus=await page.locator("#result-data-status").textContent();
  assert.ok(/^(開票(中|完成)|投票所已全部送達)/.test(liveStatus)&&/已送投票所 [\d,]+／1,790/.test(liveStatus),"official count status and station progress shown: "+liveStatus);
  assert.ok((await page.locator("#result-rows tr td:nth-child(3)").allTextContents()).every(x=>/^[\d,]+$/.test(x)),"every Taipei mayor row has an official count");
  assert.ok(/^https:\/\/vote\.cec\.gov\.tw\/2026-local\/zh-TW\/TC\/63000000000000000\.html$/.test(await page.locator("#result-source").getAttribute("href")));
  await page.goto("http://127.0.0.1:8765/results.html?county=11&office=council&district=1",{waitUntil:"networkidle"});await page.locator("#result-rows tr").first().waitFor();
  assert.ok((await page.locator("#result-rows tr",{hasText:"廖郁賢"}).textContent()).includes("當選（婦女保障）"),"CEC women's reserved seat mark shown");
  assert.ok((await page.locator("#result-rows tr",{hasText:"邱世文"}).textContent()).includes("未當選（婦女保障名額排擠）"),"CEC displacement mark shown");
  await page.locator("#council-map .cm-legend").waitFor();
  assert.equal(await page.locator("#result-rows tr.cut").count(),0,"no cut line when a reserved-seat winner sits below a displaced candidate");
  assert.ok((await page.locator("#result-county,#result-office,#result-district,#party-scope,#party-office").evaluateAll(es=>es.map(e=>parseFloat(getComputedStyle(e).fontSize)))).every(n=>n>=16),"form controls at 16px so iOS does not zoom on focus");
  assert.ok(await page.locator(".tools").isHidden(),"archive hides the refresh tool");assert.ok((await page.locator("#phase").textContent()).includes("審定公告"),"short source note at the top");assert.ok(await page.evaluate(()=>{const a=[...document.querySelectorAll(".result-card h2")].find(h=>h.textContent==="官方開票資料"),r=document.querySelector("section[aria-labelledby=result-heading]");return !!(a&&r.compareDocumentPosition(a)&Node.DOCUMENT_POSITION_FOLLOWING)}),"full source card follows the results");
  await page.goto("http://127.0.0.1:8765/results.html?county=01&office=chief",{waitUntil:"networkidle"});await page.locator("#result-correction").waitFor();
  {const t=await page.locator("#result-correction").innerText();assert.ok(t.includes("正式結果更正")&&t.includes("4號 2,017 票")&&t.includes("5號 781,312 票"),"the corrected Taipei race says so: "+t);
   assert.ok((await page.locator("#result-correction a").getAttribute("href")).startsWith("https://db.cec.gov.tw/"));assert.ok((await page.locator("#result-rows").innerText()).includes("781,665"),"the official figure is shown")}
  await page.goto("http://127.0.0.1:8765/results.html?county=03&office=chief",{waitUntil:"networkidle"});await page.locator("#result-ly").waitFor();
  {const t=await page.locator("#result-ly").innerText();assert.ok(t.includes("何欣純")&&t.includes("臺中市第7選舉區")&&t.includes("三個月內完成補選")&&t.includes("中選會尚未公告補選"),"a chief race won by a sitting legislator names the seat and the by-election rule: "+t);
   assert.equal(await page.locator("#result-ly a",{hasText:"立委現況"}).getAttribute("href"),"history-2024.html#term11");assert.ok((await page.locator("#result-ly a",{hasText:"第73條"}).getAttribute("href")).startsWith("https://law.moj.gov.tw/"))}
  await page.locator("#result-county").selectOption("01");await page.waitForTimeout(300);assert.ok(await page.locator("#result-ly").isHidden(),"no note where the mayor-elect is not a legislator");
  await page.goto("http://127.0.0.1:8765/results.html?county=01&office=council&district=1",{waitUntil:"networkidle"});await page.locator("#result-rows tr.cut").waitFor();
  assert.ok(await page.locator("#result-ly").isHidden(),"no legislator note on a council race");
  assert.equal(await page.locator("#result-rows tr.cut").evaluate(t=>[...t.parentNode.children].indexOf(t)),12,"cut line sits under the 12 winners");
  assert.deepEqual(await page.locator("#county-seats .seat-sub>.seps>span").allTextContents(),["應選 61 席","8 個選區","依推薦政黨"],"county seat panel lists its counts as separate items");assert.equal(await page.locator("#history-2024-link").getAttribute("href"),"history-2024.html?county=01#regional","results page links the county to the 2024 record");
  assert.equal(await page.locator("#result-rows th[scope=row]").count(),await page.locator("#result-rows tr").count(),"candidate names are row headers");assert.equal(await page.locator("#result-caption").textContent(),"臺北市議員第1選舉區候選人得票");assert.match(await page.locator("#council-map a[aria-current=true] title").textContent(),/^第1選舉區｜.*｜當選人數最多：/);
  {const firstRow=await page.locator("#result-rows tr").first().boundingBox(),map=await page.locator("#council-map").boundingBox();assert.ok(firstRow.y<map.y,"on a phone the district table comes before the county map")}assert.equal((await page.locator("#district-seats .seat-n").allTextContents()).reduce((a,x)=>a+parseInt(x),0),12,"district seat panel sums to its seats");
  const seatCol=(await page.locator("#party-rows tr").evaluateAll(rs=>rs.filter(r=>!/無推薦政黨|政黨欄位待核/.test(r.cells[0].textContent)&&r.cells[1].textContent!=="0").map(r=>Number(r.cells[3].textContent.replace(/,/g,"")))));
  assert.ok(seatCol.every((n,i)=>i===0||seatCol[i-1]>=n),"party table ordered by seats once every race is marked");
  assert.equal(await page.locator("#party-scope").inputValue(),"county");assert.ok((await page.locator("#party-heading").textContent()).includes("臺北市｜縣市議員"),"party table follows the selected county and office");assert.equal(await page.locator("#party-heading .hsub").textContent(),"臺北市｜縣市議員","scope on its own line");assert.equal(await page.locator("#history-heading .hsub").textContent(),"111年臺北市議員（全市）");assert.ok(await page.locator("#party-heading").evaluate(h=>{const s=h.querySelector(".hsub").getBoundingClientRect(),f=document.createRange();f.selectNodeContents(h.firstChild);return s.top>=f.getBoundingClientRect().bottom-1}),"subtitle sits below the title");
  await page.locator("#result-office").selectOption("chief");assert.equal(await page.locator("#party-office").inputValue(),"chief");assert.equal(await page.locator("#history-rows tr").first().locator("td,th").count(),5,"prior mayoral table fits five columns");
  // The party table's range and office are kept in the address (party=all, party_office=…) only where they differ from
  // what the county and office give, and a reload shows the same tables.
  await page.locator("#party-scope").selectOption("all");await page.locator("#party-office").selectOption("council");
  {const q=new URL(page.url()).searchParams;assert.deepEqual([q.get("office"),q.get("party"),q.get("party_office")],["chief","all","council"],"party choices in the address")}
  await page.reload({waitUntil:"networkidle"});await page.locator("#party-rows tr").first().waitFor();
  assert.deepEqual([await page.locator("#result-office").inputValue(),await page.locator("#party-scope").inputValue(),await page.locator("#party-office").inputValue()],["chief","all","council"],"reload: the same party table");
  await page.locator("#result-office").selectOption("council");
  {const q=new URL(page.url()).searchParams;assert.deepEqual([q.get("party"),q.get("party_office")],[null,null],"a new office resets the party table and the address")}
  assert.equal(errors.length,0,errors.join("\n"));
    // Election-night rehearsal with a fixture snapshot served by interception (the real file is untouched).
  {const lp=await ctx.newPage(),rq=[];lp.on("request",r=>rq.push(r.url()));lp.on("pageerror",e=>errors.push(String(e)));await lp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
   await lp.goto("http://127.0.0.1:8765/",{waitUntil:"networkidle"});
   assert.equal(rq.filter(u=>/\/data\/county\/|chief-policy-sources|policy-review-baseline|chief-bulletin-policies/.test(u)).length,0,"top of the home page loads no candidate data");
   // Printing before the list loads must not print the reserved space as a blank page; the mode switches are hidden.
   // Reader text spacing at 320: the referendum result line wraps between the vote count and the percentage.
   {const sp=await lp.context().newPage();await sp.setViewportSize({width:320,height:700});await sp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());await sp.goto("http://127.0.0.1:8765/",{waitUntil:"networkidle"});
    // Footer: 「回到頂端」 sits beside the version link, so focus reaches it before the display switch below them.
    await sp.locator("footer .footer p a").focus();await sp.keyboard.press("Tab");assert.equal(await sp.evaluate(()=>document.activeElement.getAttribute("href")),"#main","focus moves from the version link to 「回到頂端」");
    await sp.keyboard.press("Tab");assert.ok(await sp.evaluate(()=>!!document.activeElement.closest("footer [data-theme-choice]")),"then to the display switch");
    // The island inset labels of the results map stay legible on a 320px phone (they rendered at about 6px).
    await sp.locator(".rm-inset-label").first().waitFor({state:"attached"});assert.ok(await sp.evaluate(()=>[...document.querySelectorAll(".rm-inset-label")].every(t=>parseFloat(getComputedStyle(t).fontSize)*t.getScreenCTM().a>=9)),"inset labels render at 9px or more");
    await sp.addStyleTag({content:"*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}"});
    assert.ok(await sp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"home at 320 has no sideways scroll with text spacing");await sp.close()}
   await lp.emulateMedia({media:"print"});assert.deepEqual(await lp.evaluate(()=>[getComputedStyle(document.querySelector("#directory")).minHeight,getComputedStyle(document.querySelector("[data-theme-toggle]")).display,getComputedStyle(document.querySelector("#statistics tfoot")).display,getComputedStyle(document.querySelector("#statistics table")).breakInside]),["0px","none","table-row-group","avoid"],"print drops the reserved height and the mode switch; the statistics total prints once and the table stays on one page");await lp.emulateMedia({media:"screen"});
   {const win=new Set(JSON.parse(require("fs").readFileSync(require("path").join(__dirname,"../data/results-map.json"),"utf8")).counties.map(c=>c.leader?.photo).filter(Boolean));assert.ok(rq.filter(u=>u.includes("candidate-photos")).every(u=>win.has(u.split("/").pop().replace(".webp",""))),"only the 22 winners' photos load at the top of the home page")}
   assert.equal(rq.filter(u=>/national-roster-supplement|published-roster|data\/gazettes\.json|council-districts/.test(u)).length,0,"the directory's data waits until the section nears the screen");
   assert.equal(await lp.locator("#directory .data-note").evaluate(e=>getComputedStyle(e).visibility),"hidden","the directory note is not painted mid-way down the held space");
   await lp.locator("#directory").scrollIntoViewIfNeeded();await lp.locator("#explorer-title",{hasText:"臺北市"}).waitFor();await lp.locator(".person-row").first().waitFor();
   assert.equal(rq.filter(u=>/chief-policy-sources|policy-review-baseline|chief-bulletin-policies/.test(u)).length,0,"chief policy data waits for an expanded profile");
   await lp.locator(".person-open").first().click();await lp.locator(".person-row .profile-fields, .person-row .person-close").first().waitFor();for(let i=0;i<20&&!rq.some(u=>u.includes("chief-bulletin-policies"));i++)await lp.waitForTimeout(150);
   assert.ok(rq.some(u=>u.includes("chief-bulletin-policies")),"expanding a profile loads the policy text");await lp.close()}
  {// An unknown county code (an old or mistyped link) falls back to the default county instead of leaving the reserved space empty
   const ux=await browser.newContext({viewport:{width:360,height:740}}),up=await ux.newPage();up.on("pageerror",e=>errors.push(String(e)));await up.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
   await up.goto("http://127.0.0.1:8765/?county=01",{waitUntil:"networkidle"});await up.locator("#directory").scrollIntoViewIfNeeded();await up.locator("#explorer .person-row").first().waitFor();
   assert.ok(await up.locator("#directory").evaluate(d=>d.classList.contains("ready")),"reserved height released");assert.equal(new URL(up.url()).searchParams.get("county"),"01","URL shows the county now displayed");
   await ux.close()}
  {// Home: both elections summarised at build time (no fetch), most recent first; stacked on phones, side by side from tablets
   const hx=await browser.newContext({viewport:{width:320,height:700},isMobile:true,hasTouch:true}),hp=await hx.newPage(),hq=[];hp.on("pageerror",e=>errors.push(String(e)));hp.on("request",r=>hq.push(r.url()));await hp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
   await hp.goto("http://127.0.0.1:8765/",{waitUntil:"networkidle"});
   assert.deepEqual((await hp.locator("header nav a").allTextContents()).map(t=>t.trim()),["2026","2024","候選人","公投","統計","來源"],"navigation names both elections");
   assert.deepEqual(await hp.locator("main > section[id]").evaluateAll(s=>s.map(x=>x.id).slice(0,4)),["overview","results","y2024","directory"]);
   const cards=hp.locator("#overview .ov-card");assert.equal(await cards.count(),2,"two summary cards");
   assert.ok((await cards.nth(0).innerText()).includes("115年地方公職人員選舉暨公投第22案"),"the 2026 card comes first");
   {const t=(await cards.nth(1).innerText()).replace(/\s+/g," ");for(const x of ["賴清德・蕭美琴","40.05%","中國國民黨 52","民主進步黨 51","台灣民眾黨 8","無推薦政黨 2"])assert.ok(t.includes(x),"2024 card shows "+x)}
   {const [a,b]=await cards.evaluateAll(cs=>cs.map(c=>c.getBoundingClientRect().toJSON()));assert.ok(b.top>=a.bottom,"cards stack on a phone")}
   assert.ok(await hp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"no sideways scroll at 320px");
   assert.ok(await hp.locator("header nav").evaluate(n=>[...n.children].every(a=>a.getBoundingClientRect().right<=innerWidth+.5)),"six navigation links fit at 320px");
   const y=hp.locator("#y2024");assert.equal(await y.locator(".y24-tickets li").count(),3);assert.equal(await y.locator(".t11-table tbody tr").count(),8,"eight district legislators marked elected in 2026");
   assert.ok((await y.locator(".t11").innerText()).includes("補選日期以中選會公告為準"),"by-election rule quoted, no date");
   {const d=y.locator("details.t11-law-d");assert.equal(await d.count(),1,"article text folds on the home page");assert.equal(await d.evaluate(x=>x.open),false);assert.ok((await d.locator("summary").innerText()).includes("第73條"));const box=await d.locator("summary").boundingBox();assert.ok(box.height>=44,"article toggle is a full-size target");await d.locator("summary").click();assert.ok((await d.innerText()).includes("三個月內完成補選投票"),"opening shows the article");
    // The fold title and the law link wrap between words: the title's text sits in an inner span (the summary is a flex box),
    // the link is inline-block, and 「（全國法規資料庫）↗」 stays on one line.
    assert.ok(await d.locator("summary .pw").count()>=2,"the fold title is split into word spans");
    const lawLink=d.locator(".small a").first();assert.ok(await lawLink.locator(".pw").count()>=2,"the law link is split into word spans");
    assert.equal(await lawLink.locator(".nw").evaluate(e=>[...e.getClientRects()].filter(r=>r.width>1).length),1,"the database name is not broken");
    assert.equal(await lawLink.evaluate(a=>a.innerText.includes("\n")),false,"the link text has no added line breaks")}
   assert.ok(await y.locator('a[href^="history-2024.html#"]').count()>=4,"2024 block links to the history page sections");
   assert.equal(await hp.locator('#directory .dir-tile a[href^="history-2024.html#"]').count(),3,"2024 candidates entry links into the history page");
   assert.equal(await hp.locator(".history-card").count(),0);
   assert.equal(hq.filter(u=>/history-2024\.json|term11-status\.json/.test(u)).length,0,"2024 summary needs no fetch");
   await hp.setViewportSize({width:1280,height:800});await hp.waitForTimeout(100);
   {const [a,b]=await cards.evaluateAll(cs=>cs.map(c=>c.getBoundingClientRect().toJSON()));assert.ok(Math.abs(a.top-b.top)<1&&Math.abs(a.height-b.height)<1&&b.left>a.right,"cards side by side and equal on a desktop")}
   await hx.close();
   // Tablet home (V0.1.157): the referendum heading sits level with the map heading and its status is a .seps list; the 第11屆
   // table fills its box; district button labels start at the same height; candidate rows use the grid from 700px; a career
   // link sits under its entry; the evidence summary breaks only between words.
   {const tx=await browser.newContext({viewport:{width:768,height:900}}),tp=await tx.newPage();await tp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
    await tp.goto("http://127.0.0.1:8765/",{waitUntil:"networkidle"});await tp.locator("#ref-live .rl-title").waitFor();
    const g=await tp.evaluate(()=>{const off=s=>{const h=document.querySelector(s);return Math.round(h.getBoundingClientRect().top-h.closest(".results-map,.ref-live").getBoundingClientRect().top)};const t=document.querySelector(".t11-table"),w=t.parentElement,cs=getComputedStyle(w);return {ref:off("#ref-live .rl-title h3"),map:off("#results-map h3"),seps:document.querySelectorAll("#ref-live .rl-head>.seps>span").length,t11:Math.abs(t.getBoundingClientRect().width-(w.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)))}});
    assert.equal(g.ref,g.map,"referendum heading level with the map heading");assert.equal(g.seps,2,"referendum status is a .seps list");assert.ok(g.t11<1,"第11屆 table fills its box: "+g.t11);
    {const h=await tp.evaluate(()=>[...document.querySelectorAll("#referendum .ref-block,.stats-details")].map(d=>Math.round(d.getBoundingClientRect().height)));assert.ok(h.length>=5&&new Set(h).size===1,"closed referendum folds match the other folds: "+h);
     const o=await tp.evaluate(()=>[...document.querySelectorAll("#referendum .ref-block")].map(d=>{d.open=true;const kids=[...d.children].filter(k=>k.tagName!=="SUMMARY"),R=d.getBoundingClientRect();return Math.round(R.bottom-kids.at(-1).getBoundingClientRect().bottom)+"/"+Math.round(kids[0].getBoundingClientRect().top-d.querySelector("summary").getBoundingClientRect().bottom)}));assert.equal(new Set(o).size,1,"open referendum folds share their inner spacing: "+o)}
    await tp.goto("http://127.0.0.1:8765/?county=01&office=council",{waitUntil:"networkidle"});await tp.locator("#district-options button").first().waitFor();
    assert.equal(new Set(await tp.locator("#district-options button").evaluateAll(bs=>bs.map(b=>{const r=document.createRange();r.selectNodeContents(b.firstChild);return Math.round(r.getBoundingClientRect().top-b.getBoundingClientRect().top)}))).size,1,"district button labels start at the same height");
    if(Date.now()>=Date.parse("2026-11-28T16:00:00+08:00")){await tp.locator(".seat-block").first().waitFor();assert.equal(await tp.locator(".seat-block").first().evaluate(e=>getComputedStyle(e).marginBottom),"10px","seat block keeps its own spacing")}
    await tp.goto("http://127.0.0.1:8765/?county=01&office=chief",{waitUntil:"networkidle"});await tp.locator(".person-row").first().waitFor();
    assert.equal(await tp.locator(".person-open").first().evaluate(e=>getComputedStyle(e).display),"grid","candidate rows use the grid from 700px");
    const r=tp.locator("#person-01-chief-3");if(await r.locator(".profile-fields").count()===0)await r.locator(".person-open").click();
    await r.locator(".career-item").nth(1).waitFor({state:"attached"});await r.locator("summary",{hasText:"公開發言"}).waitFor({state:"attached"});await r.evaluate(e=>e.querySelectorAll("details").forEach(d=>d.open=true));
    // V0.1.167: career dates from the third-party compilation read 2024年2月1日, whatever their source format.
    {const c=await r.locator(".career-item").evaluateAll(a=>a.map(x=>x.textContent));assert.ok(c[0].includes("2024年2月1日"),"career date in display form: "+c[0]);assert.ok(c.every(t=>!/\d{4}[-/]\d\d[-/]\d\d|第0\d選舉區/.test(t)),"no raw career dates or zero-padded districts")}
    const c=await r.evaluate(e=>{const a=e.querySelectorAll(".career-item");const s=a[0].querySelector(".seps").getBoundingClientRect(),l=a[0].querySelector(":scope>a").getBoundingClientRect(),n=a[1].getBoundingClientRect();const sm=[...e.querySelectorAll("summary")].find(x=>x.textContent.includes("公開發言"));return {gap:[Math.round(l.top-s.bottom),Math.round(n.top-l.bottom)],pw:[...sm.querySelectorAll(":scope>span>.pw")].map(x=>x.textContent).slice(0,5)}});
    assert.deepEqual(c.gap,[0,8],"career link sits under its entry, with room before the next");assert.deepEqual(c.pw,["候選人","公開","發言","原始","來源"],"evidence summary breaks only between words");
    await tx.close()}
   // Results page on a 360px phone (V0.1.158): candidate names break only between word pieces (romanized names at their
   // capitals); a council district's area is shown in full under the menus, which clip it; the 立委現況 link under the
   // note is a 44px target. Each piece is measured by its text range: the element's own rects include an empty fragment
   // where its leading zero-width space ends the previous line.
   {const nx=await browser.newContext({viewport:{width:360,height:800}}),np=await nx.newPage();await np.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
    await np.goto("http://127.0.0.1:8765/results.html?county=04&office=council&district=13",{waitUntil:"networkidle"});await np.locator("#result-rows tr").first().waitFor();
    const n=await np.evaluate(()=>({split:[...document.querySelectorAll("#result-rows th .pw")].filter(x=>{const r=document.createRange();r.selectNodeContents(x);return new Set([...r.getClientRects()].filter(q=>q.width>0).map(q=>Math.round(q.top))).size>1}).map(x=>x.textContent),pieces:[...document.querySelectorAll("#result-rows th>a>span>.pw")].map(x=>x.textContent),area:document.getElementById("result-area").textContent,sel:document.getElementById("result-district").selectedOptions[0].textContent,wrap:[...document.querySelectorAll(".result-table-wrap")].every(w=>w.scrollWidth<=w.clientWidth+1)}));
    assert.deepEqual(n.split,[],"no name piece breaks across lines");assert.ok(n.pieces.includes("Tjakumay")&&n.pieces.includes("Tagaw"),"romanized names split at their capitals: "+n.pieces);
    assert.ok(n.area.startsWith("選區範圍：")&&n.sel.endsWith("｜"+n.area.slice(5)),"area line repeats the district's area in full");assert.ok(n.wrap,"no result table needs sideways scrolling");
    assert.equal(await np.locator("#result-summary>.seps>span").count(),2,"summary is a .seps list (seats, candidates)");
    // A name that wraps (two lines here, three at 360 for 桃園市第1選舉區's 16-character name) keeps its last line clear of
    // the party line below: the 7px that table links reach past their cell is padding, so it grows with the name (V0.1.163).
    for(const q of ["county=04&office=council&district=13","county=06&office=council&district=1"]){await np.goto("http://127.0.0.1:8765/results.html?"+q,{waitUntil:"networkidle"});await np.locator("#result-rows tr").first().waitFor();
     const ov=await np.evaluate(()=>[...document.querySelectorAll("#result-rows th>a")].map(a=>{const sub=a.nextElementSibling;if(!sub)return null;const r=document.createRange();r.selectNodeContents(a);const lines=[...r.getClientRects()].filter(x=>x.width>0);const t=document.createRange();t.selectNodeContents(sub);const s=[...t.getClientRects()].filter(x=>x.width>0);return {n:new Set(lines.map(x=>Math.round(x.top))).size,gap:Math.min(...s.map(x=>x.top))-Math.max(...lines.map(x=>x.bottom)),name:a.textContent}}).filter(Boolean));
     assert.ok(ov.some(x=>x.n>1),q+": a name wraps at 360px");assert.ok(ov.every(x=>x.gap>=0),q+": wrapped names clear the party line: "+JSON.stringify(ov.filter(x=>x.gap<0)))}
    await np.goto("http://127.0.0.1:8765/results.html?county=03&office=chief",{waitUntil:"networkidle"});await np.locator("#result-ly a.ly-more").waitFor();
    assert.ok(await np.locator("#result-ly a.ly-more").evaluate(a=>a.getBoundingClientRect().height>=44),"立委現況 link is a 44px target");assert.equal(await np.locator("#result-area").isHidden(),true,"no area line for a 縣市長 race");
    assert.equal(await np.locator("#party-status>.seps>span").count(),3,"party status is a .seps list");
    // A CEC rare-character code (宜蘭縣 111年, 江@2F97F@淵) is shown as its canonical character, with the code in the note.
    await np.goto("http://127.0.0.1:8765/results.html?county=16&office=chief",{waitUntil:"networkidle"});await np.locator("#history-rows tr").first().waitFor();
    const rare=await np.evaluate(()=>({rows:document.getElementById("history-rows").textContent,note:document.getElementById("history-rare").textContent,shown:!document.getElementById("history-rare").hidden}));
    assert.ok(rare.rows.includes("江聰淵")&&!rare.rows.includes("@"),"name shows the canonical character: "+rare.rows);assert.ok(rare.shown&&rare.note.includes("@2F97F@")&&rare.note.includes("U+8070"),"note names the CEC code: "+rare.note);
    await np.selectOption("#result-county","01");await np.waitForFunction(()=>document.getElementById("history-rare").hidden&&!document.getElementById("history-rows").textContent.includes("江聰淵"),null,{timeout:10000});
    // Home district buttons (V0.1.160): each place (with its 「、」) is one word piece, so no place breaks inside (「清水｜區」);
    // an indigenous district's place is also split after 「及」 and 「之」 (V0.1.166).
    await np.goto("http://127.0.0.1:8765/?county=03&office=council&district=1",{waitUntil:"networkidle"});await np.locator("#district-options button").first().waitFor({state:"attached"});
    await np.evaluate(()=>{const d=document.querySelector(".district-fold");if(d)d.open=true});
    const dp=await np.evaluate(()=>{const bs=[...document.querySelectorAll("#district-options button")];return {n:bs.length,places:bs.every(b=>{const sp=b.querySelector(":scope>span"),ps=[...sp.querySelectorAll(":scope>.pw")].map(x=>x.textContent);return ps.length>0&&ps.join("")===sp.textContent&&ps.every(t=>/^[^、及之]{2,}[、及之]?$/.test(t))&&ps.slice(0,-1).every(t=>/[、及之]$/.test(t))}),split:[...document.querySelectorAll("#district-options button .pw")].filter(x=>{const r=document.createRange();r.selectNodeContents(x);return new Set([...r.getClientRects()].filter(q=>q.width>0).map(q=>Math.round(q.top))).size>1}).map(x=>x.textContent)}});
    assert.ok(dp.n>10&&dp.places,"district buttons list whole places: "+JSON.stringify(dp));assert.deepEqual(dp.split,[],"no place breaks inside a district button");
    await nx.close()}
   const nj=await browser.newContext({viewport:{width:390,height:844},javaScriptEnabled:false}),np=await nj.newPage();await np.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
   await np.goto("http://127.0.0.1:8765/",{waitUntil:"load"});assert.ok((await np.locator("#overview").innerText()).includes("縣市議員"),"summaries are in the page source");assert.ok((await np.locator("#y2024").innerText()).includes("5,586,019\u00a0票"),"the vote count stays with its unit (no-break space)");assert.ok(await np.locator("[data-theme-toggle]").isHidden()&&await np.locator("[data-theme-choice]").isHidden(),"display-mode controls need JavaScript, so they stay hidden without it");
   assert.ok(await np.locator("#rm-status").isHidden()&&(await np.locator("#results-map").innerText()).includes("開票地圖需要 JavaScript"),"results map says it needs JavaScript instead of 「載入中」");await nj.close()}
  {// Display mode: the header switch and the footer 自動／淺色／深色 group; the device preference applies when nothing is stored
   const tx=await browser.newContext({viewport:{width:320,height:700},isMobile:true,hasTouch:true}),tp=await tx.newPage();tp.on("pageerror",e=>errors.push(String(e)));await tp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
   await tp.goto("http://127.0.0.1:8765/",{waitUntil:"networkidle"});const html=tp.locator("html"),tg=tp.locator("header [data-theme-toggle]"),grp=tp.locator("footer [data-theme-choice]");
   assert.equal(await html.getAttribute("data-theme"),"light");assert.equal(await html.getAttribute("data-theme-setting"),"auto");assert.ok((await tg.getAttribute("aria-label")).startsWith("改為深色顯示"));
   assert.ok(await tg.evaluate(b=>{const r=b.getBoundingClientRect(),n=document.querySelector("header nav").getBoundingClientRect();return r.width>=44&&r.height>=44&&r.right<=innerWidth+.5&&r.bottom<=n.top+.5}),"header switch fits beside the brand at 320px");
   await tg.click();assert.equal(await html.getAttribute("data-theme"),"dark","header switch turns dark mode on");assert.ok((await tg.getAttribute("aria-label")).startsWith("改為淺色顯示"));
   assert.notEqual(await tp.evaluate(()=>getComputedStyle(document.body).backgroundColor),"rgb(246, 247, 245)","page colours follow the mode");
   assert.ok(await tp.evaluate(()=>getComputedStyle(document.querySelector(".brand svg rect")).fill!==getComputedStyle(document.querySelector("header")).backgroundColor),"brand mark stays visible in dark mode");
   await tp.reload({waitUntil:"networkidle"});assert.equal(await html.getAttribute("data-theme"),"dark","choice kept after a reload");assert.equal(await html.getAttribute("data-theme-setting"),"dark");
   const pressed=()=>grp.locator("button").evaluateAll(bs=>bs.map(b=>b.getAttribute("aria-pressed")));
   assert.equal(await grp.getAttribute("role"),"group");assert.deepEqual((await grp.locator("button").allTextContents()).map(t=>t.trim()),["自動","淺色","深色"]);assert.deepEqual(await pressed(),["false","false","true"]);
   await grp.locator("button",{hasText:"淺色"}).click();assert.equal(await html.getAttribute("data-theme"),"light");assert.deepEqual(await pressed(),["false","true","false"]);
   await grp.locator("button",{hasText:"自動"}).click();assert.equal(await html.getAttribute("data-theme-setting"),"auto");assert.deepEqual(await pressed(),["true","false","false"]);assert.equal(await tp.evaluate(()=>localStorage.getItem("civiclens-theme")),null,"自動 clears the stored choice");
   assert.ok(await tp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"no sideways scroll with the display controls at 320px");await tx.close();
   const dx=await browser.newContext({viewport:{width:390,height:844},colorScheme:"dark"}),dp=await dx.newPage();dp.on("pageerror",e=>errors.push(String(e)));await dp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
   await dp.goto("http://127.0.0.1:8765/",{waitUntil:"networkidle"});assert.equal(await dp.locator("html").getAttribute("data-theme"),"dark","a dark device with no stored choice opens in dark mode");assert.equal(await dp.locator("footer [data-theme-choice] button[aria-pressed=true]").textContent(),"自動");
   // axe-core is not installed in CI; set AXE_JS to an axe.min.js path (or install axe-core) to run the dark-mode check
   const axeJs=process.env.AXE_JS||(()=>{try{return require.resolve("axe-core/axe.min.js")}catch{return ""}})();
   if(axeJs){await dp.locator("#directory").scrollIntoViewIfNeeded();await dp.locator(".person-row").first().waitFor();await dp.addScriptTag({path:axeJs});const v=await dp.evaluate(async()=>(await axe.run(document,{runOnly:["wcag2a","wcag2aa"]})).violations.map(x=>x.id+":"+x.nodes.length));assert.deepEqual(v,[],"axe in dark mode: "+v.join(", "))}else console.log("dark-mode axe check skipped (axe-core not found)");
   await dx.close()}
  {const fp=await ctx.newPage();fp.on("pageerror",e=>errors.push(String(e)));await fp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
   await fp.goto("http://127.0.0.1:8765/?county=01&office=council&district=1",{waitUntil:"networkidle"});await fp.locator(".person-row").first().waitFor();
   await fp.locator(".person-toggle").nth(5).focus();await fp.keyboard.press("Enter");
   assert.ok((await fp.evaluate(()=>document.activeElement?.dataset?.fkey||"")).startsWith("t"),"focus returns to the compare button after re-render");
   assert.ok((await fp.locator(".compare-bar").innerText()).includes("已選 1／3 人"),"sticky comparison bar");assert.ok(await fp.locator(".cb-go").isDisabled());
   assert.equal(await fp.locator("#office option[value=\"2\"]").evaluate(o=>o.hidden),true,"Taipei has no township elections, so that choice is hidden");
   assert.equal(await fp.locator(".cb-go").textContent(),"再選 1 人");
   assert.equal(await fp.locator("#explorer-status").getAttribute("role"),null);assert.equal(await fp.locator("#candidate-search-results").getAttribute("aria-live"),null);
   await fp.goto("http://127.0.0.1:8765/?county=05&office=chief&view=video",{waitUntil:"networkidle"});await fp.locator(".video-card").first().waitFor();
   assert.equal(await fp.locator(".video-card").count(),1,"one card per hearing: the schedule-only entry is merged into the video card");assert.ok((await fp.locator(".video-notes").textContent()).includes("影片查核說明"));
   await fp.close()}
  {// Back button: return to the same candidate row (own context: the clock installed above would freeze the restore timer)
   const bctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),bp=await bctx.newPage();bp.on("pageerror",e=>errors.push(String(e)));await bp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
   await bp.goto("http://127.0.0.1:8765/?county=01&office=council&district=1",{waitUntil:"networkidle"});await bp.locator(".person-row").nth(3).waitFor();await bp.locator(".person-row").nth(3).evaluate(e=>e.scrollIntoView({block:"start"}));await bp.waitForTimeout(300);
   const y0=await bp.evaluate(()=>scrollY);await bp.locator("#council-sum a").evaluate(a=>a.click());await bp.waitForURL(/results\.html/);await bp.goBack({waitUntil:"networkidle"});
   for(let i=0;i<30&&Math.abs((await bp.evaluate(()=>scrollY))-y0)>40;i++)await bp.waitForTimeout(100);const y1=await bp.evaluate(()=>scrollY);assert.ok(Math.abs(y1-y0)<=40,"back button returns to the same candidate row: "+y0+" vs "+y1);await bctx.close()}
  {// 「·」 separator lists (.seps): a wrapped item starts its line with no dot, flush with the first item; copied text keeps a space.
   const sx=await browser.newContext({viewport:{width:320,height:700}}),sp=await sx.newPage();sp.on("pageerror",e=>errors.push(String(e)));await sp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
   await sp.goto("http://127.0.0.1:8765/?county=01&office=chief",{waitUntil:"networkidle"});const row=sp.locator(".person-open",{hasText:"664,586 票"}).locator(".seps:not(.person-facts)");await row.waitFor();
   const geo=async()=>row.evaluate(s=>{const it=[...s.children].map(c=>{const r=document.createRange();r.selectNodeContents(c);const b=r.getClientRects()[0];return [Math.round(b.left),Math.round(b.top)]});return {it,clip:getComputedStyle(s).clipPath,txt:s.innerText}});
   let g=await geo();assert.ok(g.it[1][1]>g.it[0][1],"at 320px the share wraps below the votes");assert.ok(Math.abs(g.it[1][0]-g.it[0][0])<=1,"the wrapped share is flush with the votes: "+JSON.stringify(g.it));assert.match(g.clip,/inset/,"the list clips the dot at a line start");assert.equal(g.txt,"664,586 票 45.69%","copied text keeps a space and no hidden dot");
   await sp.setViewportSize({width:1280,height:800});await sp.waitForTimeout(150);g=await geo();assert.equal(g.it[1][1],g.it[0][1],"at 1280px votes and share share one line");assert.ok(g.it[1][0]-g.it[0][0]>60,"the dot sits between them");
   await sp.goto("http://127.0.0.1:8765/results.html",{waitUntil:"networkidle"});await sp.setViewportSize({width:390,height:800});await sp.waitForTimeout(150);
   const links=await sp.locator(".result-card .seps").last().evaluate(s=>[...s.querySelectorAll("a")].map(a=>{const b=a.getBoundingClientRect();return [Math.round(b.left),Math.round(b.top),a.textContent]}));
   assert.ok(links.length===3&&links[2][1]>links[0][1]&&Math.abs(links[2][0]-links[0][0])<=1,"the wrapped link starts flush on its own line: "+JSON.stringify(links));
   await sx.close()}
  {// Profile detail lines (職歷來源, 公開發言, 措施索引) are .seps lists too: no 「｜」 at a line edge, and a long item that wraps
   // inside itself keeps its later lines flush with its first (the dot hangs outside). Their fold headers, the compare
   // page's policy folds, the 影音 fold and 「本選區開票結果」 are 44px touch targets; the folds keep their outer height.
   const sx=await browser.newContext({viewport:{width:320,height:700},isMobile:true,hasTouch:true}),sp=await sx.newPage();sp.on("pageerror",e=>errors.push(String(e)));await sp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
   await sp.goto("http://127.0.0.1:8765/?county=01&office=council&district=1#directory",{waitUntil:"networkidle"});await sp.locator(".person-open").first().click();
   const fold=sp.locator(".profile-sec>div>details:not(.list-more)").first();await fold.waitFor();
   assert.deepEqual(await fold.evaluate(d=>[Math.round(d.getBoundingClientRect().height),Math.round(d.querySelector("summary").getBoundingClientRect().height)]),[50,44],"profile fold: 44px header in the old 50px frame");
   assert.ok(await sp.locator(".seat-block a").first().evaluate(a=>a.getBoundingClientRect().height>=44),"本選區開票結果 link is 44px");
   await sp.evaluate(()=>{for(const d of document.querySelectorAll("#directory details"))d.open=true});
   const lines=await sp.evaluate(()=>{const out={n:0,bad:[],bars:0};for(const s of document.querySelectorAll(".profile-sec .seps")){out.n++;for(const it of s.children){const r=document.createRange();r.selectNodeContents(it);const first=new Map();for(const b of r.getClientRects()){if(!b.width)continue;const k=Math.round(b.top);first.set(k,Math.min(first.get(k)??1e9,b.left))}const left=[...first.values()];if(left.length>1&&Math.max(...left)-Math.min(...left)>1)out.bad.push(it.textContent)}}
     out.bars=[...document.querySelectorAll(".profile-sec p")].filter(p=>p.textContent.includes("｜")).length;return out});
   assert.ok(lines.n>=8,"profile detail lines are .seps lists: "+lines.n);assert.deepEqual(lines.bad,[],"wrapped items stay flush");assert.equal(lines.bars,0,"no 「｜」 typed between items");
   for(let i=0;i<2;i++)await sp.locator("#explorer .person-toggle").nth(i).click();await sp.locator('[data-view="compare"]').click();
   const cf=sp.locator(".compare-fold").first();await cf.waitFor();
   assert.deepEqual(await cf.evaluate(d=>[Math.round(d.querySelector("summary").getBoundingClientRect().height),getComputedStyle(d).borderTopWidth]),[44,"0px"],"compare fold: 44px header, framed by its card only");
   await sp.locator('[data-view="video"]').click();const vn=sp.locator(".video-national");await vn.waitFor();
   assert.deepEqual(await vn.evaluate(d=>[Math.round(d.getBoundingClientRect().height),Math.round(d.querySelector("summary").getBoundingClientRect().height)]),[54,44],"video fold: 44px header in the old 54px frame");
   await sx.close()}
  {// Tablet compare and links into the page. (1) A link to #directory lands on it and stays there while the results above
   // are drawn. (2) Three-up, votes and shares sit on their own rows, so each share lines up (a six-figure count once
   // wrapped and pushed its share down 17px). (3) A closed policy fold does not stretch to an open neighbour. (4) A
   // licence note stays with its own image credit. (5) Placeholder text uses the muted colour (3.5:1 before, dark).
   for(const w of [768,1024]){const tx=await browser.newContext({viewport:{width:w,height:1000},isMobile:w<1024,hasTouch:w<1024}),tp=await tx.newPage();tp.on("pageerror",e=>errors.push(String(e)));await tp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
    await tp.goto("http://127.0.0.1:8765/?county=01&office=council&district=1#directory",{waitUntil:"load"});await tp.waitForTimeout(2500);
    const top=await tp.evaluate(()=>document.getElementById("directory").getBoundingClientRect().top);assert.ok(top>=0&&top<=24,w+"px: #directory stays at the top after the results load: "+top);await tx.close()}
   const tx=await browser.newContext({viewport:{width:720,height:1000},isMobile:true,hasTouch:true,colorScheme:"dark"}),tp=await tx.newPage();tp.on("pageerror",e=>errors.push(String(e)));await tp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
   await tp.goto("http://127.0.0.1:8765/?county=01&office=chief#directory",{waitUntil:"networkidle"});await tp.locator(".person-row").first().waitFor();
   assert.equal(await tp.evaluate(()=>getComputedStyle(document.getElementById("candidate-search"),"::placeholder").color),"rgb(169, 182, 187)","placeholder in the dark muted colour (#a9b6bb)");
   await tp.locator(".person-open").nth(4).click();await tp.locator(".profile-sources").first().evaluate(d=>d.open=true);
   assert.ok(await tp.evaluate(()=>[...document.querySelectorAll(".profile-sources .explorer-links>.small")].length===0),"licence notes sit inside their credit set");
   for(const i of [4,2,0])await tp.locator(".person-toggle").nth(i).click();await tp.locator('[data-view="compare"]').click();await tp.locator(".compare-head .compare-chip .pct").first().waitFor();
   const pct=await tp.evaluate(()=>[...document.querySelectorAll(".compare-head .compare-chip .pct")].map(x=>Math.round(x.getBoundingClientRect().top)));assert.ok(pct.length===3&&Math.max(...pct)-Math.min(...pct)<=1,"720px three-up: shares line up "+pct);
   const hs=await tp.evaluate(()=>{const f=[...document.querySelectorAll(".compare-card>.compare-fold")];f.forEach((d,i)=>d.open=i===0);return f.map(d=>Math.round(d.closest(".compare-card").getBoundingClientRect().height))});
   assert.ok(hs[0]>hs[1]*3&&hs[1]===hs[2],"closed folds keep their own height beside an open one: "+hs);
   await tx.close()}
  {// Compare cards share rows: with one candidate not elected, votes, shares and facts still line up across the cards (phone and desktop layouts).
   const cx=await browser.newContext({viewport:{width:360,height:780}}),cp=await cx.newPage();cp.on("pageerror",e=>errors.push(String(e)));await cp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
   await cp.goto("http://127.0.0.1:8765/?county=02&office=council&district=6",{waitUntil:"networkidle"});const tg=cp.locator("#explorer .person-row .person-toggle");await tg.first().waitFor();for(let i=0;i<3;i++)await tg.nth(i).click();
   await cp.locator('#explorer-nav button[data-view="compare"]').click();await cp.locator(".compare-chip .votes").nth(2).waitFor();
   const tops=()=>cp.evaluate(()=>[...document.querySelectorAll(".compare-chip")].map(c=>["person-name","votes","pct","person-facts"].map(k=>Math.round(c.querySelector("."+k).getBoundingClientRect().top))));
   for(const w of [360,1280]){await cp.setViewportSize({width:w,height:780});await cp.waitForTimeout(150);const t=await tops(),tags=await cp.locator(".compare-chip .elected-tag").count();
    assert.ok(tags>0&&tags<3,"the comparison mixes elected and not elected candidates");for(const r of t)assert.deepEqual(r,t[0],"compare cards line up at "+w+"px: "+JSON.stringify(t))}
   await cx.close()}
  {// V0.1.165: the compare bar that appears with the first choice leaves the pressed button in view (it had covered it near
   // the bottom of the window); leaving the comparison focuses the 候選人 tab (focus had fallen to the page); compare
   // headings nest under the directory title (h3) without a skip; the previous run is a .seps row (no 「・」 at a line end);
   // the home statistics table, which fits, adds no tab stop.
   const bx=await browser.newContext({viewport:{width:834,height:1194}}),bp=await bx.newPage();bp.on("pageerror",e=>errors.push(String(e)));await bp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
   await bp.goto("http://127.0.0.1:8765/?county=02&office=council&district=6#directory",{waitUntil:"networkidle"});const t5=bp.locator("#person-02-council-6-5 .person-toggle");await t5.waitFor();
   await t5.evaluate(e=>scrollBy(0,e.getBoundingClientRect().bottom-innerHeight+14));await t5.focus();await bp.keyboard.press("Space");await bp.locator(".compare-bar").waitFor();await bp.waitForTimeout(200);
   assert.ok(await bp.evaluate(()=>{const a=document.activeElement,q=document.querySelector(".compare-bar").getBoundingClientRect();return a.classList.contains("person-toggle")&&a.getBoundingClientRect().bottom<=q.top}),"the new compare bar leaves the pressed button in view");
   await bp.locator("#person-02-council-6-2 .person-toggle").click();await bp.locator(".cb-go").click();await bp.locator(".compare-sec").first().waitFor();
   // The comparison is kept in the address (view=compare&compare=…) and a reload shows it again; a list of one, or an
   // unknown candidate, falls back to the candidate list.
   {const q=new URL(bp.url()).searchParams;assert.deepEqual([q.get("view"),q.get("compare")],["compare","02-council-6-5,02-council-6-2"],"the comparison is in the address")}
   await bp.reload({waitUntil:"networkidle"});await bp.locator(".compare-sec").first().waitFor();
   assert.equal(await bp.locator("#compare-count").textContent(),"2","reload: the same two candidates");
   assert.equal(await bp.locator('#explorer-nav [data-view="compare"]').getAttribute("aria-pressed"),"true","reload: the compare tab is pressed");
   for(const bad of ["02-council-6-5","02-council-6-5,02-council-9-1"]){await bp.goto("http://127.0.0.1:8765/?county=02&office=council&district=6&view=compare&compare="+bad+"#directory",{waitUntil:"networkidle"});await bp.locator("#person-02-council-6-5").waitFor();
    assert.equal(await bp.locator("#compare-count").textContent(),"0",bad+": no comparison");assert.equal(new URL(bp.url()).searchParams.get("view"),null,bad+": the candidate list")}
   await bp.goto("http://127.0.0.1:8765/?county=02&office=council&district=6&view=compare&compare=02-council-6-5,02-council-6-2#directory",{waitUntil:"networkidle"});await bp.locator(".compare-sec").first().waitFor();
   // A candidate or comparison named in the address (without a #fragment) is scrolled to two frames after it is drawn;
   // scrolled in the same frame, the sections below counted as moved (0.08 to 0.93 at 390px).
   {const sx=await browser.newContext({viewport:{width:390,height:800},isMobile:true,hasTouch:true});
    for(const [q,sel] of [["?county=01&office=chief&candidate=01-chief-5","#person-01-chief-5"],["?county=13&office=council&district=3&view=compare&compare=13-council-3-1,13-council-3-2","#explorer"]]){
     const sp=await sx.newPage();sp.on("pageerror",e=>errors.push(String(e)));await sp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
     await sp.addInitScript(()=>{window.__ls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())__ls+=e.value}).observe({type:"layout-shift",buffered:true})});
     await sp.goto("http://127.0.0.1:8765/"+q,{waitUntil:"networkidle"});await sp.waitForFunction(s=>{const e=document.querySelector(s);if(!e)return false;const t=e.getBoundingClientRect().top;return t>=0&&t<innerHeight/3},sel,{timeout:8000});await sp.waitForTimeout(800);
     const ls=await sp.evaluate(()=>__ls);assert.ok(ls<0.01,q+": no layout shift on the way to the target ("+ls.toFixed(4)+")");await sp.close()}
    await sx.close()}
   assert.equal(await bp.evaluate(()=>document.documentElement.style.scrollPaddingBottom),"","no room is kept for the bar in the compare view");
   const lv=await bp.evaluate(()=>[...document.querySelectorAll("#explorer :is(h3,h4,h5,h6)")].map(h=>+h.tagName[1]));
   assert.ok(lv[0]===3&&lv.length>8&&lv.slice(1).every((n,i)=>n>=4&&n<=lv[i]+1),"compare headings nest under the directory title: "+lv.join(""));
   await bp.locator("#explorer-content>button",{hasText:"清除比較"}).press("Enter");await bp.waitForTimeout(200);
   assert.ok(await bp.evaluate(()=>{const a=document.activeElement,r=a.getBoundingClientRect();return a.dataset.view==="people"&&r.top>=0&&r.bottom<=innerHeight}),"leaving the comparison focuses the 候選人 tab, in view");
   assert.equal(await bp.locator("#explorer-live").textContent(),"已清除比較名單");
   assert.equal(await bp.locator(".compare-bar").count(),0,"the cleared list has no bar");
   await bp.goto("http://127.0.0.1:8765/?county=05&office=council&district=1#directory",{waitUntil:"networkidle"});await bp.locator(".person-open").nth(2).waitFor();await bp.locator(".person-open").nth(2).click();
   const pr=bp.locator(".prior-result").first();await pr.waitFor();
   assert.ok(await pr.evaluate(p=>p.classList.contains("seps")&&p.children.length===2&&!p.textContent.includes("・")),"the previous run is a .seps row");
   const st=await bp.evaluate(()=>{const w=document.querySelector(".stats-details .tablewrap");w.closest("details").open=true;return new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(()=>f([w.scrollWidth<=w.clientWidth,w.hasAttribute("tabindex")]))))});
   assert.deepEqual(st,[true,false],"the statistics table fits and adds no tab stop");
   await bx.close()}
  {// V0.1.166, phones: an indigenous district's place breaks after 「及」 and 「之」 (it had broken before its last character,
   // 「…原住｜民」); with the district list left open, 查看比較 brings the tabs to the top so the focused tab is on screen.
   const mx=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true}),mp=await mx.newPage();mp.on("pageerror",e=>errors.push(String(e)));await mp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
   await mp.goto("http://127.0.0.1:8765/?county=13&office=council&district=9#directory",{waitUntil:"networkidle"});await mp.locator(".person-row").first().waitFor();
   await mp.evaluate(()=>document.querySelector(".district-fold").open=true);
   const b14=mp.locator(".district-grid button",{hasText:"第14選舉區"});assert.deepEqual(await b14.locator(".pw").allTextContents(),["獅子鄉及","枋山鄉之","山地原住民"],"place pieces break after 及 and 之");
   for(const w of [360,390,430]){await mp.setViewportSize({width:w,height:740});await mp.waitForTimeout(100);
    assert.ok(await b14.evaluate(b=>{const n=b.lastElementChild.lastElementChild,r=document.createRange();r.setStart(n.firstChild,n.textContent.length-2);r.setEnd(n.firstChild,n.textContent.length);const t=[...r.getClientRects()].filter(q=>q.width).map(q=>Math.round(q.top));return new Set(t).size===1}),w+": the last two characters share a line")}
   await mp.setViewportSize({width:360,height:740});for(const i of [0,1])await mp.locator(".person-toggle").nth(i).tap();await mp.locator(".cb-go").tap();await mp.waitForTimeout(300);
   assert.ok(await mp.evaluate(()=>{const a=document.activeElement,r=a.getBoundingClientRect();return a.dataset.view==="compare"&&r.top>=0&&r.bottom<=innerHeight}),"with the district list open, the focused 比較 tab is on screen");
   // The results page: a snapshot that fails to load is said to have failed (not 「尚未取得」), and the districts summary is a .seps row.
   const rp2=await mx.newPage();await rp2.route("**/*",route=>{const u=route.request().url();return !u.startsWith("http://127.0.0.1:8765/")||u.includes("/data/results-snapshot.json")?route.abort():route.continue()});
   await rp2.goto("http://127.0.0.1:8765/results.html?county=01&office=chief",{waitUntil:"networkidle"});await rp2.locator("#result-rows tr").first().waitFor();
   assert.match(await rp2.locator("#result-data-status").textContent(),/^開票資料未能載入/);assert.match(await rp2.locator("#party-status").textContent(),/開票資料未能載入，當選席次暫不顯示/);
   await rp2.goto("http://127.0.0.1:8765/districts.html?county=13",{waitUntil:"networkidle"});await rp2.locator(".district-card").first().waitFor();
   assert.deepEqual(await rp2.locator("#summary.seps>span").allTextContents(),["屏東縣","16 個選舉區","55 席"],"districts summary is a .seps row");
   await mx.close()}
  {const dp=await browser.newContext({viewport:{width:320,height:700},isMobile:true,hasTouch:true}),pp=await dp.newPage();await pp.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
   await pp.goto("http://127.0.0.1:8765/results.html?county=02&office=chief",{waitUntil:"networkidle"});await pp.locator("#result-rows tr").first().waitFor();
   assert.ok(await pp.locator("#result-rows").evaluate(t=>{const w=t.closest(".result-table-wrap");return w.scrollWidth<=w.clientWidth}),"results table fits a 320px phone without sideways scroll");
   // The 111年 table too: 「（時任市長）」 may break once, so 「當選」 and 「未當選」 are not cut off (it was 18px too wide).
   await pp.locator("#history-rows tr").first().waitFor();assert.ok(await pp.locator("#history-rows").evaluate(t=>{const w=t.closest(".result-table-wrap");return w.scrollWidth<=w.clientWidth}),"previous-term table fits a 320px phone");
   // Tables that fit add no tab stop; one that does not fit (a 200px window) scrolls in a named region that takes focus (V0.1.165).
   assert.equal(await pp.locator(".result-table-wrap[tabindex],.result-table-wrap[role]").count(),0,"tables that fit a 320px phone add no tab stop");
   await pp.setViewportSize({width:200,height:700});await pp.waitForTimeout(200);
   assert.ok(await pp.locator("#result-rows").evaluate(t=>{const w=t.closest(".result-table-wrap");return w.scrollWidth>w.clientWidth&&w.tabIndex===0&&w.getAttribute("role")==="region"&&w.getAttribute("aria-label")==="候選人得票表，可橫向捲動"}),"a table that scrolls takes focus as a named region");
   await pp.setViewportSize({width:320,height:700});
   // A long party name in a row header wraps only between words (no 「聯｜盟」), and its accessible name has no gap or hidden character.
   await pp.goto("http://127.0.0.1:8765/results.html?county=02&office=council&district=3",{waitUntil:"networkidle"});await pp.locator("#result-rows tr").first().waitFor();
   const longTh=pp.locator("th",{hasText:"小民參政歐巴桑聯盟"}).first();await longTh.waitFor();
   assert.ok(await longTh.locator(".pw").count()>=2,"the party name is split into word spans");
   assert.ok(await longTh.evaluate(t=>t.getClientRects()[0].height>30&&[...t.querySelectorAll(".pw")].every(s=>[...s.getClientRects()].filter(r=>r.width>2).length===1)),"the name wraps at 320px, and only between words");
   // Read the name from the browser's accessibility tree, which screen readers use; Playwright's own name computation
   // (1.52, as pinned in CI) does not understand CSS alternative text (content:"\200b"/"").
   const axTree=await(await pp.context().newCDPSession(pp)).send("Accessibility.getFullAXTree");
   const longNames=axTree.nodes.filter(n=>n.role&&n.role.value==="rowheader"&&n.name&&/歐巴桑/.test(n.name.value)).map(n=>n.name.value);
   assert.ok(longNames.length&&longNames.every(n=>n==="小民參政歐巴桑聯盟"),"the row header keeps the plain party name as its accessible name: "+longNames.join("｜"));
   await pp.setViewportSize({width:1280,height:800});await pp.goto("http://127.0.0.1:8765/results.html?county=11&office=council&district=1",{waitUntil:"networkidle"});await pp.locator("#council-map svg").waitFor();
   assert.ok(await pp.locator(".result-side").evaluate(e=>e.classList.contains("stick")),"map column sticks when it fits the screen");await dp.close()}
  {// Announcements and failure states: each compare change is announced, a data file that fails says so instead of leaving a blank or a stale 「載入中」, and links laid out as flex keep their plain names.
   const fx=await browser.newContext({viewport:{width:390,height:844}}),fp=await fx.newPage();fp.on("pageerror",e=>errors.push(String(e)));let failing=null;
   await fp.route("**/*",route=>{const u=route.request().url();if(failing&&failing.test(u))return route.fulfill({status:404,body:""});return u.startsWith("http://127.0.0.1:8765/")?route.continue():route.abort()});
   await fp.goto("http://127.0.0.1:8765/?county=02&office=council&district=6",{waitUntil:"networkidle"});const tg=fp.locator("#explorer .person-row .person-toggle"),live=fp.locator("#explorer-live");await tg.first().waitFor();
   await tg.nth(0).click();assert.match(await live.textContent(),/^已加入比較：\S+（已選 1／3 人）$/,"adding a candidate is announced");
   await tg.nth(1).click();await tg.nth(2).click();assert.match(await live.textContent(),/^已加入比較：\S+（已選 3／3 人，已達上限）$/,"reaching the limit is announced");
   assert.ok(await tg.nth(3).isDisabled()&&(await tg.nth(3).getAttribute("aria-label")).endsWith("（最多比較 3 人）"),"a disabled toggle says why");
   await tg.nth(0).click();assert.match(await live.textContent(),/^已移出比較：\S+（已選 2／3 人）$/,"removing a candidate is announced");
   await fp.locator(".compare-bar .cb-clear").click();assert.equal(await live.textContent(),"已清除比較名單");
   assert.ok(await fp.evaluate(()=>document.activeElement.classList.contains("person-toggle")),"focus moves to a visible toggle once the bar is gone");
   failing=/\/data\/election-media\.json/;await fp.goto("http://127.0.0.1:8765/?county=02&office=council&district=6",{waitUntil:"networkidle"});await tg.first().waitFor();
   await fp.locator('#explorer-nav button[data-view="video"]').click();await fp.getByText("影音資料未能載入；請重新整理，或查閱下方中選會影音專區。",{exact:true}).waitFor();
   failing=/\/data\/results-map\.json/;await fp.goto("http://127.0.0.1:8765/",{waitUntil:"networkidle"});await fp.locator("#rm-status").getByText(/開票資料未能載入；稍後將自動重試/).waitFor();
   assert.equal(await fp.locator("#rm-status a").count(),1,"the failure message keeps its link to the official site");
   failing=/\/data\/council-maps\/(?!index)/;await fp.goto("http://127.0.0.1:8765/results.html?county=11&office=council&district=1",{waitUntil:"networkidle"});
   await fp.locator("#council-map .note").getByText("選區地圖未能載入；請由上方「議員選區」選單切換選區。",{exact:true}).waitFor();assert.ok(await fp.locator("#council-map").isVisible());
   failing=/\/data\/party-summary\.json/;await fp.goto("http://127.0.0.1:8765/results.html",{waitUntil:"networkidle"});await fp.locator("#party-status").getByText("政黨統計未能載入；不影響上方各選區結果。",{exact:true}).waitFor();
   assert.ok(await fp.locator("#party-rows").evaluate(b=>b.closest(".result-table-wrap").hidden),"the empty party table is hidden");failing=null;
   // A <wbr> inside an element whose text becomes its accessible name (a link, button, summary, header cell, heading,
   // caption or legend) adds a space to that name (「開啟 原始 PDF ↗」, 「資料 來源」); word spans (.pw, .zb) are used there instead.
   const Q="a,button,summary,label,th,h1,h2,h3,h4,h5,h6,caption,legend";
   for(const u of ["?county=05&office=chief&candidate=05-chief-1","?county=02&office=council&district=6","results.html?county=02&office=council&district=3","districts.html?county=02","gazettes.html?county=17&office=council","history-2024.html?county=02#regional","404.html"]){
    await fp.goto("http://127.0.0.1:8765/"+u,{waitUntil:"networkidle"});await fp.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=700){scrollTo(0,y);await new Promise(r=>setTimeout(r,40))}document.querySelectorAll("details").forEach(d=>d.open=true)});await fp.waitForTimeout(400);
    assert.deepEqual(await fp.evaluate(Q=>[...document.querySelectorAll("wbr")].map(w=>w.closest(Q)).filter(n=>n&&!n.hasAttribute("aria-label")&&!n.hasAttribute("aria-labelledby")).map(n=>n.textContent.trim()),Q),[],"no <wbr> inside a named element on "+u);
    // A descendant rule such as 「.explorer-head span」 would restyle the word spans of a heading (the title shrank to 12px).
    assert.deepEqual(await fp.evaluate(()=>[...document.querySelectorAll(".pw")].filter(s=>{const a=getComputedStyle(s),b=getComputedStyle(s.parentElement);return a.display!=="inline"||a.fontSize!==b.fontSize||a.color!==b.color||a.fontWeight!==b.fontWeight}).map(s=>s.parentElement.tagName+"#"+s.parentElement.id+":"+s.textContent)),[],"word spans keep their parent's type on "+u);
    if(u.startsWith("gazettes")||u.startsWith("history")){const ax=(await(await fx.newCDPSession(fp)).send("Accessibility.getFullAXTree")).nodes.filter(n=>n.name&&n.name.value).map(n=>n.name.value);
     assert.ok(u.startsWith("gazettes")?ax.includes("113年（2024）總統副總統及立法委員選舉公報 →")&&ax.includes("開啟原始 PDF ↗"):ax.includes("資料來源")&&ax.some(n=>/^開票結果 ↗/.test(n)),"names read as written on "+u)}}
   await fx.close()}
  const rp=await ctx.newPage();await rp.clock.install({time:new Date("2026-11-28T20:00:00+08:00")});
  await rp.route("**/*",route=>{const u=route.request().url();if(u.includes("/data/results-snapshot.json"))return route.fulfill({contentType:"application/json",body:JSON.stringify({version:"0.1.22",races:{"22-chief":{status:"final",source:"https://info.cec.gov.tw/vote2026/test",published_at:"2026-11-28T19:00:00+08:00",valid_votes:3000,candidates:[{id:"22-chief-1",name:"王忠銘",number:1,votes:1000,elected:false},{id:"22-chief-2",name:"曹爾元",number:2,votes:2000,elected:true}]}}})});return u.startsWith("http://127.0.0.1:8765/")?route.continue():route.abort()});
  rp.on("pageerror",e=>errors.push(String(e)));
  await rp.goto("http://127.0.0.1:8765/results.html?county=22&office=chief",{waitUntil:"networkidle"});
  await rp.locator("#result-rows tr.elected").getByText("66.67%",{exact:true}).waitFor();
  {const it=(await rp.locator("#result-data-status>.seps>span").allTextContents()).map(x=>x.replace(/\d[\d,／/:\s]*/g,"#"));assert.ok(it[0]==="開票完成"&&it.at(-1)==="資料時間 #臺灣時間","status items are a .seps list: "+it)}assert.ok(await rp.locator(".tools").isVisible(),"refresh tool stays while races remain unmarked");
  assert.equal(await rp.locator("#result-rows .party-sub").count(),2);
  await rp.close();
  // Before the polls close the same fixture must be ignored.
  const rq=await ctx.newPage();await rq.clock.install({time:new Date("2026-11-27T12:00:00+08:00")});
  await rq.route("**/*",route=>{const u=route.request().url();if(u.includes("/data/results-snapshot.json"))return route.fulfill({contentType:"application/json",body:JSON.stringify({version:"0.1.22",races:{"22-chief":{status:"final",source:"https://info.cec.gov.tw/vote2026/test",published_at:"2026-11-28T19:00:00+08:00",valid_votes:3000,candidates:[{id:"22-chief-1",name:"王忠銘",number:1,votes:1000,elected:false},{id:"22-chief-2",name:"曹爾元",number:2,votes:2000,elected:true}]}}})});return u.startsWith("http://127.0.0.1:8765/")?route.continue():route.abort()});
  await rq.goto("http://127.0.0.1:8765/results.html?county=22&office=chief",{waitUntil:"networkidle"});
  assert.equal(await rq.locator("#result-rows tr.elected").count(),0);
  assert.match(await rq.locator("#result-data-status").textContent(),/尚未取得可驗證官方票數/);
  await rq.close();
console.log("PASS: council deferred loading; chief deep link and policy summary; topic comparison; Penghu fallback; no page errors");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
