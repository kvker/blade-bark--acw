# 执行规格

## 1. GD 复活按钮窄屏（projects/game）

- 位置：`src/style.css` `@media (max-width: 350px)` 块。
- 规则：`.result__actions .btn--reward { white-space: nowrap; padding-inline: 14px; font-size: 0.92rem; letter-spacing: 0.08em; }`
- 约束：只影响 ≤350px 的复活按钮；不改变 351px+ 与横屏样式；不改文案/键。
- 验证：
  - `npm run typecheck`、`npm test`、`npm run e2e`（dev 5173 已起）。
  - 临时重新构建 gamedistribution 产物到 `dist-gamedistribution`（`npm run build:gamedistribution`）后，用 mock gdsdk 脚本测 320×568 / 360×640 / 390×844 / 844×390：按钮 rect 高度 ≤ 单行高度（~43–50px），`scrollWidth <= clientWidth`，卡片不裁切；截图留档到 `tmp/recon/after-*`。
  - 注：`dist-*`、`release/` 为 gitignore 构建产物，重建不影响 git status。

## 2. privacy-site 法律文本（本地修改，线上由 @BBPublish负责人 推送）

按 2026-12-19 口径：

- `index.html`：
  - meta description / og:description：平台表述加入 GameDistribution；保留 "survive 30 seconds" 不在本 P1 范围（P3 #12 另议）。
  - 卡片 Terms of Use 文案平台清单加 GameDistribution。
  - 其余卡片不动（导航/卡片改动属 P2 #4，未批准，不动）。
- `privacy.html`：
  - Last updated: December 19, 2026（Effective date 保持 December 15, 2026）。
  - meta description：平台清单加 GameDistribution、TapTap、itch.io。
  - 简述（callout）：平台 SDK 例举改为 "(including YouTube Playables, Facebook Instant Games, CrazyGames, Poki, Y8, GameMonetize, GameDistribution and TapTap, where available)"。
  - §1：published on YouTube Playables, Facebook Instant Games, CrazyGames, Poki, Y8, GameMonetize, GameDistribution, itch.io and TapTap, and, where available, other web game platforms。
  - §3：拆分 itch.io 与 TapTap 条目；新增 GameDistribution 条目（GD SDK 提供广告 pre-roll/mid-roll/rewarded，由 GD 及广告合作伙伴按 GD 隐私政策处理数据）。
  - §4：新增 TapTap 条目（平台 SDK 提供的激励视频，玩家主动点击「看视频复活」时播放）；GD 并入 "On CrazyGames, Poki, Y8 and GameMonetize" 组并注明 GameDistribution（pre-roll, mid-roll and rewarded）。
  - §8：改为各托管平台（含 Google/YouTube、Meta、GameDistribution、CrazyGames 等）按各自隐私政策与保障措施处理。
- `terms.html`：Last updated: December 19, 2026；§2 平台清单加 GameDistribution。
- `data-deletion.html`：Inside 平台段补 GameDistribution。

## 3. support.html

- How to play 两条列表项去掉键盘键位括号，只写左右按钮："Hold Shield (right button)"、"Tap Dagger (left button)"。

## 检查

- 抽取改动页纯文本，核对平台名出现位置与无键盘键位；链接存在性；本地 8912 移动端截图；`git status` 核对范围。
- 把 privacy/terms/index/data-deletion 的改动摘录（指向文件+关键句）发频道供确认。
