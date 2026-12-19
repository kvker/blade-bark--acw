# 执行规格

1. `main.ts` `showResult()`：`#result-best` 子节点改为 `.result__best-title`（`${t('best')} · ${diffName} · ${durationLabel}`）+ `better` 时 `.new-best` 徽章（首次记录 `prevBest === null` 也显示），否则 `.result__best-stats`（`${t('resultBlocks')} ${best.blocks} · ${t('resultCounters')} ${best.counters} · ${t('resultSurvived')} ${survivedLabel}`）。
2. `style.css`：
   - `.result__best` → `display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:2px 6px;`；新增 `.result__best-title{color:#b4bedd}`、`.result__best-stats{flex-basis:100%;font-size:.66rem;letter-spacing:.08em;color:#8791b4}`；`.new-best` 去掉 `margin-left`。
   - `@media (max-height: 540px)`：`.diff { align-items:center; min-height:36px; padding:5px 12px; }`；`.btn { min-height:44px; }`。
   - `@media (max-width: 350px)`：`.result__title { font-size: clamp(1.95rem, 10.2vw, 2.4rem); letter-spacing:.045em; padding-left:.045em; white-space:nowrap; }`；`.result__best-stats { font-size:.6rem; letter-spacing:.04em; }`。
3. 验证脚本 `tmp/recon/p2-game-check.mjs`（dev 5173 + Chromium）：390 三情形、320 胜利/失败、844×390 菜单与结算；截图 `tmp/recon/p2g-*.png`。再跑 typecheck / test / e2e。
