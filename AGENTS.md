# AGENTS.md — CivicLens 交接與作業規範

> 本文件為任何接手本專案的 AI 代理或人員而寫。內文以臺灣正體中文撰寫；指令、檔名與網址維持原文。
> This file is the handover guide for any AI agent or person taking over the project. It is written in Traditional Chinese (Taiwan); commands and paths are literal.

## 1. 專案是什麼、現在在哪裡

- **CivicLens**（https://civiclens.eugeneyip.net/ ，GitHub `EugeneYip/civiclens`）是中立的選舉資訊靜態網站，部署於 GitHub Pages，main 分支即正式網站。網站名稱為「**選舉資訊整合**」（V0.1.128 起；原名「11.28」），用於各頁標題、頁首、頁尾與預覽資訊，`tests/test_identity.py` 核對。
- **2026-11-28 選舉已結束，網站處於「歷史紀錄」模式**（V0.1.88 起）：
  - 全部 18,248 個投票所已開票完成（中選會 11/29 00:10）。
  - 中選會計票網站已於 00:21 標示全部 941 席當選人，本站依其「註記」顯示當選。
  - 12/2 已與中選會選舉資料庫正式結果逐區比對：當選人全部一致，臺北市長得票依正式結果更正。
  - 正式當選以中選會審定公告為準。
- 最早的下一場：**2028 年 1 月總統副總統及立法委員選舉**。沿用方式見 `docs/ELECTION_PLAYBOOK.md` 第七節。

## 2. 開工前必讀（依序）

1. 本文件。
2. `docs/ELECTION_PLAYBOOK.md`：完整作業手冊，包括原則、時程、官方來源、轉錄、開票夜、地圖、事故與教訓、沿用要點。
3. `docs/METHODOLOGY.md`：資料與查核規格，記錄每一類資料的來源與限制。
4. `CHANGELOG.md` 最後幾版：了解最近的變更。

## 3. 不可違反的原則

- **只用官方或可追溯來源**：中選會、選委會、法規資料庫、內政部。第三方資料只能輔助，且須標示來源與限制。
- **不推測**：
  - 不估算、不補值。
  - 當選以中選會標示為準。只有全部投票所送達後，才可依法規顯示「預計當選」，而且原住民選區不可逐區推估（婦女保障名額為全縣合併計算）。
  - 未取得的資料寫「尚未」，不寫「沒有」。
- **逐字與如實**：公報政見逐字轉錄。無法辨讀的公報要說明原因，不可猜字。
- **隱私**：私人電話與服務處地址不轉錄；身分證樣式字串一律擋下；原始轉錄檔不提交。
- **中立**：同意與不同意、各政黨採相同樣式；用語不帶立場。
- **驗證後才發布**：
  1. 單元測試與瀏覽器測試通過。
  2. 提交並推送開發分支。
  3. GitHub Actions 通過。
  4. 快轉 main。
  5. 實測正式網站，確認檔案與提交版本逐位元組相符。
- **不規避存取限制**：網站拒絕連線時（例如 403），不得偽造標頭繞過，應改用其他官方或可追溯來源。
- **對外文字**：網站內容與回報一律使用正式臺灣正體中文，嚴禁簡體字及大陸用語。

## 4. 環境與指令

```bash
python3 scripts/build.py                      # 由 scripts/template.html 產生 index.html（必須提交產生結果）
python3 -m unittest discover -s tests -v      # 單元測試（CI 同此指令；本機亦可用 python3 -m pytest -q）
node tests/test_results.cjs                   # 結果頁邏輯測試
python3 scripts/build_county_shards.py --check && python3 scripts/build_party_summary.py --check && python3 scripts/audit_coverage.py
```

瀏覽器測試需要 playwright-core 與 Chrome 或 Chromium，並先在本機啟動 HTTP 伺服器：

```bash
python3 -m http.server 8765 --bind 127.0.0.1 &
```

```bash
CHROME_BIN=/path/to/chrome node tests/browser_smoke.cjs
```

部署（commit 已推送至開發分支）：

```bash
scripts/ops/deploy.sh <SHA> index.html VERSION    # 等候 CI（ci_status.sh 讀 check-runs）→ 快轉 main → 輪詢正式網站，直到逐位元組相符
```

- **下載檔視為不可信資料**：每批放在獨立目錄，路徑以參數傳入，以 `python3 -I` 執行。
- **CI**（`.github/workflows/validate.yml`、`browser-smoke.yml`）：執行上述測試，並檢查 `index.html` 與建置結果一致。

