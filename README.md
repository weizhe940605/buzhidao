# idj-plugins

自用 i短剧插件订阅备份。

- 备份日期：2026-12-07
- 插件数量：131 个
- 每个插件目录含原样 `manifest.json` + 对应 `.js`，SHA256 已在备份时校验通过

## 我的订阅地址（在 App 里添加这个）

```
https://raw.githubusercontent.com/gumenglanhu/idj-plugins/main/sub.json
```

`duo.json` 与 `sub.json` 内容相同。

## 目录结构

```
sub.json / duo.json        # 订阅文件，manifest 指向本仓库 raw 链接
plugins/<slug>/            # 每个插件一个目录
  <slug>-manifest.json
  <slug>.js
```

## 注意

- 本仓库为公开仓库，订阅链接无需登录即可访问。
- 插件为第三方作品，仅作自用备份；上游更新后需重新同步。
