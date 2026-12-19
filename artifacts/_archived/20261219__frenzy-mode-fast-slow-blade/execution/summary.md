# 执行摘要：狂暴 · 2 分钟 + 快慢刀 新玩法

- 任务：Raft `#bladebark:#9`（来源 `#bladebark:b230884f`，智深 2026-12-19 01:11Z；thread 01:30Z 确认「固定 2 分钟不选时长、连续刀最多 15 刀、练反应」；01:34Z 要求 GitHub Pages 链接复测）。
- 目标：保留现有「经典」玩法不变；新增「狂暴 · 2 分钟」固定时长模式：连段出招、越来越快、快慢刀；在「举盾点按化」判定模型上实现。

## 1. 纯逻辑（AC-1 ~ AC-4）

- `src/config.ts`：`GameConfig` 新增 `frenzy` 参数块：`firstAttackMinMs/MaxMs=900/1300`、`burstWeights`（1/2/3/4/5/6/7/8/10/12/15 刀，权重 8/22/26/18/12/5/3/2/1.5/1/1.5 = 100）、`burstGapMinMs/MaxMs=90/260`、`restMinMs/MaxMs=650/1300`、`rampEndScale=0.75`、`minWindupMs=240`、`minHitGapMs=780`、`fastScale=0.85`、`fastWeight=24`、`slowScale=1.45`、`slowWeight=24`（normal 权重 52）。
- `src/game/difficulty.ts`：新增 `GameMode = 'classic' | 'frenzy'`、`GAME_MODES`、`DEFAULT_MODE`、`isGameMode`、`FRENZY_DURATION_SEC = 120`；`applyRoundOptions(base, difficulty, durationSec, mode = 'classic')` 在 `frenzy` 时固定 `roundDurationMs = 120000`（忽略所选时长），经典保持旧行为；难度倍率照旧缩放敌人前摇/收招与玩家举盾三段。
- `src/game/types.ts`：新增 `AttackVariant = 'fast' | 'normal' | 'slow'`；`AttackEvent` 增加可选 `variant` / `burstIndex` / `burstPos`；`EnemySnapshot` 增加 `variant`；`enemy_windup` 事件增加 `variant`。
- `src/game/timeline.ts`：新增 `generateFrenzyTimeline(config, rng)`：
  - 波次连段：`pickBurstSize` 按 `burstWeights` 随机 1–15 刀，权重随进度向长连段倾斜（`factor = max(0.25, 1 + progress*(count-4)*0.22)`）；
  - 提速：`rampAt(t) = 1 - (1 - rampEndScale) * clamp01(t / duration)`，作用于前摇、收招、波内/波间间隔；
  - 快慢刀：`fast/normal/slow` 权重 24/52/24，前摇 `max(minWindupMs, base * scale * ramp)`；
  - 公平性：相邻命中帧最小间隔 `minHitGapMs = 780`（不够时把下一刀起手后移），保证上一刀应对动作（尤其刺击 560ms 动作）后仍有反应余量；
  - 约束：类型 50/50、同类最多连 `maxSameInARow=2`、末刀命中 ≤ `duration - endMarginMs`、同 seed 确定；经典 `generateTimeline` 不变。
- `src/game/engine.ts`：新增 `enemyVariant` 状态（待机/收招结束后回 `normal`，起手时取 `next.variant ?? 'normal'`），通过 `enemy_windup` 事件与 `EnemySnapshot.variant` 透传给音效/渲染；判定逻辑不变。
- `src/render/enemy.ts`：快慢刀动画差异——慢刀 `raiseEnd=0.45`、`trembleStart=0.38`、颤抖 ×1.35（更早举到位并停顿再落）；快刀 `raiseEnd=0.8`；普通沿用 0.7。
- `src/main.ts`（音效）：`enemy_windup` 的 `sfx.enemyWindup` 时长改为 `ev.hitIn / 基准前摇(默认配置)`，经典=难度倍率不变，狂暴=难度×提速×快慢刀；移除未再使用的 `DIFFICULTY_SCALE` 导入。

## 2. UI / 存档 / 交互（AC-5）

- `index.html`：菜单新增玩法模式单选 `.difficulty--mode`（`CLASSIC / FRENZY · 2:00`，`data-mode` + `role=radio`），新增 `#mode-note` 狂暴说明与 `#duration-group` id。
- `src/style.css`：新增 `.menu__mode-note`、模式按钮配色（经典冷蓝 / 狂暴暖红）；`.difficulty.is-hidden, .menu__mode-note.is-hidden { display:none }` 做整行显隐；`max-height:720px` 紧凑模式行；`max-height:540px` 隐藏狂暴说明。实测 320×568 / 360×640 / 390×844 / 844×390 经典与狂暴布局均在视口内。
- `locales/en.json` + `locales/zh.json`：新增 7 键（`modeLabel`、`modeClassic`、`modeClassicSub`、`modeFrenzy`、`modeFrenzySub`、`modeFrenzyShort`、`modeFrenzyNote`），两语言共 79 键一致；`modeFrenzy = "FRENZY · 2:00" / "狂暴 · 2分钟"` 等。
- `src/main.ts`：
  - `currentMode` 状态 + `loadModePref/saveModePref/selectMode/syncModeUi`（偏好键 `daodun-dog.mode`）；模式按钮点击与方向键切换；狂暴时隐藏时长组并显示狂暴说明，经典恢复；
  - `applyRuntimeConfig` 传入 mode（狂暴 `roundDurationMs=120000`）；
  - `startRoundNow` 狂暴用 `generateFrenzyTimeline(config, rng)`，经典用 `generateTimeline`；
  - 最佳记录 `bestKey(difficulty, durationSec, mode)`：经典沿用 `难度-时长`（兼容旧键），狂暴 `frenzy-难度-120s`；`showResult` 狂暴显示 `PERSONAL BEST · FRENZY · 2:00 · 难度`（zh：`个人最佳 · 狂暴 · 2分钟 · 难度`）；HUD 难度胶囊狂暴显示 `FRENZY · 难度`（zh `狂暴 · 难度`）；
  - `vite-env.d.ts` 增加 `getMode/selectMode` 调试入口。