## 5. 修改時的固定步驟

1. 修改原始檔（`scripts/template.html`、`scripts/*.js`、`scripts/style.css`、`data/*.json` 或產生器），**不要直接手改產生檔**：
   - `index.html` 由 `scripts/build.py` 產生。
   - `data/county/*.json` 由 `scripts/build_county_shards.py` 產生。
   - `data/results-map.json` 由 `scripts/build_results_map.py` 產生。
   - `data/council-maps/`、`data/taiwan-counties-map.json` 由地圖建置腳本產生。
2. 版本號：`VERSION`、`CHANGELOG.md` 新增一節、`README.md` 第 5 行。
   - 建議用 `scripts/ops/bump_version.sh X.Y.Z` 一次更新 `VERSION`、`README.md` 並重建 `index.html`（版本號會寫入首頁；漏建會使 CI 的 `git diff --exit-code -- index.html` 失敗，V0.1.108 曾發生）。
   - `explorer.js?v=` 由 build 自動帶入。
   - `results.html`、`districts.html`、`gazettes.html`、`history-2024.html`、`404.html` 內的 `reader.css?v=`、`results.js?v=`、`districts.js?v=`、`restore.js?v=` 需手動遞增，以避免瀏覽器快取（`tests/test_not_found_page.py` 核對 404 頁與結果頁之 `reader.css` 版本一致）。
3. 新增或調整功能時同步增修 `tests/`：Python 單元測試與 `tests/browser_smoke.cjs`。瀏覽器測試會擋下所有外部連線。
4. 在手機寬度 360/390/430 與桌面 1280 截圖檢視，確認無橫向溢出、無主控台錯誤，並以 axe 檢測無障礙。
5. 提交訊息使用英文祈使句，說明原因；分支依專案設定（2026 年為 `claude/gallant-newton-t611xj`），CI 通過後才快轉 main。

## 6. 主要檔案地圖

| 區塊 | 檔案 |
|---|---|
| 首頁 | `scripts/template.html` → `index.html`；`scripts/app.js`（倒數、開票地圖、公投開票）、`scripts/explorer.js`（候選人、比較、公報）、`scripts/phrase.js`（依詞斷行）、`scripts/style.css` |
| 其他頁 | `results.html` + `scripts/results.js`（結果、議員選區地圖）、`districts.html` + `scripts/districts.js`（選區與當選人）、`gazettes.html`、`404.html`（找不到頁面；GitHub Pages 於任何不存在之網址提供，故一律使用以 `/` 開頭之路徑）、`assets/reader.css`、`scripts/restore.js`（閱讀頁於重新整理與返回時回到原處） |
| 候選人資料 | `data/published-roster.json`、`data/national-roster-supplement.json`、`data/county/*.json`（分片） |
| 政見 | `data/chief-bulletin-policies.json`、`data/council-bulletin-policies.json`、`data/reviewed-council-policies.json`；工具 `scripts/transcription/`；指令範本 `docs/playbook/transcription-prompt.md` |
| 公投 | `data/referendum.json`（`scripts/build.py` 的 `render_ref`）、`data/referendum-result.json` |
| 開票 | `scripts/adapt_cec_vote.py` → `scripts/build_results_snapshot.py` → `data/results-snapshot.json`；`scripts/build_results_map.py`；`scripts/ops/refresh_results.sh` |
| 地圖 | `scripts/build_map_geometry.py`、`scripts/build_council_maps.py`（圖資：taiwan-atlas，源自內政部國土測繪中心） |
| 歷屆紀錄 | `history-2024.html` + `scripts/history.js` + `assets/history.css`；資料 `data/history-2024.json`（`scripts/import_national_2024.py` 自 db.cec.gov.tw 匯入，`tests/test_history_2024.py` 核對） |
| 2024 公報與影音 | `data/bulletins-2024/`（`scripts/import_bulletins_2024.py` 合併逐字轉錄，規則表含不刊登、略去與解析度註記；檢核工具 `scripts/transcription/check_text_layer_2024.py`）、`data/legislators-term11.json`（`scripts/import_ly_term11.py`，立法院資料開放平臺）、`data/history-2024-media.json`；測試 `tests/test_bulletins_2024.py` |
| 立委現況 | `data/term11-status.json`（`scripts/build_term11_status.py` 由立法院資料、113年結果與115年當選標示產生，`--check` 於單元測試核對；補選公告後人工填入 `BY_ELECTIONS` 並附中選會網址）；首頁 2024 區塊與摘要卡由 `scripts/build.py` 靜態產生 |
| 顯示模式 | `scripts/theme.js`（各頁 `<head>` 載入；首頁由 `scripts/build.py` 內嵌）設定 `html[data-theme]`；色彩變數在 `scripts/style.css`、`assets/reader.css` 開頭之 `:root` 與 `:root[data-theme="dark"]`，2024 頁另有 `--h-*`；新增顏色一律用變數，並以深色模式跑 axe（`tests/reader_theme_smoke.cjs`） |
| 預覽圖 | `assets/og-image.png`（1200×630，不含政黨顏色）由 `scripts/build_og_image.cjs` 以 HTML 渲染產生（需 `CHROME_BIN` 與 Noto Sans TC 字型目錄 `FONT_DIR`，字型不提交）；改名或增減選舉時重新產生 |

