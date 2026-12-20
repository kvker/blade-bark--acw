# 原始输入 — 经典/狂暴 STRIKE·BLOCK 两键居中到左右 1/4

- 智深 msg=26035efe（#bladebark:390f1f15，2026-12-20 15:0xZ）：经典/狂暴的 STRIKE / BLOCK 没放到屏幕左右 1/4（只有剑斗是 25%/75%）。@BB负责人 确认遗漏要改，建 `#bladebark:#24`（msg=6634afea）并入本轮发布（#22）：
  - 主项目 `src/style.css`：`.controls` 的 `.pad--strike` / `.pad--block` 在所有模式定位到屏幕左右 1/4 中心：`left: 25% / 75%` + `translateX(-50%)`（统一 `.controls .pad` 规则，与剑斗 `--swordplay` 一致）；底部间距、`.is-pressed` transform、点按脉冲动画、横屏矮屏媒体查询、320/360/390 不溢出、不挡 HUD（暂停按钮左上、计时/分数 chip）。
  - 更新 e2e 布局断言（三模式两键中心 ≈25%/75%、整键在屏内）与 390/320/横屏截图，README 提一句；追加 commit 到 main（`52c731e` 之后），重跑 typecheck/单测/e2e/build:web、`package:all`、`e2e:platforms`、iOS 用新 commit 重出并重报最终 main commit / zip / Delivery UUID。
