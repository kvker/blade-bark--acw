# 执行摘要：举盾动作化（点按举盾）

- 任务：Raft `#bladebark:#7`（来源 `#bladebark:0b41c18e`，智深 2026-12-19 01:09Z 提出、01:27Z thread 确认方案一）。
- 目标：把举盾从「按住持续状态」改为「点按一次性动作」，破除一直举盾、见竖劈再点刺击的作弊；智深补充：前摇/判定/收招三段都按难度比例缩放。

## 1. 配置与难度（AC-3）

- `projects/game/src/config.ts`：`player` 新增 `shieldStartupMs: 100`、`shieldActiveMs: 400`、`shieldRecoveryMs: 160`（普通基准，总 660ms）。
- `projects/game/src/game/difficulty.ts`：`applyDifficulty` 新增对 `player.shieldStartupMs/shieldActiveMs/shieldRecoveryMs` 按 `DIFFICULTY_SCALE` 同倍率缩放（round）：
  - easy ×2 → 200 / 800 / 320；normal ×1 → 100 / 400 / 160；hard ×0.75 → 75 / 300 / 120；hell ×0.5 → 50 / 200 / 80。
  - 难度说明更新：敌人前摇/收招 + 玩家举盾三段；玩家刺击动作与随机间隔不变。
- 举盾应对刺击的按下时机窗口（距命中帧）：easy 约 120–920ms、normal 60–460ms、hard 45–345ms、hell 30–230ms。

## 2. 引擎（AC-1 / AC-2 / AC-5）

- `projects/game/src/game/types.ts`：新增 `PlayerShieldSnapshot { elapsed, startup, activeEnd, total, active }`；`PlayerSnapshot.shieldHeld` 删除，改为 `shield: PlayerShieldSnapshot | null`。
- `projects/game/src/game/engine.ts`：
  - 删除 `setShieldHeld`；新增 `pressShield()`：仅在 playing 且无举盾/刺击动作时排队一次举盾动作；长按/连点在动作期间忽略、不缓存。
  - `pressThrust()` 新增：举盾动作/排队期间忽略（不能盾切刺）；`tick` 中刺击动作创建也要求 `shieldAction === null`（刺击期间按盾忽略、不缓存）。
  - 举盾动作记录 `startedAt/startup/activeEnd/total`；格挡判定 `isBlockingAt(enemyHitAt)`：命中帧相对动作开始的偏移落在 `[startup, activeEnd]` 才格挡；动作到时自动结束。
  - 快照：举盾动作全程 `mode='shield'`、`shield` 快照；`blocking=true` 仅判定窗内；`blocking/active` 由 `isBlockingAt` 计算。
- 规则保持：竖劈命中时判定窗内举盾仍为 `shield_broken`，否则 `sliced`；刺击 60/200/300ms 与竖劈抢攻逻辑不变；复活/暂停/重开清空举盾动作与队列。

## 3. 输入与界面（AC-4 / AC-5）

- `projects/game/src/main.ts`：盾按钮从按住改为点按——pointerdown 调 `engine.pressShield()`（pointerup 只清按压态）；移除 `heldBlockKeys`/`shieldPointer*`/`updateShieldInput` 与 keyup 处理；键盘盾键（`d/k/→/↓/Space`）keydown（非 repeat）调 `pressShield()`；新增读屏/键盘 `click`（detail===0）触发；`releaseInputs` 只清指针与按压样式。
- 渲染 `src/render/player.ts` 无需改动：仍读 `snapshot.player.blocking`，`blockBlend`（damp 24/s）在 100ms 前摇内抬盾、判定窗内保持、收招落盾。
- 文案：`locales/en.json`（rule1Sub `Tap Shield`、ruleNote、controlsBlockAria、pageDescription）、`locales/zh.json`（点按举盾 / 刺击命中前点按盾牌格挡 / 举盾：点按格挡刺击 / pageDescription）同步更新，键数仍 72；`index.html` 的 meta description、盾按钮 aria-label、rule1Sub/ruleNote 静态兜底同步。
- 共享引擎的其它工程：
  - `projects/game/douyin/src/scenes/detail.ts` 改为 block 点按调 `ctx.engine.pressShield()`，删除 `setShieldHeld` 调用；`src/ui/draw.ts` 规则卡 `Hold Shield → Tap Shield`；`cd douyin && npm run build` 通过（dist-douyin main.js 140.1 KiB）。
  - `projects/wechat-minigame`（@BB小程序开发 主责）同样直接 import 主项目引擎，已发消息（`#bladebark` msg ba742a0c）说明迁移点，对方已建任务 `#bladebark:#8` 同步。

## 4. 测试与验证（AC-6）

- `src/game/engine.test.ts`：重写/新增举盾动作用例：判定窗内格挡、动作三段（前摇不格挡/判定窗/收招后 idle）、太早（判定窗早于命中帧）/太晚（命中时仍在前摇）挡不住、判定窗起点附近可格挡、一直按着只触发一次下一记刺击挡不住、收招中连点不缓存、刺击动作期间按盾忽略不缓存、举盾中点刺击忽略（不能盾切刺，竖劈破防）、连续整局（刺击点盾 → 竖劈刺击 → 刺击点盾）获胜、复活后点盾格挡、确定性、结算冻结。
- `src/game/difficulty.test.ts`：难度缩放断言覆盖举盾三段（easy 200/800/320、hard 75/300/120、hell 50/200/80，normal 基准；刺击动作不变）；新增行为测试：各难度判定窗中点盾可格挡、太早/太晚落败（120Hz 模拟）。
- `scripts/e2e.mjs`：键盘 D 改为等待 windup 后点按、手机触控完整对局改为在判定窗内 `tap` 盾按钮、举盾吃竖劈与 320 窄屏飘字用例改为判定窗内点按。
- 结果：
  - `npm run typecheck` 通过。
  - `npm test`：7 个文件 59 条全部通过（原 54 + 新增/重写净增 5）。
  - `npm run package:all`：9 平台构建/打包全部成功（含 gamedistribution 178.1 KiB）。
  - `npm run e2e`（dev 5173）：桌面键盘/手机触控/难度流程/布局回归全部通过。
  - `npm run e2e:platforms`：全部平台（含 TapTap 激励复活、GD pre-roll/mid-roll/rewarded 等）通过。
  - `( cd douyin && npm run build )` 通过。

## 5. 文档（AC-7）

- `projects/game/README.md`：玩法规则（点按盾挡/举盾动作/判定窗/互斥）、难度说明与表格（新增举盾前摇/判定窗/收招列与按下窗口）、操作表（点按盾牌按钮）、配置表（新增 3 个 player.shield* 字段）、单测条数 59。
- `projects/game/AGENTS.md`：难度缩放说明（含举盾三段）；新增举盾点按动作/互斥边界说明。
- 说明：`projects/privacy-site/support.html` 的 “Hold Shield (right button)” 操作说明由 @BB前端开发 后续同步为点按（不属本任务交付物，已在频道约定）。

## 6. 偏离与备注

- 无功能偏离。额外同步了共享同一引擎的抖音子工程（`projects/game/douyin`），避免其构建失败；微信小游戏已通知对方同步。
- 未改 `projects/wechat-minigame`（@BB小程序开发 主责，对方建任务 `#bladebark:#8`）。
