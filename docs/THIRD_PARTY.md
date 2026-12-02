# 民間資料及圖片授權

資料來源：台灣前進《2026 民間版選舉公報》 https://gazette2026.taiwangogo.tw/ 。[授權與整理流程](https://gazette2026.taiwangogo.tw/data-sources/)；[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。此來源為政治倡議組織，不是中選會；本網站無合作或背書關係。

本次以其11/2名冊逐選區號次比對臺北103人，保存原值及歧異；第四選區11筆學歷另列民間整理待官方核對，不覆蓋公報。變更為資料結構化、空格整理與比對。資料來源的無黨籍並非官方無推薦政黨的等義法律認定。

該站照片、政黨標誌與第三方原始文件明確排除於CC授權。使用者提供的兩個圖片URL留於待核清冊，不在首頁載入。已另找到 Wikimedia Commons 的兩張具政府網站開放宣告之公職肖像，以及三個標示公有領域的政黨識別圖案，詳細來源與使用條件見 [圖片清冊](../data/media-assets.json)。非本屆登記照；標誌僅用於政黨識別，可能另有商標或其他權利限制。其餘使用統一中性空白框，不偽造照片。未取得本屆登記照原始授權或完整第三方圖庫索引。外部圖檔未成功載入時移除 img，文字仍可讀。外部伺服器可能收到網路請求，已設定 no-referrer。

[臺北比對紀錄](../data/secondary-roster-audit.json)。全國補充名冊（`data/national-roster-supplement.json`）之輸入檔、雜湊值、問題清單與統計見[全國補充名冊匯入紀錄](../data/national-roster-audit.json)。

## V0.1.17
新增 7 位歷史公職肖像，採 Commons 檔案頁記載之政府網站開放宣告或 VRT 確認的 CC BY-SA 4.0，非本屆登記照。排除有授權爭議標示的黃世杰立委照。全國 22 縣市首長頁與比較表新增外部政策原始來源入口（2026 地方選舉官方來源觀測站；不代表本站已逐筆查核）。

## V0.1.21
新增新黨與台灣基進歷史政黨識別圖案（Commons 公有領域標示；另有標誌權利限制）；共5個標誌。新增內政部公開公職肖像來源匯入程式與前端支援，僅接受官方網域與姓名、縣市、號次相符紀錄；非本屆登記照。生成資料須通過獨立階段驗證才整合。第三方照片及標誌未獲授權者仍不複製。

內政部公職肖像匯入完成：10頁、866筆來源卡片、690人唯一配對（684議員候選人、6首長候選人），22縣市。加上既有29人，719個不同候選人ID有可嵌入照片網址；未逐張確認肖像或下載成功，官方原圖連結可失效。本屆登記照仍未批次授權。姓名只去除空白，不替換漢字；另排除不唯一或來源衝突者。第三方網站不收到照片請求，直接向內政部官方圖檔網域載入。

V0.1.22 圖片可用性抽查：724個圖檔項目（719肖像、5標誌），56個完成（51肖像、5標誌），全部可讀；52點陣圖、4 SVG。未抽查668張肖像，不推估有效率；每主機單線程、請求間隔1秒，不保留圖檔，僅保留技術查核結果。

## V0.1.26
- 官方資料：中選會115年選舉專區候選人 JSON（info.cec.gov.tw/vote2026/static/json/cand/），取得號次、姓名、推薦政黨、性別、出生年、出生地及登記照原檔路徑；原檔清單與 SHA-256 見 `data/cec-official-2026.json`。
- 照片：中選會公告之本屆登記照。中選會原檔因 Cross-Origin-Resource-Policy 限制無法跨站顯示，網頁改連結《2026 民間版選舉公報》轉成 WebP 的同一照片（該站說明採中選會原檔、未裁切調色）；本站不複製、不自建儲存。照片不在該站 CC BY 4.0 範圍，權利屬原權利人；用途為選民辨識候選人。
- 政黨標誌：22個政黨標誌連結自同站內政部登記圖檔（同樣不在其 CC 授權範圍）；既有5個 Commons 標誌優先使用。
- 資料來源：台灣前進《2026 民間版選舉公報》gazette2026.taiwangogo.tw，選區頁之候選人照片與標誌對應關係依 CC BY 4.0 註明出處。
- 配對規則：每一選區號次與姓名須一對一相符（僅容許空白、原住民族名分隔符號及單側省略羅馬拼音的差異），否則整個選區不採用。

## V0.1.109：2024 紀錄頁人物照片
依網站管理者指定，`history-2024.html` 使用下列維基共享資源照片（2024 年正副總統候選人，以及立委選舉時三黨黨主席）。本站縮小為 160 像素寬存於 `assets/people/2024/`，未作其他修改；頁面「照片來源」逐張標示作者、授權與原始檔案頁。清單與欄位見 `data/people-2024-photos.json`（`tests/test_people_photos.py` 核對）。黨主席資料取自維基百科「2024年中華民國立法委員選舉」條目，非中選會資料。

| 人物 | 檔案 | 作者 | 授權 |
|---|---|---|---|
| 賴清德 | [賴清德總統_1.jpg](https://commons.wikimedia.org/wiki/File:%E8%B3%B4%E6%B8%85%E5%BE%B7%E7%B8%BD%E7%B5%B1_1.jpg) | 總統府 | Attribution |
| 侯友宜 | [侯友宜市長肖像_2.jpg](https://commons.wikimedia.org/wiki/File:%E4%BE%AF%E5%8F%8B%E5%AE%9C%E5%B8%82%E9%95%B7%E8%82%96%E5%83%8F_2.jpg) | 新北市政府捷運工程局 | Attribution |
| 柯文哲 | [民眾黨創黨主席柯文哲2026年照片.jpg](https://commons.wikimedia.org/wiki/File:%E6%B0%91%E7%9C%BE%E9%BB%A8%E5%89%B5%E9%BB%A8%E4%B8%BB%E5%B8%AD%E6%9F%AF%E6%96%87%E5%93%B22026%E5%B9%B4%E7%85%A7%E7%89%87.jpg) | 苗栗縣政府行政處新聞科 | Attribution |
| 朱立倫 | [Eric_Chu_Chopped_2017.png](https://commons.wikimedia.org/wiki/File:Eric_Chu_Chopped_2017.png) | 新北市政府 | Attribution |
| 吳欣盈 | [吳欣盈肖像.jpg](https://commons.wikimedia.org/wiki/File:%E5%90%B3%E6%AC%A3%E7%9B%88%E8%82%96%E5%83%8F.jpg) | 立法院 | Attribution |
| 蕭美琴 | [蕭美琴副總統_1.jpg](https://commons.wikimedia.org/wiki/File:%E8%95%AD%E7%BE%8E%E7%90%B4%E5%89%AF%E7%B8%BD%E7%B5%B1_1.jpg) | 總統府 | Attribution |
| 趙少康 | [Jaw_Shaw-kong_Cropped.png](https://commons.wikimedia.org/wiki/File:Jaw_Shaw-kong_Cropped.png) | Jerrymonkey | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) |

