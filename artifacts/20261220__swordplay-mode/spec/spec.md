# Spec — 执行步骤

1. 建分支 `feat/swordplay-mode`（从 main）并创建本 Artifact。
2. 类型与配置：扩展 `AttackType` / `SwordDirection` / `SwordplaySnapshot` / EngineEvent；`config.ts` 增 `swordplay` 段；`difficulty.ts` 增 `'swordplay'` 模式；`timeline.ts` 增 `generateSwordplayTimeline`。
3. 引擎：实现 `src/game/swordplay.ts`（判定窗口、硬直、连斩、血量、事件、快照、顺延时间线）。
4. 单元测试：`src/game/swordplay.test.ts` 覆盖五方向判定、三档、冷却、硬直连斩上限、胜负、时间线顺延与生成、方向映射。
5. 前端：`main.ts` 模式切换、滑动/点击/键盘输入、剑斗 HUD（敌人血条、心数、方向箭头、连击）、结算与文案；`index.html` / `style.css` / `locales/en.json` / `locales/zh.json`。
6. 表现：`render/enemy.ts` 新招式姿态、`render/player.ts` 化解/受击反馈、`render/GameRenderer.ts` 新事件特效、`audio/sfx.ts` 音效扩展。
7. 验证：`npm run typecheck`、`npm test`、dev server + `node scripts/e2e.mjs`（含新剑斗 e2e）、截图人工检查；不发布。
8. 记录 execution 与 review，向智深回线程。