## 7. 已知陷阱（摘要，詳見手冊第六節）

- **CID 字型**：poppler 會把部分 CID 字型渲染成空白，轉錄覆核必須以 pdfium 交叉比對。
- **計票網站解析**：
  - 表頭規則須寫 `<th\b`，避免誤抓 `<thead>`。
  - 最終階段時間標籤會從「資料更新時間」改為「資料時間」。
  - 「註記」欄：◎ 當選、● 婦女保障當選、- 排擠、? 同票待抽籤、＜ 未達最低當選票數。
- **地圖**：圖形須保留內環（例如新北市環繞臺北市），並以 evenodd 填色。
  離島框（連江縣、金門縣）之標籤依地圖實際顯示寬度換算字級（`--k`，由 `scripts/app.js`、`scripts/history.js` 以 ResizeObserver 設定），上限 12 個地圖單位，超過即與金門島形重疊（V0.1.156）。
- **狀態用語**：瀏覽器測試的狀態判斷要涵蓋所有用語（開票中、投票所已全部送達、開票完成）。
- **圖片嵌入**：中選會登記照設有 `Cross-Origin-Resource-Policy: same-site`，其他網站無法嵌入，只能提供連結。
- **PDF 內嵌**：手機瀏覽器（及 `navigator.pdfViewerEnabled` 為 false 者）多無法在頁內翻閱 PDF；公報閱讀器在此情況不自動內嵌，改以「開啟原始 PDF」為主要動作。
  - 無 PDF 檢視器之平板與桌面亦比照手機版面，載入期間之預留由 `<main>` 開頭之內嵌腳本設定 `main[data-viewer=none]`（V0.1.162）；以瀏覽器測試模擬時，headless Chromium 之 `pdfViewerEnabled` 預設為 false，須明確設定。
  - 內嵌框之載入事件無法分辨 PDF 與錯誤頁，狀態列不可據以宣稱「已載入」；說明於開啟時即設定，其後不再變更，以免文字行數改變推移內嵌框。
  - 內嵌 PDF 無法列印，列印時不顯示內嵌框。
