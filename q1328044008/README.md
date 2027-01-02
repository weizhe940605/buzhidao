<p align="center">
  <strong>i短剧（iDuanJu）插件订阅源</strong><br>
  378 个短剧 / 影视 / 漫画 / 小说 / 音乐插件 · 可自托管的订阅镜像
</p>

<p align="center">
  <a href="README.md">简体中文</a> ·
  <a href="README.zh-Hant.md">繁體中文</a> ·
  <a href="README.en.md">English</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/%E6%8F%92%E4%BB%B6-378-blue" alt="插件 378">
  <img src="https://img.shields.io/badge/%E6%9B%B4%E6%96%B0-2026--12--14-informational" alt="更新 2026-12-14">
  <img src="https://img.shields.io/badge/%E5%86%85%E5%AE%B9-%E7%9F%AD%E5%89%A7%20%C2%B7%20%E5%BD%B1%E8%A7%86%20%C2%B7%20%E6%BC%AB%E7%94%BB%20%C2%B7%20%E5%B0%8F%E8%AF%B4%20%C2%B7%20%E9%9F%B3%E4%B9%90-success" alt="内容类型">
  <img src="https://img.shields.io/badge/%E4%B8%8A%E6%B8%B8-EZJasonBoy%2FA123456-lightgrey" alt="上游 EZJasonBoy/A123456">
</p>

