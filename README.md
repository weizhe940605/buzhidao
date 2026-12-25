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
9889680/                   # iduanju-plugins 上游镜像
```

`9889680/` 每天北京时间 03:00 自动同步上游
[`9889680-pixel/iduanju-plugins`](https://github.com/9889680-pixel/iduanju-plugins)，也可在
GitHub Actions 中手动运行 `Sync 9889680 upstream`。

## 注意

- 本仓库为公开仓库，订阅链接无需登录即可访问。
- 插件为第三方作品，仅作自用备份；上游更新后需重新同步。

## zhangxiansheng9531 upstream mirror

`zhangxiansheng9531/` mirrors [`zhangxiansheng9531/iduanju-plugins`](https://github.com/zhangxiansheng9531/iduanju-plugins) each day at 03:00 China Standard Time. Changes are automatically committed to `main`; the workflow can also be started manually from GitHub Actions.