- **首頁延後載入**：網址未指定縣市時，候選人區（預設臺北市）要等捲動接近 `#directory` 才載入；首長政見資料要等展開候選人或開啟比較才下載。測試或截圖須先捲動到該區，或在網址帶 `county` 參數。
- **連結、按鈕、表頭內的斷行**：這些元素的文字會成為無障礙名稱，`<wbr>` 會使名稱多出空格（例如「小民參政歐巴桑 聯盟」）。`scripts/phrase.js` 改以 `span.pw` 包住詞段，再由 CSS 於兩段之間插入替代文字為空的零寬空格（`content:"\200b"/""`）；本身為 flex 或 grid 的連結與按鈕不處理，以免複製文字多出換行。標題（h1–h6）、`caption`、`legend` 亦同。手寫或程式產生之斷行請用 `span.pw`（`scripts/phrase.js` 不再細分）或 2024 頁之 `span.zb`，不要用 `<wbr>`；連結本身為 inline-flex 時，詞段須再包在單一 `span` 內，否則每段各成 flex 項目，名稱仍有空格。勿以「`.區塊 span`」之後代選擇器設定標題旁之說明文字，詞段會一併套用（V0.1.140 首頁候選人區標題曾縮為 12px），請改用子選擇器（`>`）。
- **測試中展開全部摺疊**：勿以 `locator("details").all()` 逐一展開；展開區域卡片會插入新的公報面板，使索引錯位，後段面板實際未展開。請於單一 `page.evaluate` 內以 `querySelectorAll` 展開，等候資料後再展開一次。
- **測試名稱以瀏覽器為準**：CI 固定 `playwright-core@1.52.0`，其 `getByRole` 名稱計算不支援 CSS 替代文字；驗證無障礙名稱時讀取瀏覽器無障礙樹（CDP `Accessibility.getFullAXTree`）。推送前可先以同版 Playwright 執行瀏覽器測試。
- **短引號詞與分隔點**：
  - 斷詞字典缺少部分詞語（如「載入」切為「載｜入」），`scripts/phrase.js` 因此不在「」內二至六字之詞語中插入換行點；「逐筆」「載入」則於任何位置均不斷開（V0.1.153），日後發現其他詞語可加入同一規則。
  - 連結或數值之間的「·」分隔（含狀態列中以「｜」「・」並列之多項資訊），請用 `.seps` 清單（每項包在 `span`，項間留一般空格），勿寫成文字「 · 」，以免分隔點懸在行首或行尾。`.seps` 之左側負邊界設為 `!important`，以免被區塊段落邊界（如 `.result-card p`）覆寫。
  - `.seps` 項目採懸掛縮排：項目本身折行時，各行左緣對齊，分隔點懸於左側並被裁切。資料列（日期、類別、狀態等）一律以 `.seps` 呈現，勿以 `join("｜")` 或 `join(" · ")` 串接（V0.1.153 首頁職歷來源與公開發言曾因此出現行首「｜」）。
  - 連結、按鈕、標題結尾之「↗」「→」由 `scripts/phrase.js` 以不換行之 `span.nw` 併入前一詞（文字不變）；`scripts/phrase.js` 不處理之文字（本身為 flex 之連結、僅含拉丁字之名稱如授權「CC BY-SA 4.0 ↗」），請在原始字串中以不換行空格（`\u00a0`）連接箭頭。
  - `scripts/phrase.js` 將最後僅一字之詞併入前一詞，並把僅一詞之連結、按鈕或標題名稱（如「自動」「第1選舉區」）亦包在單一 `.pw` 內，以免末行只剩一字或詞內斷開；因此凡含此類元素之區塊，均不可用「`.區塊 span`」設定說明文字（V0.1.145 首頁頁尾與選區標題曾因此變色），`tests/reader_theme_smoke.cjs` 核對詞段樣式與所在元素一致。
  - 不要對含拉丁字之文字使用 `word-break:break-all`，以免拆成「.pd／f」；網址清單除外。
- **觸控目標**：單獨之連結、按鈕、收合標題與選單高度至少 44 像素（段落內文字連結除外）。單獨成為一個 `.seps` 項目之連結亦屬單獨之連結，加上 `.tap`（`scripts/style.css`、`assets/reader.css`），箭頭以不換行空格連接（V0.1.168）。收合區塊以縮減上下內距維持原外框高度；表格內連結以負邊界擴大點選範圍而不增加列高；負邊界須以等量內距抵銷（`padding:7px 0;margin:-7px 0` 之類），勿僅靠 `min-height`，否則文字折行而超過最小高度時，負邊界會使下一行（如政黨名稱）疊入最後一行（V0.1.163）。可橫向捲動之表格容器僅於實際需要捲動時設定 `tabindex`、`role=region` 與名稱（`scripts/history.js`、`scripts/results.js`、`scripts/app.js`；後兩者以 ResizeObserver 判斷，標記中之屬性供不支援之瀏覽器使用，V0.1.165）。此類容器（`.result-table-wrap`）會裁去超出其範圍之焦點外框，故四周（上方除外）留 5 像素內距並以等量負邊界抵銷；另行設定其邊界時須一併保留（V0.1.164）。`tests/reader_theme_smoke.cjs` 核對。
- **最窄螢幕與文字間距**：最窄以 280 像素（折疊手機外螢幕）檢視，另以 WCAG 1.4.12 文字間距（行高 1.5、段距 2 倍、字距 0.12、詞距 0.16 倍字級）於 280、320、390、1280 像素檢視；內容不可超出其框或畫面，名稱與標籤不可於詞中斷開（V0.1.176，`tests/reader_theme_smoke.cjs` 核對）。
  - 並列之卡片或清單項目不以固定欄寬硬排：首頁統計數字為 flex 且 `min-width:max-content`，開票地圖縣市清單為 flex 且 `min-width:min-content`，兩欄放不下時自行換列；比較列之按鈕包在 `.cb-acts` 內，放不下時一併移至計數下方。
  - 本身為 flex 或 grid 之容器內，文字須另包一層 `span`（如 `partyLabel()` 之政黨名稱），`scripts/phrase.js` 才會依詞斷行，否則「三勢團結促進聯｜盟」；首頁頁首連結為 grid，改以 `white-space:nowrap` 並於放不下時換列。
  - 長句勿整句設為不換行（`span.nw`）：2024 紀錄頁「第11屆立法委員：2024年2月1日就職」改於冒號後分段。
  - 可橫向捲動之表格容器（`.result-table-wrap`、`.tablewrap`）須設 `position:relative`：儲存格內之隱藏文字（`.sr`、`.sr-only`）為絕對定位，容器未定位時，捲出畫面之儲存格會撐寬整頁。