本仓库是上游 [EZJasonBoy/A123456](https://github.com/EZJasonBoy/A123456) 的 **fork 镜像**，为 [i短剧（iDuanJu）](https://github.com/my-name-is-alan/iDuanJu) 提供插件订阅源。i短剧 本体是空壳播放器，不内置任何片源；导入下面的订阅地址后即可看到 378 个插件并逐个安装。另附一条只含 `adult: false` 的 **非 18+ 订阅**（100 个插件）。

## 订阅地址

> 在 i短剧 中：**片源管理 → 订阅 → 添加订阅**，粘贴下面任意一条即可。

### 全量订阅（378 个插件）

**主地址（GitHub Pages，推荐）**

```
https://q1328044008.github.io/iduanju-zjuhe-subscription/sub_zjuhe_v4.json
```

备用线路（内容相同）：

| 线路 | 地址 | 说明 |
|:--|:--|:--|
| GitHub raw 原始文件 | `https://raw.githubusercontent.com/q1328044008/iduanju-zjuhe-subscription/main/sub_zjuhe_v4.json` | 国内直连偶发超时 |
| jsDelivr CDN | `https://cdn.jsdelivr.net/gh/q1328044008/iduanju-zjuhe-subscription@main/sub_zjuhe_v4.json` | 走 CDN，更新可能滞后数分钟 |
| 上游原始地址 | `https://raw.githubusercontent.com/EZJasonBoy/A123456/main/sub_zjuhe_v4.json` | 作者删库或改名后失效 |

### 非 18+ 订阅（100 个插件）

只包含 `adult: false` 的插件，不含任何 18+ 插件；与全量订阅共用同一批 `v4/` 插件包，两条订阅可同时添加、互不冲突。

**主地址（GitHub Pages，推荐）**

```
https://q1328044008.github.io/iduanju-zjuhe-subscription/sub_zjuhe_v4_nonadult.json
```

备用线路（内容相同）：

| 线路 | 地址 | 说明 |
|:--|:--|:--|
| GitHub raw 原始文件 | `https://raw.githubusercontent.com/q1328044008/iduanju-zjuhe-subscription/main/sub_zjuhe_v4_nonadult.json` | 国内直连偶发超时 |
| jsDelivr CDN | `https://cdn.jsdelivr.net/gh/q1328044008/iduanju-zjuhe-subscription@main/sub_zjuhe_v4_nonadult.json` | 走 CDN，更新可能滞后数分钟 |

<details>
<summary>展开查看订阅地址</summary>

```
# 全量（378 个插件）
https://q1328044008.github.io/iduanju-zjuhe-subscription/sub_zjuhe_v4.json

# 非 18+（100 个插件）
https://q1328044008.github.io/iduanju-zjuhe-subscription/sub_zjuhe_v4_nonadult.json
```

</details>

> 订阅索引里的 `manifest` 全部是相对路径（`v4/<插件 id>/<文件>.idjplugin`），所以上面任意一条线路都能正常解析到对应的插件包。

## 使用

1. 打开 i短剧，进入 **片源管理 → 订阅 → 添加订阅**。
2. 粘贴主地址并保存。
3. 回到片源列表刷新，即可看到 378 个插件；**点开需要的插件再安装**，订阅只是把目录拉进来，不会一次装齐全部。
4. 18+ 插件默认隐藏：在 **片源管理 → 隐藏片源** 中解锁后刷新；解锁后仍看不到就重启一次 App。
5. 之后订阅里有更高版本时，刷新订阅即可看到更新提示。

## 内容概览

| 项目 | 数值 |
|:--|:--|
| 插件总数 | 378 |
| 类型分布 | video 289 · shortdrama 23 · comic 26 · music 31 · novel 7 · live 2 |
| adult 标记 | 成人 326 · 非成人 100 |
| 非 18+ 订阅 | 100 个（仅 `adult: false`，见 `sub_zjuhe_v4_nonadult.json`） |
| 插件包总大小 | 约 15.1 MB |
| 最近同步 | 2026-12-16（已整合 iDuanJu 官方订阅并去重、名称去掉 `Z.` 前缀、同名插件每组只留 1 个，共 378 个；JSON 结构与 integrity sha256 全部通过） |

非成人插件示例：短剧合集、喜番短剧、红果短剧、6789影视、星空影院、咕咚影院、飞快TV、低端影视、芽果、韩小圈、番茄小说、QQ 音乐、包子漫画、MangaDex 等。

## 目录结构

| 路径 | 内容 |
|:--|:--|
| `sub_zjuhe_v4.json` | 订阅索引（`name: 插件订阅源`，`_count: 378`），订阅地址指向该文件 |
| `sub_zjuhe_v4_nonadult.json` | 非 18+ 订阅索引（`name: 插件订阅源 · 非 18+`，`_count: 60`），只含 `adult: false` 的插件，manifest 指向同一批 `v4/` 插件包 |
| `v4/<id>/<file>.idjplugin` | 378 个插件包，每个都是 `{"manifest": …, "files": {…}}` 的 JSON |
| `moyi/`、`duoduo/`、`v2/`、`new48/`、`netfix/` 及约 290 个单插件目录 | 上游早期批次与其他订阅的历史文件，当前订阅不引用，可忽略 |
| `README.md` / `README.zh-Hant.md` / `README.en.md` | 简体中文、繁体中文与英文说明 |
| `index.html` | 订阅首页（GitHub Pages 根页），展示订阅地址与复制按钮 |

## 常见问题

<details>
<summary>刷新订阅后看不到插件</summary>

先用浏览器直接打开订阅地址，确认返回的是 JSON（而不是 404 或错误页）。若主地址正常，删掉 App 里的订阅重新添加一次；GitHub Pages 或 App 都可能有缓存，等待几分钟再刷新。
</details>

<details>
<summary>某个插件装不上、打不开或播放失败</summary>

多半是目标站点改版、换域名或加了验证。先刷新订阅看是否有新版本；仍不行说明该站点的接口已变，需要等上游作者更新插件。单集失效与整站失效要分开看：前者通常是详情页规则变化，后者多是域名或接口变更。
</details>

<details>
<summary>订阅里版本号比已安装的高，但没提示更新</summary>

订阅只是目录，安装过的插件才会出现在「已安装」里。回到插件列表刷新一次，或在订阅页手动检查更新。
</details>

<details>
<summary>raw.githubusercontent.com 加载失败</summary>

该域名国内直连偶发超时，属于线路问题，不是链接失效。改用上面的 GitHub Pages 主地址或 jsDelivr CDN 地址即可。
</details>

<details>
<summary>想要一次装齐 / 离线备份</summary>

订阅只负责目录。需要离线一次装齐可以在本仓库的 [Actions](https://github.com/q1328044008/iduanju-zjuhe-subscription/actions) 或本地脚本中自行打包，或直接使用 i短剧 的「订阅」功能按需安装。本仓库不提供单独的合并导入包，以免与上游不一致。
</details>

## 与上游的关系

- 本仓库为 [EZJasonBoy/A123456](https://github.com/EZJasonBoy/A123456) 的 fork，`main` 分支在同步时与上游逐字节一致，未做额外提交（除本说明文件外）。
- 上游更新后，在仓库页点击 **Sync fork → Update branch** 即可同步；或在拉取后覆盖本地即可。
- 本仓库不会自动跟随上游更新，订阅端请以仓库最新提交为准。
- 2026-12-18 快照：上游 401 → 移除 老牛影视、YouTube、足球直播、咖啡体育 4 个（397）→ 整合 iDuanJu 官方订阅（4 个换官方新版；超短剧同名只留 1 个）→ 同名插件每组只留 1 个，移除 13 个（384）→ 移除所有域名都连不上的 7 个（377）→ 移除只返回 5xx 的 7 个（370）→ 整合「聚合源160」订阅（160 个，按 id / 域名 / 内容去重后新增 37 个）→ 再加其中 26 个洛雪音源（`com.idj.lx.*`，music）→ 新增自写插件「黑料网」（com.idj.ext.hlwl）→ 共 378 个。

## 说明

- 插件索引与 JS 规则文件的作者为上游维护者 **Z聚合（@yudu20）**，版权归原作者及原网站所有；本仓库仅作镜像备份。
- **2026-12-31**：复核发现另有 32 个插件用的是 `__jfGuard`（另一套命名）的验证代码，12-23 那次没覆盖到，本次一并改为空操作并升版（含 黑料不打烊、熟女汇、18AV、围观短剧、MissAVt、正妹AV、AVTop10、女优大全、云播短剧、情色短剧、探花视频、海角乱伦、亚洲素人、大哥视频、爱果短剧、黄火短剧、5LXTV、utv8、av6k、清纯富婆、星芽、绿果短剧、黄瓜短剧、4KVM、国产聚合、短剧合集、清纯人妻、好莱污、321AV、河马剧场…）。
- **2026-12-23**：Z聚合 v6 的 315 个插件内嵌了「订阅授权验证」（`__zjuheGuard` / `__jfGuard` 两种命名，请求已删除的 `Z455588866/A123456` 的 `auth/…json`），上游删库后这些插件全部报 `E_BANNED` 无法使用。本仓库已移除这层验证（改为空操作），重算 `integrity` 哈希，并把 `update.url` 全部改指本仓库，版本号 +1；现在 378 个插件可独立使用，不再依赖上游。
- 本仓库不包含任何影视、漫画、小说或音乐内容，只存放插件索引与规则文件。
- 本仓库按维护者要求移除了 老牛影视、YouTube、足球直播、咖啡体育 4 个插件：两个订阅索引里已删除这些条目，仓库内对应的插件文件也已删除。
- 插件名称已去掉上游的 `Z.` 前缀，统一用插件自身的原名；同名插件每组只保留 1 个（保留版本较新/更完整的一个），共移除 13 个。
- 已整合 [iDuanJu 官方订阅](https://my-name-is-alan.github.io/idj-plugins/subscription.json)：官方 74 个按 **id、链接（域名）、内容**比对去重（58 个同 id：43 个一致、11 个我们较新、4 个换官方新版；15 个同站点/同实现跳过；超短剧与已有同名只留 1 个）。
- 部分插件带 `adult: true` 标记，请在遵守所在地法律法规的前提下使用，仅限个人学习研究。
- 插件能否使用取决于目标站点状态，与本仓库无关；上游停止维护后，已有插件仍可继续使用，但不会再收到更新。
- 上游应用 [iDuanJu](https://github.com/my-name-is-alan/iDuanJu) 采用 GPL-3.0 许可，其许可与商标条款以该项目仓库为准。
