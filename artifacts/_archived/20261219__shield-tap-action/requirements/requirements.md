# 需求与完成标准

## 来源与目标

- Raft 任务 `#bladebark:#7`（来源 `#bladebark:0b41c18e`，智深 2026-12-19 01:09Z 提出，01:27Z thread 确认方案一）。
- 目标：把举盾从「按住持续状态」改为「点按一次性动作」，破除「一直举盾、看竖劈再点刺击」的低难度作弊；玩法其他规则（一刀即败、竖劈抢攻、难度/时长、九平台）保持不变。

## 范围

- `projects/game/src/game/engine.ts`、`types.ts`、`src/config.ts`、`src/game/difficulty.ts`、`src/main.ts`、`src/render/player.ts`（如需）、`locales/en.json`、`locales/zh.json`、`index.html`、测试 `src/game/engine.test.ts`、`difficulty.test.ts`、`scripts/e2e.mjs`、文档（README/AGENTS/PUBLISHING）。
- 不改：`projects/game/douyin/`、`projects/wechat-minigame/`、隐私站点（support.html 操作说明由 @BB前端开发 后续同步，不在本任务）。

## 设计决议（方案一）

- 举盾动作三段（普通基准 ms）：前摇 `shieldStartupMs=100`、判定窗 `shieldActiveMs=400`、收招 `shieldRecoveryMs=160`（总 660ms）。
- 难度缩放：前摇/判定窗/收招**三段都**按 `DIFFICULTY_SCALE`（简单 ×2、普通 ×1、困难 ×0.75、地狱 ×0.5）同比缩放；刺击动作与敌人规则不变（敌人前摇/收招已按难度缩放）。
- 输入：`pressShield()` 点按触发；动作期间（含前摇/判定窗/收招）再次点盾忽略、不缓存；举盾动作期间点刺击忽略、不取消；刺击动作期间点盾忽略。长按只算一次（pointerdown 触发）。
- 格挡判定：仅当敌人刺击命中帧落在举盾判定窗 `[startup, activeEnd]` 内才算格挡；竖劈命中时举盾仍为破防，否则被劈中。
- 键盘绑定仍保留（隐藏调试/可访问性）：盾键 keydown（非 repeat）触发一次 pressShield。

## 完成标准

- [x] AC-1: 举盾动作三段：`pressShield()` 触发一次性动作，仅判定窗内 `blocking=true`；前摇/收招期间不格挡；动作结束后自动回到 idle。
- [x] AC-2: 动作互斥：举盾动作期间按刺击被忽略（不取消、不缓存）；刺击动作期间按盾被忽略；长按/连续按盾在动作结束前不会开启第二次动作。原有「一直按住盾」不再格挡后续刺击。
- [x] AC-3: 难度缩放：`applyDifficulty` 同时按 ×2/×1/×0.75/×0.5 缩放举盾前摇/判定窗/收招（100/400/160 → easy 200/800/320、hard 75/300/120、hell 50/200/80），不修改基准配置；各难度下举盾应对刺击与竖劈抢攻的可行窗口已验证。
- [x] AC-4: 输入与界面：盾按钮由按住改为点按（触控 pointerdown / pointerup 释放按压态 / 读屏 click）；键盘盾键点按触发；`locales/en.json` 与 `zh.json` 同步更新举盾文案（不再写 Hold/按住），`index.html` 静态兜底文案/aria/meta 同步；无中文回退到英文界面。
- [x] AC-5: 渲染/表现与新状态匹配：`blocking` 只在判定窗内为 true，举盾姿态抬盾/落盾随动作呈现，无运行时错误（`player_shield` 快照字段可驱动）。
- [x] AC-6: 测试与回归：`npm run typecheck`、`npm test`（更新并新增举盾动作单测：判定窗边界、互斥、难度缩放、原有刺击/竖劈/复活用例更新后全部通过）、`npm run e2e`（触控与键盘流程改为点按并全部通过）、`npm run package:all`（9 平台）、`npm run e2e:platforms` 全过。
- [x] AC-7: 文档同步：README/AGENTS/PUBLISHING 中关于「按住举盾」的描述改为点按动作/判定窗说明；修改难度缩放说明。