- **讀者自訂之文字大小**：另以瀏覽器最小字型（16、20 像素）、Android 字型縮放（130%、150%、200%）與頁面縮放（130%、150%、200%；手機 200% 約為 195 像素寬）檢視（V0.1.177），並以瀏覽器之預設字型大小（Chrome、Firefox「大」20 像素、「最大」24 像素）檢視（V0.1.178）。
  - 字級與行高一律以 `rem` 指定（16 像素 = 1rem，如 13 像素寫 `.8125rem`），讀者調整預設字型大小時隨之放大；根元素（`html`、`:root`）不另設字級，腳本亦不以像素設定字級。地圖之 SVG 文字（`.cm-label`、`.rm-inset-label`、`.pm-inset-label`、`.hemi`）依地圖寬度換算，維持像素。`tests/test_font_units.py` 核對。
  - 版面斷點維持像素，預設 16 像素之版面因此不變；須隨讀者字級改變之斷點改用 `em`（媒體查詢之 `em` 即瀏覽器之預設字型大小，不受頁面樣式影響），如 2024 紀錄頁地圖僅於視窗高 `47.5em` 以上固定於表格旁。預設字型大小以 `Default/Preferences` 之 `{"webkit":{"webprefs":{"default_font_size":24}}}` 測試。
  - 最小字型須以實際偏好設定測試：於暫存設定檔之 `Default/Preferences` 寫入 `{"webkit":{"webprefs":{"minimum_font_size":20,"minimum_logical_font_size":20}}}`，以 `launchPersistentContext` 並指定完整 Chromium（`executablePath`）啟動；預設之 headless shell 不讀取此設定。
  - 最小字型下，`em` 依原指定字級計算（12.5 像素之 `max(20px,1.3em)` 仍為 20 像素），無單位之行高則依實際字級；會折行之連結請用無單位行高（如 `1.54`），勿用固定像素或 `em`，否則各行疊在一起。
  - 本身為 flex 之連結（44 像素觸控目標），文字一律包在單一 `span` 內，否則於 `word-break:normal` 下可於任意兩字間斷開（「中選｜會」）；閱讀頁頁首連結另設 `word-break:keep-all`，頁首標題與連結以 `flex:1 1 0`、`flex:1000 1 0` 加 `max-width:max-content` 分配寬度，放不下最長之詞時整列換行。
  - `scripts/phrase.js` 之 `SPLIT` 將斷詞器視為一詞之「中國國民黨」拆為「中國｜國民黨」，`GLUE` 使「縣（市）長」「鄉（鎮、市）長」等括號詞不於括號前後斷開；日後發現其他詞語可加入同一表。
  - 須隨字級改變之尺寸：最小字型不放大 `em`，但放大 `ch`、`ex` 與 `lh`。2024 紀錄頁之席次方格以 `max(20px,2ch + 4px)` 設定；地圖顯示方式按鈕與政黨公報面板之容器查詢以 `lh` 計算，所在元素之行高設為 1，使 `lh` 等於實際字級（內部文字另設行高）。各式前另寫一般值作為不支援時之備援。
  - 姓名放不下時整個移至下一列，不於姓名中斷開：2024 紀錄頁 `scripts/history.js` 之 `cname(n,cls,true)` 將二至五字之漢字姓名包為單一 `span.pw`；總統副總統與黨主席之姓名框以 flex 換列置於照片下方。
  - 首頁開票摘要之政黨席次清單（`.cs-body`）為容器查詢，容器寬度不足 17.5em 時改為單欄；容器查詢使第一個子元素之邊界不再與外層合併，已以 `.cs-body>.cs-bar{margin-top:0}` 抵銷。
  - 240 像素以下（手機 200%）之規則集中於 `scripts/style.css`、`assets/reader.css` 末段之 `@media(max-width:240px)`：區塊連結移至標題下方並依詞換行、縣市按鈕每列三個、公投樣張說明移至樣張下方、顯示模式之「顯示」自成一列。首頁立委現況表於此寬度改為於 `.t11-wrap` 內橫向捲動（容器承接表格原有邊界，預設寬度之版面不變）。
  - `tests/reader_theme_smoke.cjs` 以最小字型 20 像素核對頁首、政黨名稱、區塊連結與來源連結不於詞中斷開及行高，並核對各頁於 195 像素無橫向溢出；瀏覽器不套用偏好設定時記錄並略過前者。
