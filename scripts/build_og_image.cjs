// Render assets/og-image.png (1200×630, the link preview image) from HTML: the site name, both elections on record,
// the main features, and the county outline map from data/taiwan-counties-map.json (no party colours).
// Usage: CHROME_BIN=/path/to/chrome FONT_DIR=/path/to/@fontsource/noto-sans-tc/files node scripts/build_og_image.cjs [OUT]
// FONT_DIR holds Noto Sans TC woff2 files (SIL Open Font License; npm @fontsource/noto-sans-tc); the font only draws the
// PNG and is not committed. Latin text uses the installed Inter font when present.
const {chromium}=require("playwright-core");
const fs=require("fs"),path=require("path");
const ROOT=path.resolve(__dirname,".."),OUT=process.argv[2]||path.join(ROOT,"assets/og-image.png");
const FONT_DIR=process.env.FONT_DIR;
if(!FONT_DIR||!fs.existsSync(FONT_DIR)){console.error("set FONT_DIR to the Noto Sans TC woff2 directory");process.exit(1)}
const map=JSON.parse(fs.readFileSync(path.join(ROOT,"data/taiwan-counties-map.json"),"utf8"));
const inset=new Set(map.insets.map(x=>x.code));
const paths=Object.entries(map.counties).filter(([code])=>!inset.has(code)).map(([,c])=>`<path d="${c.d}"/>`).join("");
const face=w=>`@font-face{font-family:"Noto Sans TC";font-weight:${w};src:url("file://${path.join(FONT_DIR,`noto-sans-tc-chinese-traditional-${w}-normal.woff2`)}") format("woff2")}`;
const chips=["候選人政見全文","開票結果與當選人","縣市及議員選區地圖","第11屆立委現況"];
const html=`<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><style>
${[500,700,900].map(face).join("")}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#f5f5f3;font-family:"Inter","Noto Sans TC",sans-serif;color:#1f2d33;font-feature-settings:"tnum"}
.card{position:absolute;inset:46px;background:#fff;border:2px solid #e3e5e1;border-radius:28px;overflow:hidden}
.text{position:absolute;left:50px;top:52px;width:700px}
.brand{display:flex;align-items:center;gap:26px}
.logo{width:92px;height:92px;flex:none}
h1{font-size:84px;font-weight:900;letter-spacing:.03em;line-height:1}
.el{margin-top:34px;display:grid;grid-template-columns:auto 1fr;gap:12px 18px;align-items:baseline}
.y{font-size:30px;font-weight:700;color:#3d6a74}
.e{font-size:31px;font-weight:700;line-height:1.25}
.chips{display:flex;flex-wrap:wrap;gap:12px;margin-top:34px;width:640px}
.chip{font-size:24px;font-weight:700;padding:9px 20px;border-radius:999px;background:#edf1ef;border:2px solid #d7dfdc}
.foot{position:absolute;left:50px;bottom:36px;font-size:22px;font-weight:500;color:#58676d;white-space:nowrap}
svg.map{position:absolute;right:34px;top:30px;width:300px;height:476px}
svg.map path{fill:#d3dfdb;stroke:#fff;stroke-width:1.1;stroke-linejoin:round;fill-rule:evenodd}
</style></head><body><div class="card">
<div class="text">
 <div class="brand"><svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="13" fill="#20343e"/><g fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 32h34v20H15zM23 32l5-19 18 5-4 14M26 40h12"/></g></svg><h1>選舉資訊整合</h1></div>
 <div class="el"><span class="y">2026</span><span class="e">115年地方公職人員選舉暨公投第22案</span><span class="y">2024</span><span class="e">113年總統副總統及立法委員選舉</span></div>
 <div class="chips">${chips.map(c=>`<span class="chip">${c}</span>`).join("")}</div>
</div>
<div class="foot">CivicLens · civiclens.eugeneyip.net　資料來源：中央選舉委員會、立法院</div>
<svg class="map" id="map" preserveAspectRatio="xMidYMid meet"><g id="g">${paths}</g></svg>
</div></body></html>`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:["--no-sandbox"]});
 const page=await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1});
 const tmp=path.join(require("os").tmpdir(),"civiclens-og.html");fs.writeFileSync(tmp,html);
 await page.goto("file://"+tmp);await page.evaluate(()=>document.fonts.ready);
 await page.evaluate(()=>{const b=document.getElementById("g").getBBox(),m=4;document.getElementById("map").setAttribute("viewBox",`${b.x-m} ${b.y-m} ${b.width+2*m} ${b.height+2*m}`)});
 const loaded=await page.evaluate(()=>[...document.fonts].filter(f=>f.family.includes("Noto")&&f.status==="loaded").length);
 if(loaded<3){console.error("Noto Sans TC did not load ("+loaded+" of 3 weights)");process.exit(1)}
 await page.screenshot({path:OUT});await browser.close();fs.unlinkSync(tmp);console.log("wrote",path.relative(ROOT,OUT));
})();
