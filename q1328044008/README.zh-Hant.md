<p align="center">
  <strong>i短劇（iDuanJu）插件訂閱源</strong><br>
  378 個短劇 / 影視 / 漫畫 / 小說 / 音樂插件 · 可自託管的訂閱鏡像
</p>

<p align="center">
  <a href="README.md">简体中文</a> ·
  <a href="README.zh-Hant.md">繁體中文</a> ·
  <a href="README.en.md">English</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/%E6%8F%92%E4%BB%B6-378-blue" alt="插件 378">
  <img src="https://img.shields.io/badge/%E6%9B%B4%E6%96%B0-2026--12--14-informational" alt="更新 2026-12-14">
  <img src="https://img.shields.io/badge/%E4%B8%8A%E6%B8%B8-EZJasonBoy%2FA123456-lightgrey" alt="上游 EZJasonBoy/A123456">
</p>

本倉庫是上游 [EZJasonBoy/A123456](https://github.com/EZJasonBoy/A123456) 的 **fork 鏡像**，為 [i短劇（iDuanJu）](https://github.com/my-name-is-alan/iDuanJu) 提供插件訂閱源。i短劇 本體是空殼播放器，不內建任何片源；匯入下面的訂閱地址後即可看到 378 個插件並逐個安裝。另附一條只含 `adult: false` 的 **非 18+ 訂閱**（100 個插件）。

## 訂閱地址

> 在 i短劇 中：**片源管理 → 訂閱 → 新增訂閱**，貼上下面任意一條即可。

### 全量訂閱（378 個插件）

**主地址（GitHub Pages，推薦）**

```
https://q1328044008.github.io/iduanju-zjuhe-subscription/sub_zjuhe_v4.json
```

備用線路（內容相同）：

| 線路 | 地址 | 說明 |
|:--|:--|:--|
| GitHub raw 原始檔案 | `https://raw.githubusercontent.com/q1328044008/iduanju-zjuhe-subscription/main/sub_zjuhe_v4.json` | 直連偶發逾時 |
| jsDelivr CDN | `https://cdn.jsdelivr.net/gh/q1328044008/iduanju-zjuhe-subscription@main/sub_zjuhe_v4.json` | 走 CDN，更新可能滯後數分鐘 |
| 上游原始地址 | `https://raw.githubusercontent.com/EZJasonBoy/A123456/main/sub_zjuhe_v4.json` | 作者刪庫或改名後失效 |

### 非 18+ 訂閱（100 個插件）

只包含 `adult: false` 的插件，不含任何 18+ 插件；與全量訂閱共用同一批 `v4/` 插件包，兩條訂閱可同時新增、互不衝突。

**主地址（GitHub Pages，推薦）**

```
https://q1328044008.github.io/iduanju-zjuhe-subscription/sub_zjuhe_v4_nonadult.json
```

備用線路（內容相同）：

| 線路 | 地址 | 說明 |
|:--|:--|:--|
| GitHub raw 原始檔案 | `https://raw.githubusercontent.com/q1328044008/iduanju-zjuhe-subscription/main/sub_zjuhe_v4_nonadult.json` | 直連偶發逾時 |
| jsDelivr CDN | `https://cdn.jsdelivr.net/gh/q1328044008/iduanju-zjuhe-subscription@main/sub_zjuhe_v4_nonadult.json` | 走 CDN，更新可能滯後數分鐘 |

<details>
<summary>展開查看訂閱地址</summary>

```
# 全量（378 個插件）
https://q1328044008.github.io/iduanju-zjuhe-subscription/sub_zjuhe_v4.json

# 非 18+（100 個插件）
https://q1328044008.github.io/iduanju-zjuhe-subscription/sub_zjuhe_v4_nonadult.json
```

</details>

> 訂閱索引裡的 `manifest` 全部是相對路徑（`v4/<插件 id>/<檔案>.idjplugin`），所以上面任意一條線路都能正常解析到對應的插件包。

## 使用

1. 開啟 i短劇，進入 **片源管理 → 訂閱 → 新增訂閱**。
2. 貼上主地址並儲存。
3. 回到片源列表重新整理，即可看到 378 個插件；**點開需要的插件再安裝**，訂閱只是把目錄拉進來，不會一次裝齊全部。
4. 18+ 插件預設隱藏：在 **片源管理 → 隱藏片源** 中解鎖後重新整理；解鎖後仍看不到就重啟一次 App。
5. 之後訂閱裡有更高版本時，重新整理訂閱即可看到更新提示。

## 內容概覽

| 項目 | 數值 |
|:--|:--|
| 插件總數 | 378 |
| 類型分布 | video 289 · shortdrama 23 · comic 26 · music 31 · novel 7 · live 2 |
| adult 標記 | 成人 326 · 非成人 100 |
| 非 18+ 訂閱 | 100 個（僅 `adult: false`，見 `sub_zjuhe_v4_nonadult.json`） |
| 插件包總大小 | 約 15.1 MB |
| 最近同步 | 2026-12-16（已整合 iDuanJu 官方訂閱並去重、名稱去掉 `Z.` 前綴、同名插件每組只留 1 個，共 378 個；JSON 結構與 integrity sha256 全部通過） |

非成人插件示例：短劇合集、喜番短劇、紅果短劇、6789影視、星空影院、咕咚影院、飛快TV、低端影視、芽果、韓小圈、番茄小說、QQ 音樂、包子漫畫、MangaDex 等。

## 目錄結構

| 路徑 | 內容 |
|:--|:--|
| `sub_zjuhe_v4.json` | 訂閱索引（`name: 插件订阅源`，`_count: 378`），訂閱地址指向該檔案 |
| `sub_zjuhe_v4_nonadult.json` | 非 18+ 訂閱索引（`name: 插件订阅源 · 非 18+`，`_count: 60`），只含 `adult: false` 的插件，manifest 指向同一批 `v4/` 插件包 |
| `v4/<id>/<file>.idjplugin` | 378 個插件包，每個都是 `{"manifest": …, "files": {…}}` 的 JSON |
| `moyi/`、`duoduo/`、`v2/`、`new48/`、`netfix/` 及約 290 個單插件目錄 | 上游早期批次與其他訂閱的歷史檔案，目前訂閱不引用，可忽略 |
| `README.md` / `README.zh-Hant.md` / `README.en.md` | 簡體中文、繁體中文與英文說明 |
| `index.html` | 訂閱首頁（GitHub Pages 根頁），展示訂閱地址與複製按鈕 |

## 常見問題

<details>
<summary>重新整理訂閱後看不到插件</summary>

先用瀏覽器直接開啟訂閱地址，確認回傳的是 JSON（而不是 404 或錯誤頁）。若主地址正常，刪掉 App 裡的訂閱重新新增一次；GitHub Pages 或 App 都可能有快取。
</details>

<details>
<summary>某個插件裝不上、打不開或播放失敗</summary>

多半是目標站點改版、換網域或加上驗證。先重新整理訂閱看是否有新版本；仍不行說明該站點的介面已變，需要等上游作者更新插件。
</details>

<details>
<summary>raw.githubusercontent.com 載入失敗</summary>

該網域直連偶發逾時，屬於線路問題，不是連結失效。改用上面的 GitHub Pages 主地址或 jsDelivr CDN 地址即可。
</details>

## 與上游的關係

- 本倉庫為 [EZJasonBoy/A123456](https://github.com/EZJasonBoy/A123456) 的 fork，`main` 分支在同步時與上游逐位元組一致。
- 上游更新後，在倉庫頁點擊 **Sync fork → Update branch** 即可同步。
- 本倉庫不會自動跟隨上游更新，訂閱端請以倉庫最新提交為準。
- 2026-12-18 快照：上游 401 → 移除 老牛影視、YouTube、足球直播、咖啡體育 4 個（397）→ 整合 iDuanJu 官方訂閱（4 個換官方新版；超短劇同名只留 1 個）→ 同名插件每組只留 1 個，移除 13 個（384）→ 移除所有網域都連不上的 7 個（377）→ 移除只回傳 5xx 的 7 個（370）→ 整合「聚合源160」訂閱（160 個，按 id / 網域 / 內容去重後新增 37 個）→ 再加其中 26 個洛雪音源（`com.idj.lx.*`，music）→ 新增自寫插件「黑料網」（com.idj.ext.hlwl）→ 共 378 個。

## 說明

- 插件索引與 JS 規則檔案的作者為上游維護者 **Z聚合（@yudu20）**，版權歸原作者及原網站所有；本倉庫僅作鏡像備份。
- **2026-12-31**：複核發現另有 32 個插件用的是 `__jfGuard`（另一套命名）的驗證程式碼，12-23 那次沒涵蓋到，本次一併改為空操作並升版。
- **2026-12-23**：Z聚合 v6 的 315 個插件內嵌了「訂閱授權驗證」（`__zjuheGuard` / `__jfGuard` 两种命名，請求已刪除的 `Z455588866/A123456` 的 `auth/…json`），上游刪庫後這些插件全部報 `E_BANNED` 無法使用。本倉庫已移除這層驗證（改為空操作），重算 `integrity` 雜湊，並把 `update.url` 全部改指本倉庫，版本號 +1；現在 378 個插件可獨立使用，不再依賴上游。
- 本倉庫不包含任何影視、漫畫、小說或音樂內容，只存放插件索引與規則檔案。
- 本倉庫按維護者要求移除了 老牛影視、YouTube、足球直播、咖啡體育 4 個插件：兩個訂閱索引裡已刪除這些條目，倉庫內對應的插件檔案也已刪除。
- 插件名稱已去掉上游的 `Z.` 前綴，統一用插件自身的原名；同名插件每組只保留 1 個（保留版本較新/更完整的一個），共移除 13 個。
- 已整合 [iDuanJu 官方訂閱](https://my-name-is-alan.github.io/idj-plugins/subscription.json)：官方 74 個按 **id、連結（網域）、內容**比對去重（58 個同 id：43 個一致、11 個我們較新、4 個換官方新版；15 個同站點/同實作跳過；超短劇與已有同名只留 1 個）。
- 部分插件帶 `adult: true` 標記，請在遵守所在地法律法規的前提下使用，僅限個人學習研究。
- 上游應用 [iDuanJu](https://github.com/my-name-is-alan/iDuanJu) 採用 GPL-3.0 授權，其授權與商標條款以該專案倉庫為準。