- **列印與強制色彩**：
  - 列印一律以淺色配色輸出（`scripts/theme.js` 於 `beforeprint` 切換、`afterprint` 恢復）；站外連結後方附註網址（`.print-url`），連結之父元素為 flex 或 grid 時，連結與網址於列印期間併入 `span.print-pair`，以免網址自成一行；收合中之區塊不加網址（V0.1.169）；方法、來源與限制等簡短說明之摺疊加上 `data-print-open`，列印時展開、印後恢復（V0.1.166），長清單（如原始資料檔網址）不加；延後載入的預留高度須於 `@media print` 取消，以免印出空白頁。延後下載之區塊（如 2024 紀錄頁立委現況）另於瀏覽器閒置時下載，以免自頁首列印時缺漏（V0.1.161）；地圖、圖表與表格列於列印時不跨頁（`assets/reader.css`）；表尾（`tfoot`，「合計」）列印時改為 `table-row-group`，只於表格結尾印出一次，短表格加 `break-inside:avoid`（V0.1.170）；首頁之區塊標題與狀態列不與其後之地圖、席次分頁（`scripts/style.css`，V0.1.164）。
  - Windows 對比佈景主題（`forced-colors:active`）會清除背景色，但保留 SVG 地圖顏色。新增政黨色塊或比例條時，須加入各樣式表末尾 `forced-color-adjust:none` 規則；新增以背景色表示「已選取」之按鈕時，須加入同一區之 `Highlight` 規則。
