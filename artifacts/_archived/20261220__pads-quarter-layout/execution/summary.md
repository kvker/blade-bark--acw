# 执行摘要 — 经典/狂暴两键居中到左右 1/4（#24）

- 分支：`main`（在 `52c731e` 之后追加提交），只改 `projects/game/src/style.css`、`scripts/e2e.mjs`、`README.md` 与本 L1 artifact。
- `src/style.css`：
  - `.controls` 改为 `inset: 0; display: block; padding: 0`；`.pad` 改 `position: absolute; bottom: max(20px, calc(env(safe-area-inset-bottom) + 14px))`；新增 `.controls .pad--strike { left: 25%; transform: translateX(-50%); }`、`.controls .pad--block { left: 75%; transform: translateX(-50%); }`（三模式统一）。
  - `.pad.is-pressed` → `translateX(-50%) scale(0.92)`；`.pad.is-tapped` 改用 `padTapCentered` 关键帧（带 `translateX(-50%)`，避免点按脉冲动画把键位向右跳半宽；心形/破绽条继续用原 `padTap`）。
  - `.controls--swordplay` 仅保留剑斗略大/略高的键位尺寸（`width: clamp(92px,25vw,132px)`、`bottom: max(22px, safe+16px)`），定位与其它模式共用；`@media (max-height:540px)` 的 `.pad` 宽度覆盖改为 `.controls .pad` 保持优先级。
- `scripts/e2e.mjs`：`testPauseAndStagger` 布局循环（390/360/320 × classic/frenzy/swordplay 9 组）新增断言：STRIKE/BLOCK 中心 = 25% / 75%（±0.01）、整键在屏内、宽 ≥60px；e2e 156 → **165 项**全过。
- `README.md`：操作表与「移动端优先」补两键居中说明。
- 验证：typecheck 0 error；`npm test` 11 文件 141 项；e2e 165 项 ✓ / 0 失败；`build:web` ✅ `index-DQ0Ys0uA.js` 727.13 kB / `style-DpEOXhmN.css` 37.32 kB；几何（390×844 classic strike [51,732,144,825] c=0.25 / block [246,732,339,825] c=0.75；320×568 classic [37,463,123,549] / [197,463,283,549]；844×390 classic [168,285,254,371] / [590,285,676,371]，overX 0）；截图 9 张 `~/.raft/agents/5d542650-7996-4f80-a393-8cac4e69f4cb/tmp/pads-shots/`（三模式 × 390/320/844×390）目视核对。
- 发布交付（`#22`）：在含本提交的最终 main 上重打 9 平台 zip + `e2e:platforms` + iOS 1.3.0 重出，数据见 `#22` 交付消息与本文件末尾追加。
