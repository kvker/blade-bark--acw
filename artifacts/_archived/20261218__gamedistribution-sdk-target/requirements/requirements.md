# 需求与完成标准

## 来源

- Raft 任务：`#bladebark:#5`（创建者 @BBPublish负责人，来源 msg `c2da340a`，2026-12-18 17:42Z；重复任务 `#bladebark:#6` 已作废关闭）。
- 原文要点：智深让 BBPublish负责人 接手 GameDistribution 发布；GD 后台条目已建好（gameId `e4668c1945f3408d83771ca7531e9fa8`，EDIT 已存），GD 要求游戏包接入它的 SDK 才能上传过审；代码侧新增 `gamedistribution` 构建目标并接入 GD SDK。

## 完成标准

- [x] AC-1: 新增 `GAME_PLATFORM=gamedistribution` 构建目标 → 输出 `dist-gamedistribution/`；`npm run package:gamedistribution` 产出 `release/daodun-dog-gamedistribution.zip`（zip 根目录是 index.html，不含隐藏文件）；`package:all` 也包含；默认英文。
- [x] AC-2: 仅 GD 构建在 `index.html` `<head>` 注入（只加载一次）`window.GD_OPTIONS = { gameId, onEvent }` 与官方 SDK script（`https://html5.api.gamedistribution.com/main.min.js`，`id="gamedistribution-jssdk"`）；gameId 支持 env `GD_GAME_ID`，其次 `GAMEDISTRIBUTION_GAME_ID`（my-ai-config），回退已知 gameId 常量；不加载其他平台 SDK。
- [x] AC-3: 事件处理：`SDK_GAME_PAUSE` → 暂停 + 静音；`SDK_GAME_START` → 恢复；GDPR 事件忽略；`SDK_REWARDED_WATCH_COMPLETE` 用于发奖判定。
- [x] AC-4: 广告位（用户手势里调用 `gdsdk.showAd`，`typeof gdsdk !== 'undefined' && gdsdk.showAd` 兜底，失败静默降级）：pre-roll 在首次从菜单点「开始守夜」时 `gdsdk.showAd()`；mid-roll 在结算页「再来一局 / 回主菜单」时 `gdsdk.showAd()`（不在结算页自动弹）；rewarded 在 GD 构建的失败结算页显示「观看视频复活」，点它 `gdsdk.showAd('rewarded')`，仅收到 `SDK_REWARDED_WATCH_COMPLETE` 才发奖复活（不完整观看不复活，单局一次）。
- [x] AC-5: `npm run typecheck`、`npm test`、`npm run package:all`（9 平台）、`npm run e2e:platforms`（含 mock GD）通过；更新 PUBLISHING/README/AGENTS；出包后通知 BBPublish负责人 上传。