- **政黨色**：寫於 `scripts/app.js`、`scripts/explorer.js`、`scripts/history.js`、`scripts/results.js`、`scripts/build.py` 五處，須一致；地圖、色塊與席次條直接置於卡片上，故每色對淺色與深色卡片均須達 3:1（`tests/test_party_colours.py` 核對；V0.1.158 國民黨藍由 #2f5ea8 改為 #3f6fc9）。選單外框等僅以框線辨識之元件亦同（`tests/test_contrast_tokens.py`）。深色底之比較列內，焦點外框改用 `--bar-focus`（淺色模式之 `--focus` 於其上僅 2.47:1）。
- **載入時之版面跳動**：各頁腳本以 `defer` 載入，常於首次繪製之後才執行；若由腳本保留空間，保留本身即造成跳動。須於首次繪製前保留：
  - 以 HTML 屬性加 CSS 保留（如 `main[data-pending]`、`main[data-loading]`），必要時於 `<main>` 開頭以內嵌腳本依網址判斷（2024 紀錄頁、公報閱讀器）；
  - 資料到達後，於同一工作內釋放保留並顯示實際內容；
  - `<noscript>` 須取消保留；屬性改由 `<main>` 開頭之內嵌腳本設定者，無 JavaScript 時本即無保留。
  - 高度隨資料而異、無法預留者（結果頁候選人表與席次、公報之多選區範圍），改為「隱藏而不移動」：載入期間以 `visibility:hidden` 隱藏其後全部內容（含頁尾），另以不會改變大小之元素顯示「讀取」（結果頁以 `::before` 佔位，公報閱讀器以空白之縣市選單），資料到達後於同一工作內一併顯示；另以 4 秒之 `reveal` 動畫作為腳本失效時之備援（V0.1.158）。隨後另行下載之資料（如立委現況、議員選區地圖）須併入首次下載，以免稍後插入而推移下方內容。2024 紀錄頁立委現況於接近畫面時才下載，其預留高度（`assets/history.css` 之 `#term11.t11-wait`）為 320 至 1920 像素逐一量測之實際高度（本機字型文泉驛正黑；其他字型行高不同，僅能近似）；該區文字或版面變更後須以同一環境重新量測改寫，`tests/history_smoke.cjs` 於 430、480、600 像素核對（本機相差須小於 1 像素，CI 容許 10%，V0.1.167）。
  2024 紀錄頁以網址片段（如結果頁之 `?county=NN#regional`）進站時，目標位於頁面中段，預留高度無法逐縣市相符，故載入期間以 `main.pre-jump`（由 `<main>` 開頭之內嵌腳本依 `location.hash` 設定）隱藏各區塊與頁尾，資料到達後一併顯示並回到目標（V0.1.160）。
  首頁以網址片段（如 `#directory`）進站時，目標常先於上方開票結果出現；V0.1.173 起，頁面於公投結果與縣市長地圖繪出或未能載入前以 `main.pre-jump` 隱藏（`scripts/template.html` 之 `<main>` 開頭設定，`scripts/app.js` 之 `settled()` 移除並移至目標，CSS 至多 4 秒），另保留 `scripts/app.js` 末段於讀者操作前（至多 10 秒）隨開票區高度變動將目標移回頂端之行為（V0.1.155）；開票區新增於資料到達後才插入之區塊時，須一併納入 `settled()` 之等候。由網址前往候選人或比較（無片段）時，`scripts/explorer.js` 於內容繪出兩個畫格後才捲動（`settled()`），與新內容同一畫格捲動會使下方區塊被計為位移（V0.1.172）。
  目標位於候選人區內時（`#directory`、候選人），V0.1.174 起頁面顯示後，候選人區之後各區塊與頁尾仍以 `main.dir-hold` 隱藏，直到 `scripts/explorer.js` 以影響首次畫面之全部檔案繪出（各檔以 `getJSON()` 下載並計數，全部到達或失敗後 `release()`；CSS 至多 4 秒）；1080×1920 直立螢幕原於此等區塊在畫面內時測得 0.10 至 0.15。候選人區新增影響首次畫面之資料檔時，請一律以 `getJSON()` 下載。
  重新整理與上一頁／下一頁（含手機重新開啟已釋放之分頁）：各頁於離開或隱藏時（`pagehide`、`visibilitychange`；手機於背景釋放分頁時不觸發 `pagehide`）記下畫面頂端之元素（`sessionStorage` 之 `civiclens-pos:` 加路徑與查詢字串），返回時於資料到達、頁面長回原高後移回該處，並設定 `window.civiclensRestoring`，各頁自身之片段或縣市捲動即讓位。閱讀頁（結果頁、議員選區頁、公報閱讀器、2024 紀錄頁）由 `scripts/restore.js` 處理（於 `phrase.js` 之後、該頁腳本之前以 `defer` 載入，於 ResizeObserver 回呼內與高度變動同一畫格捲動）；2024 紀錄頁之預留高度無法於頁面中段相符，返回時比照網址片段以 `main.pre-jump` 隱藏。首頁沿用 `scripts/app.js` 之版本，返回時亦以 `main.pre-jump` 隱藏，待公投、地圖及（位置在候選人區內或其下方時）候選人區繪出後（`settled('dir')`），於同一工作內移至原處（V0.1.174；原結果頁停在原處上方 850 至 1,070 像素，議員選區頁至多 760 像素，首頁位移 0.08 至 0.36，2024 紀錄頁 0.05 至 0.52）。新增頁面若於資料到達後才繪出內容，請一併載入 `scripts/restore.js`。
  寬度變動（手機轉向、平板分割畫面、桌面視窗縮放、瀏覽器縮放）時，瀏覽器之捲動錨定常固定另一元素，讀者原本閱讀之處最多移出畫面約 3,900 像素（2024 紀錄頁 1024→507 像素）。V0.1.175 起 `scripts/theme.js`（各頁皆載入，首頁內嵌）於每次捲動停止後記下畫面頂端之元素（以 `elementFromPoint` 取得；表格儲存格以其列代表，同高起始之外層區塊優先，略過 sticky 與 fixed 元素），寬度改變時於繪製前移回原高度，並於 0.3、0.8 秒後再校正一次（讀者先行捲動即停止）；僅高度改變（手機網址列）不處理。同一元素於讀者捲動前保持不變，故轉向後再轉回即回到原處。`tests/reader_theme_smoke.cjs` 核對。
  首頁以片段前往候選人區之後之區塊（`#referendum`、`#statistics`、`#sources`）時，若捲到目標後候選人區仍有一部分在畫面內（直立大螢幕之頁尾附近），`settled()` 另等候選人區繪出（`settled('dir')`）才顯示頁面；一般螢幕上候選人區在畫面外，不等候（V0.1.175）。
  以 Playwright 測試重新整理時勿開啟觸控模擬（`hasTouch`）：舊頁面卸載期間 `(pointer:coarse)` 會暫時不成立，`pagehide` 時量得之 44 像素觸控目標變為 36 像素，記下之位置因而偏差（實際手機不變）。
  依詞斷行（`scripts/phrase.js`）須於首次繪製前完成，否則行數改變即推移下方內容：閱讀頁以 `<head>` 內第一個 `defer` 並加 `blocking="render"` 載入；首頁內嵌於 `<body>` 末端並立即開始（V0.1.172，`tests/test_phrase_loading.py`、`tests/reader_theme_smoke.cjs` 核對）。新增頁面請照同一方式載入。
  `assets/reader.css` 以 `[hidden]{display:none!important}` 隱藏元素，覆寫時亦須加 `!important`。以 `tests/reader_theme_smoke.cjs` 之 layout-shift 量測驗證（延遲資料回應，並模擬 `navigator.pdfViewerEnabled`）。
  量測時須加總全部項目，不可排除 `hadRecentInput`：以 `isMobile` 模擬時，Chromium 將載入後約半秒內之位移標為「緊接輸入」，排除後即漏報（結果頁實為 0.57，V0.1.158 前測得 0）。
