# Blade & Bark 隐私与条款站点

面向海外玩家的静态法律页面，已部署到 GitHub Pages 公开仓库 `kvker/daodun-dog-pages`（2026-12-15 上线）。

## 文件

- `index.html`：游戏信息首页与入口
- `privacy.html`：隐私政策（YouTube Playables 与 Facebook Instant Games 的 SDK、广告、本地存储说明）
- `terms.html`：使用条款
- `data-deletion.html`：数据删除说明（Facebook 数据删除网址可填这个）
- `support.html`：支持页（App Store Support URL 可填这个）
- `404.html`、`robots.txt`、`.nojekyll`
- `assets/style.css`、`assets/og.png`、`assets/icon.png`

全部链接为相对路径，可在 `https://kvker.github.io/<repo>/` 子路径正常访问。上线后对应 URL：

- `https://kvker.github.io/daodun-dog-pages/privacy.html`
- `https://kvker.github.io/daodun-dog-pages/terms.html`
- `https://kvker.github.io/daodun-dog-pages/data-deletion.html`
- `https://kvker.github.io/daodun-dog-pages/support.html`

## 本地预览

```bash
cd projects/privacy-site
python3 -m http.server 8912
# 打开 http://127.0.0.1:8912/
```

## 部署

已上线；后续更新推到 `main` 分支即可（GitHub Pages 已启用 `Deploy from a branch: main / (root)`）：

```bash
git clone git@github.com:kvker/daodun-dog-pages.git /tmp/daodun-dog-pages
rsync -a --delete --exclude .git --exclude README.md ./ /tmp/daodun-dog-pages/
cd /tmp/daodun-dog-pages && git add -A && git commit -m "feat: 初始化 Blade & Bark 隐私与条款页" && git push -u origin main
```

门户配置已登记在 `my-ai-config/aksk/daodun-dog.jsonc`。
