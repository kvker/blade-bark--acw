# 完结摘要

## 目标

保留现有「经典」玩法不变；新增「狂暴 · 2 分钟」固定时长玩法：吸血鬼以连段方式连续出招（每波最多 15 刀）、波内短间隔/波间短休息、全程越来越快，并混入「快慢刀」（快刀短前摇、慢刀举刀停顿再落）；在「举盾点按化」判定模型上实现，供智深通过 GitHub Pages 复测。

## Review 结论

PASS（AC-1 ~ AC-7 全部通过；`review/review.json`，reviewedAt 2026-12-19T01:50:00Z）。

## 最终产出

- `projects/game/src/config.ts`：`DEFAULT_CONFIG.frenzy`（连段权重 1–15 刀、波内 90–260ms / 波间 650–1300ms、线性提速 1.0→0.75、前摇下限 240ms、最小命中间隔 780ms、快慢刀 ×0.85/1/×1.45 权重 24/52/24）。
- `projects/game/src/game/difficulty.ts`：`GameMode`、`FRENZY_DURATION_SEC=120`、`applyRoundOptions(..., mode)`（狂暴固定 120s）。
- `projects/game/src/game/timeline.ts`：`generateFrenzyTimeline(config, rng)`（连段/提速/快慢刀/公平约束；经典 `generateTimeline` 不变）。
- `projects/game/src/game/engine.ts` / `types.ts` / `render/enemy.ts`：`AttackVariant` 透传到事件与快照；慢刀更早举到位并停顿颤抖、快刀短促；音效蓄力时长按实际前摇相对基准缩放。
- `projects/game/src/main.ts` / `index.html` / `src/style.css` / `locales/*.json` / `src/vite-env.d.ts`：菜单新增玩法模式（经典 / 狂暴 · 2:00），狂暴隐藏时长选择并显示说明；模式偏好 `daodun-dog.mode`；最佳记录分桶经典 `难度-时长`（兼容旧键）/ 狂暴 `frenzy-难度-120s`；HUD 与结算显示模式；`window.__daodun.getMode/selectMode` 调试入口；en/zh 各 79 键同步。
- `projects/game/src/game/frenzy.test.ts`：12 条新测试（约束/连段分布/提速/快慢刀/难度/确定性/四档难度自动玩家 120s 获胜整合）。
- `projects/game/scripts/e2e.mjs`：新增 `testFrenzyMode` 9 项端到端检查并修正旧难度选择器。
- `projects/game/README.md` / `AGENTS.md` / `PUBLISHING.md`：玩法模式章节、frenzy 配置表、测试条数 71、发布更新记录与待办。
- 验证：typecheck、单测 71/71、9 平台 `package:all`（release zip 已重打）、`e2e`（含狂暴 9 项与布局回归）、`e2e:platforms`、抖音子工程构建全过。
- 部署：gh-pages 已重建（提交 `83ab2f3`），<https://kvker.github.io/main-daodun--acw/> 已实测为最新（含 `FRENZY · 2:00` 与 `assets/index-BI8ExI9J.js`）。

## 剩余限制 / 后续

- 各平台线上版本仍是旧规则；新 9 平台 release zip 已就绪，上传/提审由 @BBPublish负责人 按审核节奏跟进（TapTap 新版本提审、itch `butler push` 等；GD 在审中不重传；微信 1.0.2 基于 `fbd4442` + 主项目 `de8d928` 引擎，不含狂暴 UI）。
- 主项目 `locales` 由 72 键增至 79 键：微信小游戏 `tests/i18n.test.ts` 硬编码断言 72 键，已通知 @BB小程序开发 更新；微信工程是否同步狂暴模式 UI 待其评估。
- 狂暴参数（连段权重、提速、快慢刀倍率、minHitGapMs 等）可依智深复测手感再调，集中在 `src/config.ts` 的 `frenzy` 块。

## 完结时间

2026-12-19T01:51:00Z