- **表格內之人名斷行**：結果頁候選人表與前屆表之姓名以 `scripts/results.js` 之 `nameWords()` 分段（漢字與羅馬拼音之間、「‧」「．」之後、空格、拼音之大寫字首，及無法解讀之中選會罕用字代碼前後），欄位以 `overflow-wrap:break-word` 為底，勿改回 `anywhere`，以免欄寬縮小而於拼音詞中斷開（V0.1.158）。
- **載入失敗之用語**：「尚未」僅用於確實尚未取得之資料（如開票前）；資料已取得而此次未能載入時寫「未能載入」（`scripts/results.js` 以 `data.snapshot.failed` 區分，V0.1.166）；V0.1.167 起各頁一律寫「未能載入」，不寫「載入失敗」「讀取失敗」；資料已載入而未通過檢核者寫「檢核未通過，暫不顯示」。
- **網址與畫面同步**：各頁以 `history.replaceState` 使網址參數與所示內容一致，重新整理或分享連結即顯示同一畫面。首頁：`county`、`office`、`district`、`candidate`（展開一位時）、`view`，比較時另有 `compare`（2 至 3 位代號，僅於還原時檢核屬於所示選區，V0.1.171）；議員選區頁、結果頁、公報閱讀器：`county` 等選單值；2024 紀錄頁：`county`（總統得票表所選縣市，亦決定區域立委縣市）、`reg`（區域立委縣市與 `county` 所決定者不同時）、`map`（地圖顯示方式，預設不記錄，V0.1.171）。新增可切換之檢視時，請一併寫入網址並於載入時還原。
- **中選會罕用字代碼**：選舉資料庫以 `@XXXXX@`（Unicode 碼位之十六進位）記載字碼表以外之字。資料檔照錄原文；顯示時由 `scripts/results.js` 之 `cecChars()` 轉為該碼位之標準等價字（NFC，如 U+2F97F 轉為「聰」U+8070），並於前屆結果表下方說明原代碼（V0.1.159）。日後於其他頁面顯示資料庫姓名時，請沿用同一函式。
- **改列前查重**：把政見改列為「非政見」之前，先確認同一文字未在其他段落出現。

## 8. 交接時的待辦

- 已完成（2026-12-02）：與中選會選舉資料庫正式結果逐區比對，243 個選區一致；臺北市長得票依正式結果更正（`scripts/verify_cec_db_2026.py`、`data/results-verification-2026.json`）。若日後另有審定公告更正，以同一程式重新比對。
- 立委出缺與補選：8 位現任區域立委當選 115 年縣市長。立法院資料出現離職後，重新執行 `scripts/import_ly_term11.py` 與 `scripts/build_term11_status.py`；中選會公告補選後，將日期與公告網址填入 `BY_ELECTIONS`，並重建 `index.html`。
- 2028 選舉前：依手冊第七節重新實測中選會各網站格式，擴充 adapter（總統、立委區域、原住民、不分區政黨票），並為立委選區地圖擴充村里切分處理。
- 每輪工作結束時，以正式臺灣正體中文回報：成果、驗證結果與限制。