- 与 @BB前端开发 的协作：P2 #6/#7/#9（`9c3ac79`）先落地后我才改 `main.ts`/`style.css`，无冲突；结算最佳记录行沿用其新版式。

## 3. 测试与验证（AC-6）

- `src/game/frenzy.test.ts`（新增 12 条）：模式配置（固定 120s/经典不变/难度仍生效）；时间线全部约束（25 seeds：index/时刻/末刀余量/前摇下限/命中间隔 ≥0.78s/连段序号/类型连续上限）；连段分布（60 seeds：完整连段长度 ∈ 配置集合、最大 15、2–5 刀占比 >60%、后段长连段比例更高、类型均衡）；全程提速（前段 >0.95、后段 <0.82、≥0.75，收招同趋势）；快慢刀权重约 24/52/24、快刀均前摇 < 0.92×普通、慢刀 > 1.15×普通、地狱前摇受 240ms 下限保护；难度越高节奏越快；同 seed 确定/过短回合不压线；**自动玩家整合测试**：四档难度 × 3 seeds 的狂暴时间线，按判定窗点盾/竖劈前摇点刺，全部撑满 120s 获胜且 blocks/counters 等于出刀数。
- `scripts/e2e.mjs`（新增 `testFrenzyMode` 9 项 + 修正旧选择器为 `.diff[data-difficulty].is-active`）：默认经典（时长可见/说明隐藏/30s）；点击狂暴（激活、120s、时长隐藏、说明显示、偏好写入）；狂暴菜单无中文；狂暴下切地狱（前摇 280 / 举盾判定 200 / round 仍 120s）；真实点开始生成狂暴时间线（>40 刀、含快/慢/普通刀、burstPos ≤14、≥4 个连段、命中间隔 ≥0.78s）；1s 快速胜利结算含 `FRENZY`/`NORMAL` 且写入 `frenzy-normal-120s` 不写 `normal-30s`；狂暴结算无中文；刷新后模式偏好保留；方向键切回经典（恢复 30s 与时长选择）。
- 结果：
  - `npm run typecheck` 通过；
  - `npm test`：8 个文件 **71 条**全部通过（原 59 + 新增 12）；
  - `npm run e2e http://127.0.0.1:5173/`：全部端到端检查通过（含狂暴 9 项与原有 320/360/844 布局回归）；
  - `npm run package:all`：9 平台打包全部成功（playable 179.5 / facebook 179.9 / crazygames 179.7 / poki 179.4 / itch 179.1 / taptap 180.1 / y8 179.8 / gamemonetize 179.7 / gamedistribution 180.0 KiB）；
  - `npm run e2e:platforms`：全部平台适配检查通过；
  - `( cd douyin && npm run build )` 通过（main.js 141.0 KiB）；
  - 320×568 / 360×640 / 844×390 实测经典与狂暴菜单均在视口内；320 狂暴 HUD `FRENZY · HARD` 不溢出。

## 4. 文档（AC-7）

- `README.md`：新增「玩法模式：经典 / 狂暴 · 2 分钟」章节（规则、连段/提速/快慢刀/公平下限/最佳分桶/调试入口）；操作表加玩法模式；配置表新增全部 `frenzy.*` 字段；单测条数 71。
- `AGENTS.md`：补充模式边界、`applyRoundOptions(..., mode)`、`generateFrenzyTimeline` 与 `daodun-dog.mode` / 狂暴最佳分桶说明。
- `PUBLISHING.md`：新增「玩法更新记录（2026-12-19：举盾点按化 + 狂暴 2 分钟）」，列明发布包已重打与 @BBPublish负责人 后续上传待办。

## 5. 偏离与备注

- 相对最初草案新增 `minHitGapMs = 780` 公平约束（自动玩家模拟发现地狱/后段连段中「抢攻竖劈后 560ms 收招内紧跟刺击」会无解，加入最小命中间隔后四档难度全部可解）；已在 requirements/README 记录。
- 主项目 `locales` 键数 72 → 79：微信小游戏 `tests/i18n.test.ts` 硬编码断言 72 键，已通知 @BB小程序开发 更新（其 1.0.2 仍按 `fbd4442` + 主项目 `de8d928` 引擎构建，不含狂暴 UI）。
- 微信 / 抖音 / 各平台线上版本仍为旧规则；新 release zip 与 gh-pages 已就绪，上传提审由 @BBPublish负责人 安排。
