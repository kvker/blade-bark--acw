# 需求与完成标准

## 来源与目标

- Raft 任务 `#bladebark:#9`（来源 `#bladebark:b230884f`，智深 2026-12-19 01:11Z 提出；thread 01:30Z 确认「狂暴 2 分钟固定不选时长、连续刀最多 15 刀、练反应」；01:34Z 要求提供 GitHub Pages 链接复测）。
- 目标：保留现有「传统玩法」为经典模式（规则与体验不变）；新增「狂暴 · 2 分钟」模式：2 分钟内吸血鬼以连段方式连续出招（波内多刀、波间短休息）、全程越来越快、混入快慢刀；在「举盾点按化」判定模型上实现。
- 快捷复测：完成后重新构建 gh-pages，给智深公开链接 `https://kvker.github.io/main-daodun--acw/`。

## 范围

- 纯逻辑：`src/config.ts`（frenzy 参数）、`src/game/difficulty.ts`（GameMode、FRENZY_DURATION_SEC、applyRoundOptions）、`src/game/timeline.ts`（generateFrenzyTimeline）、`src/game/types.ts`（AttackVariant）、`src/game/engine.ts`（variant 透传到事件/快照与音效）、`src/render/enemy.ts`（慢刀/快刀动画差异）、`src/audio/sfx.ts`（如需要）。
- UI/输入：`src/main.ts`（模式选择、狂暴固定 2 分钟隐藏时长、偏好/最佳分桶、开始对局选用狂暴时间线、debug API）、`index.html`、`src/style.css`、`locales/en.json`、`locales/zh.json`。
- 测试：`src/game/timeline.test.ts`、`difficulty.test.ts`、`engine.test.ts`（或新增 frenzy 测试）、`scripts/e2e.mjs`。
- 文档：`projects/game/README.md`、`AGENTS.md`、`PUBLISHING.md`。
- 其他：`projects/game/douyin/`、`projects/wechat-minigame/` 不在本任务范围（共用引擎的兼容性由对方同步；classic 默认行为不变）。
- 协作：@BB前端开发 正在做 P2 #6/#7/#9（main.ts/locales/style.css），我先做纯逻辑，待其提交后再接 UI 文件，避免冲突。

## 设计决议（2026-12-19，智深确认）

- 模式：`classic`（传统/经典，现有规则不变）与 `frenzy`（狂暴 2 分钟，固定 120s，不受 30/60/120/300s 时长选择影响；难度四档保留可选）。
- 狂暴连段：每波刀数按权重随机（1/2/3/4/5/6/7/8/10/12/15 刀，常见 2–5 刀、尾部可到 15 刀），随对局进度权重向长连段倾斜；波内相邻刀间隔 90–260ms（上一刀收招结束 → 下一刀起手），波间休息 650–1300ms，均随提速倍率缩短。
- 提速：全程按时间线性 1.0 → 0.75（作用于敌人前摇、收招与间隔），前摇绝对值不低于 `minWindupMs = 240ms` 保证可读与可格挡；难度倍率先作用于基准前摇/收招（easy ×2 / normal ×1 / hard ×0.75 / hell ×0.5）。
- 快慢刀：每刀 variant 权重 normal 52 / fast 24 / slow 24；快刀前摇 ×0.85、慢刀前摇 ×1.45（再乘难度与提速，前摇同样受 240ms 下限）；慢刀在动画上提前举到位并停顿颤抖（举刀停顿再落），快刀短促；音效蓄力时长按实际前摇相对基准缩放。
- 判定与计分：沿用 格挡/抢攻/存活 与一刀即败、撑满获胜；最佳记录按模式分桶（经典保持旧键 `难度-时长`，狂暴用 `frenzy-难度-120s`）。
- 答案：狂暴固定 2 分钟不选时长；连段最多连续 15 刀；快慢刀第一版用前摇时长 + 蓄力音 + 动画停顿区分。

## 完成标准

- [x] AC-1: 模式配置：`GameMode = 'classic' | 'frenzy'`、`FRENZY_DURATION_SEC = 120`、`applyRoundOptions(base, difficulty, durationSec, mode='classic')`；classic 行为与现有完全一致；frenzy 时 `roundDurationMs` 固定 120000（忽略所选时长），难度倍率照旧。
- [x] AC-2: 狂暴时间线 `generateFrenzyTimeline(config, rng)`：连段（每波 1–15 刀、权重分布 + 随时间向长连段倾斜）、波内 90–260ms × 提速倍率间隔、波间 650–1300ms × 提速倍率休息、全程线性提速 1.0→0.75（前摇/收招/间隔）、前摇下限 240ms；严格满足：事件按 index 递增、hitAt=startAt+windup、endAt=hitAt+recovery、hitAt ≤ roundDurationMs - endMargin、同类连续 ≤ maxSameInARow、同 seed 同结果；出刀次数/连段统计符合分布（观察到最长 15 刀且无超过 15）。
- [x] AC-3: 快慢刀：每刀 `variant: 'fast' | 'normal' | 'slow'`（权重 24/52/24，倍率 0.85/1/1.45，受前摇下限约束）；`AttackEvent`/`EnemySnapshot`/`enemy_windup` 事件携带 variant；`render/enemy.ts` 慢刀举刀更早到位并停顿颤抖、快刀更短促；`main.ts` 蓄力音时长按 `hitIn / 默认前摇` 传入 `sfx.enemyWindup`（经典难度时长不变）。
- [x] AC-4: 公平性/整合：自动玩家（在举盾判定窗中点盾、竖劈前摇内点刺）在四档难度下的狂暴时间线都能撑满 120s 获胜，无不可解组合；经典引擎单测（59 条）全部继续通过。
- [x] AC-5: UI 与存档：菜单新增「玩法模式：经典 / 狂暴 2 分钟」选择（点击/触控可切换、记住偏好 `daodun-dog.mode`）；选狂暴时隐藏/禁用时长选择并显示固定 `2:00`，选经典恢复时长选择；开始对局时狂暴使用 `generateFrenzyTimeline` 且 `roundDurationMs=120000`；HUD/结算体现模式；最佳记录按模式分桶（经典旧键兼容，狂暴 `frenzy-难度-120s`；不互相覆盖）；`locales/en.json` 与 `zh.json` 键一致同步、`index.html` 兜底更新、英文界面零中文。
- [x] AC-6: 测试与回归：`npm run typecheck`、`npm test`（新增狂暴/快慢刀/模式测试全部通过）、`npm run e2e`（新增狂暴模式交互与对局检查并全过）、`npm run package:all`（9 平台）、`npm run e2e:platforms` 全过；文档 README/AGENTS/PUBLISHING 更新（狂暴规则、参数表、操作、最佳记录键）。
- [x] AC-7: 部署与通知：用最新 main 重建 `projects/game/dist` 并更新 `gh-pages`（`https://kvker.github.io/main-daodun--acw/`）供智深复测；在 `#bladebark:b230884f` 通知智深新玩法已上线可复测；告知 @BBPublish负责人 各平台发布新包（含 TapTap 新版本上传等由其跟进）。
