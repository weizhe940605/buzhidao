<p align="center">
  <strong>iDuanJu Plugin Subscription Source</strong><br>
  378 short-drama / video / comic / novel / music plugins · a self-hostable mirror
</p>

<p align="center">
  <a href="README.md">简体中文</a> ·
  <a href="README.zh-Hant.md">繁體中文</a> ·
  <a href="README.en.md">English</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/plugins-378-blue" alt="plugins 378">
  <img src="https://img.shields.io/badge/updated-2026--12--14-informational" alt="updated 2026-12-14">
  <img src="https://img.shields.io/badge/upstream-EZJasonBoy%2FA123456-lightgrey" alt="upstream EZJasonBoy/A123456">
</p>

This repository is a **fork mirror** of [EZJasonBoy/A123456](https://github.com/EZJasonBoy/A123456), providing the plugin subscription source for [iDuanJu (i短剧)](https://github.com/my-name-is-alan/iDuanJu), an open-source multi-source iOS/Android/PC short-drama player. The app itself ships empty with no built-in sources — add the subscription below to see and install the 378 plugins. A **non-18+ subscription** (100 plugins, `adult: false` only) is also provided.

## Subscription URL

> In iDuanJu: **Sources → Subscription → Add Subscription**, then paste any of the URLs below.

### Full subscription (378 plugins)

**Primary (GitHub Pages, recommended)**

```
https://q1328044008.github.io/iduanju-zjuhe-subscription/sub_zjuhe_v4.json
```

Alternatives (identical content):

| Route | URL | Notes |
|:--|:--|:--|
| GitHub raw | `https://raw.githubusercontent.com/q1328044008/iduanju-zjuhe-subscription/main/sub_zjuhe_v4.json` | occasional timeouts from some networks |
| jsDelivr CDN | `https://cdn.jsdelivr.net/gh/q1328044008/iduanju-zjuhe-subscription@main/sub_zjuhe_v4.json` | CDN-cached, may lag a few minutes |
| Upstream original | `https://raw.githubusercontent.com/EZJasonBoy/A123456/main/sub_zjuhe_v4.json` | disappears if upstream repo is deleted or renamed |

### Non-18+ subscription (100 plugins)

Only plugins with `adult: false` — no adult plugins. It shares the same `v4/` packages with the full subscription, so both can be added at once without conflict.

**Primary (GitHub Pages, recommended)**

```
https://q1328044008.github.io/iduanju-zjuhe-subscription/sub_zjuhe_v4_nonadult.json
```

Alternatives (identical content):

| Route | URL | Notes |
|:--|:--|:--|
| GitHub raw | `https://raw.githubusercontent.com/q1328044008/iduanju-zjuhe-subscription/main/sub_zjuhe_v4_nonadult.json` | occasional timeouts from some networks |
| jsDelivr CDN | `https://cdn.jsdelivr.net/gh/q1328044008/iduanju-zjuhe-subscription@main/sub_zjuhe_v4_nonadult.json` | CDN-cached, may lag a few minutes |

> Every `manifest` in the index is a relative path (`v4/<plugin id>/<file>.idjplugin`), so all URLs above resolve correctly.

## Usage

1. Open iDuanJu → **Sources → Subscription → Add Subscription**.
2. Paste the primary URL and save.
3. Go back to the source list and refresh — 378 plugins appear. Tap a plugin to install it; the subscription only pulls the catalog, not all the packages.
4. 18+ plugins are hidden by default: unlock them under **Sources → Hidden Sources**, then refresh (restart the app if they still do not appear).
5. When a newer version appears in the subscription, refresh to see the update prompt.

## Contents

| Item | Value |
|:--|:--|
| Plugins | 378 |
| Types | video 289 · shortdrama 23 · comic 26 · music 31 · novel 7 · live 2 |
| Adult flag | adult 278 · non-adult 100 |
| Non-18+ subscription | 100 plugins (`adult: false` only, see `sub_zjuhe_v4_nonadult.json`) |
| Total size | about 15.1 MB |
| Last synced | 2026-12-16 (iDuanJu official subscription merged and deduped, `Z.` prefixes dropped, same-name groups keep 1 each, 378 plugins; JSON structure and integrity sha256 verified) |

## Repository layout

| Path | Contents |
|:--|:--|
| `sub_zjuhe_v4.json` | Subscription index (`name: 插件订阅源`, `_count: 378`) |
| `sub_zjuhe_v4_nonadult.json` | Non-18+ subscription index (`name: 插件订阅源 · 非 18+`, `_count: 60`), `adult: false` plugins only, manifests point to the same `v4/` packages |
| `v4/<id>/<file>.idjplugin` | 378 plugin packages, each a JSON `{"manifest": …, "files": {…}}` |
| `moyi/`, `duoduo/`, `v2/`, `new48/`, `netfix/` and ~290 single-plugin folders | Legacy batches from upstream / other subscriptions; not referenced by the current index |
| `README.md` / `README.zh-Hant.md` / `README.en.md` | Simplified Chinese, Traditional Chinese and English docs |
| `index.html` | Landing page served by GitHub Pages |

## FAQ

<details>
<summary>The subscription does not show plugins after refresh</summary>

Open the subscription URL in a browser first and confirm it returns JSON, not a 404. If the primary URL works, delete the subscription in the app and add it again. GitHub Pages and the app may both cache the old list.
</details>

<details>
<summary>A plugin fails to install, open or play</summary>

Usually the target site changed its layout, domain, or added a verification wall. Refresh the subscription to see if a newer version exists; otherwise the plugin needs an update from the upstream maintainer.
</details>

<details>
<summary>raw.githubusercontent.com fails to load</summary>

That host occasionally times out on some networks — it is a routing issue, not a dead link. Use the GitHub Pages URL or jsDelivr CDN instead.
</details>

## Relationship to upstream

- This repo is a fork of [EZJasonBoy/A123456](https://github.com/EZJasonBoy/A123456); `main` stays byte-identical to upstream when synced.
- After upstream updates, click **Sync fork → Update branch** on the repo page.
- The mirror does not auto-follow upstream; the latest commit in this repo is the reference.
- Snapshot 2026-12-18: upstream 401 → removed 老牛影视, YouTube, 足球直播, 咖啡体育 (397) → iDuanJu official subscription merged (4 replaced by official newer builds; 超短剧 kept once) → same-name groups keep 1 each, 13 removed (384) → 7 plugins with all domains unreachable removed (377) → 7 more returning only 5xx removed (370) → 「聚合源160」 subscription merged (160 plugins, 37 new after dedupe by id / domains / content) → 26 of its LX music sources (`com.idj.lx.*`, music) also added → new custom plugin 「黑料网」 (com.idj.ext.hlwl) → 378 total.

## Notes

- The plugin index and JS rules belong to upstream maintainer **Z聚合 (@yudu20)**; copyright remains with the original author and websites.
- **2026-12-31**: A re-check found 32 more plugins using a second guard name (`__jfGuard`) that the 2026-12-23 pass had missed; they are now no-op too and their versions bumped.
- **2026-12-23**: 315 of the Z聚合 v6 plugins embed a subscription-authorisation guard (`__zjuheGuard`) that fetched `auth/…json` from the now-deleted upstream repo `Z455588866/A123456`; after the upstream was deleted they all fail with `E_BANNED`. This repo removed that guard (no-op), recomputed each `integrity` hash and repointed every `update.url` to this repo (version +1), so all 378 plugins work standalone.
- This repo contains no media content — only plugin indexes and rule files.
- 4 plugins were removed at the maintainer's request — 老牛影视, YouTube, 足球直播 and 咖啡体育: their entries are gone from both subscription indexes and their plugin files are deleted from the repository.
- Plugin names no longer carry the upstream `Z.` prefix — each keeps its own original name. Same-name groups keep only one plugin each (the newer / fuller build); 13 removed in total.
- The [iDuanJu official subscription](https://my-name-is-alan.github.io/idj-plugins/subscription.json) is merged in: its 74 plugins were compared by **id, links (domains) and content** (58 same id: 43 identical, 11 ours newer, 4 replaced by official newer builds; 15 skipped as same site/implementation; 超短剧 collided by name and only one kept).
- Some plugins carry `adult: true`. Use them in compliance with local laws and for personal study only.
- The app [iDuanJu](https://github.com/my-name-is-alan/iDuanJu) is licensed under GPL-3.0; refer to its repository for license and trademark terms.
