# 执行记录：GameDistribution SDK 构建目标

## 1. 构建目标与打包（AC-1）

- `scripts/build-platform.mjs`：允许 `gamedistribution`，输出 `dist-gamedistribution/`；默认语言英文（仅 taptap 默认 zh）；gameId 取 env `GD_GAME_ID` → `my-ai-config/aksk/daodun-dog.jsonc` 的 `GAMEDISTRIBUTION_GAME_ID` → 回退常量 `e4668c1945f3408d83771ca7531e9fa8`。
- `package.json`：新增 `build:gamedistribution` / `package:gamedistribution`，并加入 `package:all`（9 平台）。
- `scripts/package.mjs`：新增 GameDistribution 配置；校验 `GD_OPTIONS`、gameId 非空、`id="gamedistribution-jssdk"`、SDK 脚本只出现一次、不加载其他平台 SDK、不含隐藏文件、大小上限 100 MiB。
- 产物：`release/daodun-dog-gamedistribution.zip`（182185 字节 / 177.9 KiB，sha256 `4362605eb0524fd2e2035e3d6a4850fe6c33603ad8ec2690689a30d23a0a5a69`），zip 根目录直接是 `index.html`（另有 `i18n.json`、`assets/index-*.js`、`assets/style-*.css`，无隐藏文件）。

## 2. SDK 注入（AC-2）

- `vite.config.ts`：`gamedistribution` 为独立 BuildPlatform；仅该平台替换 `<!--PLATFORM_SDK-->` 为：
  - `<script>window.GD_OPTIONS={gameId:"...",onEvent:function(a){window.dispatchEvent(new CustomEvent('gd-sdk-event',{detail:a}));}};</script>`
  - `<script src="https://html5.api.gamedistribution.com/main.min.js" id="gamedistribution-jssdk" async></script>`
- 构建产物核验：`dist-gamedistribution/index.html` 含上述两段、gameId 为 `e4668c1945f3408d83771ca7531e9fa8`、SDK 仅一次、不含其他平台 SDK 字符串。
- `src/platform/adapter.ts` / `src/vite-env.d.ts`：PlatformId 与 `__PLATFORM__` 增加 `gamedistribution`。

## 3. SDK 事件（AC-3）

- 新增 `src/platform/gamedistribution.ts`：监听 `gd-sdk-event`；
  - `SDK_READY` → 就绪并兑现 initPromise（若 `gdsdk.showAd` 已在模块启动前存在则 init 立即就绪）；
  - `SDK_GAME_PAUSE` → `onBeforeAd`（主流程 `enterAdFreeze`：暂停引擎 + 静音），35s 兜底恢复；
  - `SDK_GAME_START` → `onAfterAd`（`leaveAdFreeze` 恢复）；旧版无 Promise 的 SDK 同时作为激励流程结束兜底；
  - `SDK_REWARDED_WATCH_COMPLETE` → 标记本次激励完整观看；
  - GDPR 事件忽略。
- 主流程启动时通过 `setPlatformAdHooks` 注册到 adapter → GD hooks；`initPlatform` 等待 GD 就绪（3s 超时后继续，SDK 晚到仍会补就绪）。

## 4. 广告位（AC-4）

- pre-roll：`src/main.ts` `startRound()` 中，GD 且 `canShowInterstitialAd()` 且当前在菜单且本次页面加载尚未展示过 pre-roll（`gdPrerollShown`）时：冻结 → `showInterstitialAd()`（`gdsdk.showAd()`）→ 结束后 `startRoundNow()`。
- mid-roll：结算页点「再来一局」（`startRound()` 且 phase=result）或「回主菜单」（`goHome()` 且 phase=result）时：冻结 → `gdsdk.showAd()` → 结束后进入新一局 / 回菜单。
- `maybeShowInterstitial()`：GD 构建在 `completedRounds += 1` 后直接返回，不在结算页自动弹插屏（GD 插屏必须在用户手势里调用，频控由 GD 自己控制）。
- rewarded：`canShowRewardedAd()` / `showRewardedAd('revive')` 增加 GD 分支 → `gdsdk.showAd('rewarded')`；`showGdRewarded()` 仅当 `SDK_REWARDED_WATCH_COMPLETE` 到达才返回 true（Promise 结算后留 150ms 余量；中途关闭/reject/异常/90s 超时返回 false），主流程沿用现有失败结算页「WATCH AD TO REVIVE」复活逻辑（单局一次，未发奖提示 `Watch the full video to revive.`）。
- 无 `gdsdk` / 广告拦截 / 无填充：`canShow*` 返回 false 或 showAd 失败静默降级，不阻塞游戏。

## 5. 测试与回归（AC-5）

- `npm run typecheck`：通过。
- `npm test`：7 个测试文件 54 条通过（新增 `src/platform/gamedistribution.test.ts` 8 条：无 SDK 降级、init 就绪/晚加载、暂停/恢复钩子与 GDPR 忽略、插屏 showAd() 成功/reject/throw、激励仅 WATCH_COMPLETE 发奖、中途关闭不发奖不阻塞、晚到事件余量、旧版无 Promise 的 GAME_START 兜底、同步抛错）。
- `npm run package:all`：9 个平台全部构建打包成功（审计既有无平台回归）。
- `npm run e2e:platforms`：全部通过；新增 GD 段 13 项检查（index.html 注入与唯一性、gameId/英文/ads+rewarded configured、首次开始 pre-roll 一次、宿主 SDK_GAME_PAUSE 冻结/SDK_GAME_START 恢复、第 1 局结算不自动弹插屏、再来一局 mid-roll、第 2 局结算仍不自动弹插屏、回主菜单 mid-roll、首局后不重复 pre-roll、失败结算显示 WATCH AD TO REVIVE、未完整观看不发奖且可重试、完整观看复活保留时间/得分、同局再次落败不显示复活按钮、无运行时错误）。

## 6. 文档与汇报

- 更新 `projects/game/PUBLISHING.md`（平台状态一览 GameDistribution 行、构建命令、GameDistribution 章节：构建/行为/验证/后续）、`README.md`（platform 列表、命令、已知限制）、`AGENTS.md`（9 平台）。
- 在 Raft 任务 `#bladebark:#5` 向 BBPublish负责人 回报结果并交接上传与 iframe 测试激活 SDK。
