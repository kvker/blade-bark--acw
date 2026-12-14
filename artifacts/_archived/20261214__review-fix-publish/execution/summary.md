# 执行摘要

## 独立子代理审查（单轮、只读、干净上下文）

审查对象：`git diff a18d42d 118cb10` 及相关完整文件。结论：**未发现高风险或阻断级问题**，英文单语、无 Enter/键位提示、隐藏键盘回退、玩法逻辑、SDK 顺序与 Playables 合规均无回归。共发现 1 个中等问题、2 个低等问题：

1. **中：320×568 下 HUD 分数栏横向溢出并被裁切**（`.hud__score` 宽 353.4px > 320px）。原因：英文 `BLOCKS / COUNTERS / NORMAL` 比中文宽且不换行/收缩。
2. **低：320×568 下 `GUARD BROKEN!` 飘字弹入峰值被 `.callouts` 裁切**（字号下限 2rem，13 字符长文案）。
3. **低：文案集中化口径与实现不一致**（`AGENTS.md` / `i18n.ts` 注释声称 title/meta/aria 全部集中在 i18n，实际 title/meta/3 个静态 aria 在 index.html；README 操作表还写着旧中文按钮名）。

剩余风险/测试缺口：无中文扫描未覆盖 `shield_broken`/`sliced` 飘字与失败原因；e2e 无 320×568、844×390 布局断言；无多点触控同时按下自动化用例；320px 窄屏折行与 Android/iOS 字体差异需真机确认。审查同时发现工作区存在并发任务（publish-prep）的未提交改动，未纳入审查与本次提交。

## 修复内容

- `projects/game/src/style.css`：
  - 新增 `@media (max-width: 380px)`：收紧 `.hud` 内边距、`.hud__score` 间距、`.hud__chip` 字号/padding/图标尺寸与 `.hud__hint`；`@media (max-width: 330px)` 隐藏 HUD 分数栏图标，彻底避免 320px 窄屏溢出。
  - 新增 `@media (max-width: 350px)`：`.callout__main` 字号降为 `1.5rem`，使 `GUARD BROKEN!`（及 `CLEAVED!` 等）在弹入峰值 `scale(1.14)` 也不被裁切。
- `projects/game/scripts/e2e.mjs`：
  - 增加页面 `lang="en"`、title/meta 英文断言。
  - 新增“移动端布局回归”测试：320×568 菜单元素/对局 HUD（`.hud__score` / `.hud__hint` / `.hud__timer`）/ `GUARD BROKEN!` 飘字弹入峰值（16 次采样最坏边界）/ 结算卡片全部位于视口内；360×640 与 844×390 的 HUD、提示条与操作按钮不越界。
- 文档与注释口径修正：
  - `projects/game/src/platform/i18n.ts` 顶部注释改为：运行时动态文案统一取自 `TEXT`，`index.html` 的 `<title>`、meta、静态 aria 与 `data-i18n` 兜底属于页面固有部分，需同步维护。
  - `projects/game/AGENTS.md`、`projects/game/README.md` 同步该口径；README 操作表按钮名改为实际英文 `BEGIN THE VIGIL / PLAY AGAIN / MAIN MENU`。

## 验证结果

- `npx tsc --noEmit`：通过（结合当前工作区并发的平台适配/广告代码亦无类型错误）。
- `npx vitest run`：4 个测试文件 34 条全部通过（包含原 31 条 + 并发任务新增的 ads 测试 3 条）。
- `npm run build`：通过，`dist/index.html` 13.27 kB、`dist/assets/style-BLQ3FZNn.css` 26.76 kB、`dist/assets/index-DnngzI2k.js` 651.51 kB（gzip 168.96 kB）。
- `node scripts/e2e.mjs http://127.0.0.1:4173/`：**全部通过**，新增断言：
  - `320×568 菜单元素全部位于视口内`
  - `320×568 对局 HUD（BLOCKS / COUNTERS / 难度）无横向溢出`
  - `320×568 最长失败飘字弹入峰值不被裁切`（实测 `text="GUARD BROKEN!"`，最坏边界均在 0..320.5 内）
  - `320×568 结算卡片位于视口内`
  - `360×640 对局 HUD 与操作按钮不越界`
  - `844×390 对局 HUD 与操作按钮不越界`
  - `页面 lang="en" 且 title / meta 为英文`
- `npm run package`：通过，`release/daodun-dog-playable.zip` 174.3 KiB（打包前检查与 YouTube Playables 输出正常；当前工作区含并发平台的打包脚本）。
- 320×568 截图人工复核：HUD 三个 chip 完整无裁切（窄屏隐藏图标），`GUARD BROKEN!` 完整居中显示。

## 提交与推送

- 修复提交：`d1af957de77ba524025b6cce7473959a352918e0` — `fix: 修复窄屏 HUD 与失败飘字裁切并同步文案说明`（仅包含上述 5 个修复/文档文件）。
- 创建 GitHub 公开仓库：`https://github.com/kvker/main-daodun--acw`（`gh repo create kvker/main-daodun--acw --public`，默认分支 `main`，SSH remote `git@github.com:kvker/main-daodun--acw.git`）。
- `git push -u origin main` 成功；`git ls-remote origin refs/heads/main` 与本地 HEAD 一致（`d1af957...`）。
- 并发任务 `publish-prep` 的未提交改动（`main.ts`、`index.html`、`package.json`、`adapter.ts`、`ads.ts`、`facebook.ts`、`platforms/`、`dist-facebook/`、`store/icon-*`、`projects/heartvalley/` 等）保持原状，未被暂存、提交或推送。
