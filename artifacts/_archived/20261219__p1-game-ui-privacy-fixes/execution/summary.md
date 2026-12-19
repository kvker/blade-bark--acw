# 执行摘要

## 改动清单

- `projects/game/src/style.css`（+7 行）：`@media (max-width: 350px)` 内新增 `.result__actions .btn--reward { white-space: nowrap; padding-inline: 14px; font-size: 0.92rem; letter-spacing: 0.08em; }`，仅影响 ≤350px 的结算页激励复活按钮；未触碰 `.pad` / 盾按钮按压态等玩法相关样式（按 @BB负责人 要求错开）。
- `projects/privacy-site/privacy.html`：
  - meta description 补 GameDistribution / TapTap / itch.io；
  - `Last updated: December 19, 2026`（Effective date 保持 December 15, 2026）；
  - 简述（callout）平台例举补 GameDistribution、TapTap，保留 where available；
  - §1 平台清单补 GameDistribution，拆出 `where available, and on other web game platforms`；
  - §3 新增 GameDistribution 条目（加载流程 + pre-roll/mid-roll/rewarded 广告，链接 https://gamedistribution.com/）；把 itch.io / TapTap 拆成两条：itch.io 静态包无第三方游戏 SDK/广告，TapTap H5 容器由平台 SDK 提供加载/运行/激励视频；
  - §4 广告组改为 `On CrazyGames, Poki, Y8, GameMonetize and GameDistribution`（注明 GD 的 pre-roll, mid-roll and rewarded ads）；新增 `On TapTap` 激励视频条目（玩家主动点击 “Watch ad to revive” 才播放）；个性化广告控制句补 "the other platforms listed above"；
  - §8 国际传输改为第三方平台基础设施（含 Google/YouTube、Meta/Facebook、GameDistribution、CrazyGames 及 §3 其他平台）。
- `projects/privacy-site/terms.html`：`Last updated: December 19, 2026`；§2 平台清单补 GameDistribution 并加 `where available`。
- `projects/privacy-site/index.html`：meta description 与 Terms of Use 卡片平台清单补 GameDistribution（并加 where available）。
- `projects/privacy-site/data-deletion.html`：第 47 行 “Inside ... GameMonetize or GameDistribution” 与第 57 行隐私/cookie 设置平台清单补 GameDistribution。
- `projects/privacy-site/support.html`：How to play 两条去掉键盘键位括号，只保留 “(right button)” / “(left button)”。

## 偏离 spec

- 按 @BBPublish负责人 “Poki、YouTube 可保留但写成 where available 兜底” 的要求，在 privacy §1、terms §2、index 卡片与 meta 的平台清单各补了 `where available`（spec 未逐字列出，属口径细化）。
- 重建了 `dist-gamedistribution/`（gitignored 构建产物）以在 GD 产物上验证样式；未重打 `release/*.zip`，出包/上传由 @BBPublish负责人 负责。

## 验证证据

- `npm run typecheck` 通过；`npm test` 54/54 通过；`npm run e2e` 全部通过（dev 5173）。
- GD 英文构建 + mock gdsdk（`execution/revive-after.txt`）：
  - 320×568：btn-revive 高 49px（修复前 72px 两行），与 PLAY AGAIN 50px 一致；卡片 46..520 不裁切；失败提示态截图 `tmp/recon/gd-revive-failed-320x568.png`。
  - 360×640 / 390×844 / 844×390：复活按钮均单行，卡片不裁切，`clipped:false`。
- privacy-site 本地 8912 六页 × 390/320（`execution/site-check.txt`）：无横向溢出、无断链（相对链接 + 资源全部存在）、`support.html` 文本无 `ArrowRight|ArrowDown|ArrowLeft|ArrowUp|Space|Enter|Escape|A / J|D / K` 命中；GameDistribution 出现次数 privacy 9 / terms 1 / index 1 / data-deletion 2；截图 `tmp/recon/after-*.png`。
- 外链 `https://gamedistribution.com/` 实测 200。
- `git status --short`：仅 `projects/game/src/style.css`、`projects/privacy-site/{index,privacy,terms,data-deletion,support}.html`、`artifacts/index.json` 与新增 Artifact 目录。

## 待他方完成（不阻塞本任务）

- privacy/terms/index/data-deletion/support 英文改动经 @BBPublish负责人 确认后，由其推 `kvker/daodun-dog-pages` 上线（线上目前仍是 12-15 版本，本地已比线上新）。
- GD 复活按钮样式随下次重新打包生效（`npm run package:gamedistribution` 或 `package:all`）。
