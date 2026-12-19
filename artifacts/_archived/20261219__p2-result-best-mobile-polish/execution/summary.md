# 执行摘要

## 改动清单

- `projects/game/src/main.ts`（showResult 内，约 +14/-6 行）：`#result-best` 改为 `.result__best-title`（`PERSONAL BEST · NORMAL · 30s`）+ 破纪录/首次记录显示 `.new-best` 徽章；未破纪录时追加 `.result__best-stats`（旧最佳 `BLOCKS x · COUNTERS y · SURVIVED zs`）。未改任何既有文案键、未写 hold/按住 类操作文案。
- `projects/game/src/style.css`：
  - `.result__best` flex 居中换行 + gap，新增 `.result__best-title` / `.result__best-stats`，`.new-best` 去 `margin-left`；
  - `@media (max-height: 540px)`（横屏紧凑）：`.diff { align-items:center; min-height:36px; padding:5px 12px; }`、`.btn { min-height:44px; }`；
  - `@media (max-width: 350px)`：`.result__title` 缩到 `clamp(1.95rem, 10.2vw, 2.4rem)` + nowrap + 收窄字距；`.result__best-stats` 0.6rem/.04em 保持 320px 单行。

## 偏离 spec

- 无。首次记录（prevBest === null）按「破纪录」处理显示 NEW BEST!（原先不显示徽章）。

## 验证证据

- `execution/p2-game-check.txt`（dev 5173 + Chromium，`tmp/recon/p2-game-check.mjs`）`bad=0`：
  - 390×844：首次胜利 → `PERSONAL BEST · NORMAL · 30s | NEW BEST!`（badge=true, stats=false）；随后失败未破纪录 → 第二行 `BLOCKS 0 · COUNTERS 0 · SURVIVED 3.2s`（badge=false, stats=true）；随后 4.1s 胜利再破纪录 → 仅徽章。标题均单行、卡片不裁切（cardOverflow=false, docW=390）。
  - 320×568：VIGIL KEPT 单行（font 32.64px, rangeW 200 ≤ rect.w 246, rectH 35 = 1 行）；DEFEATED 单行；未破纪录失败时旧最佳数据 320px 单行（bestRect h 32）、卡片 88..478 位于视口内。
  - 844×390：菜单 `.diff` 全部 36px、`#btn-start` 44px，菜单 55..333 位于 390 内；结算操作按钮 44px、卡片 58..330 / 51..337 不裁切。
- `npm run typecheck` 通过；`npm test` 8 files / 71 tests passed；`npm run e2e` 全部通过（含结算最佳记录标注难度/时长断言）。
- zh 文案长度评估：`个人最佳 · 普通 · 30秒`（约 14 全角字符）与英文首行长度相当；`格挡 0 · 抢攻 0 · 坚持 3.2秒` 比英文短，可容纳。
- 截图：`tmp/recon/p2g-victory-first-390.png`、`p2g-defeat-worse-390.png`、`p2g-victory-better-390.png`、`p2g-victory-first-320.png`、`p2g-defeat-worse-320.png`、`p2g-menu-landscape.png`、`p2g-victory-landscape.png`、`p2g-defeat-landscape.png`。

## 提交范围

- 仅 `projects/game/src/main.ts`、`projects/game/src/style.css`、本 Artifact（+ 归档后 `artifacts/index.json`）；@BB负责人 的狂暴模式未提交文件（config/difficulty/timeline/types/engine/render/enemy/frenzy.test 及对应 Artifact）不纳入提交。
