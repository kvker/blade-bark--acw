# 执行摘要

## 实现内容

- `projects/game/src/game/difficulty.ts`：新增 `DURATION_OPTIONS = [30, 60, 120, 300]`、`DurationSec`、`DEFAULT_DURATION_SEC = 30`、`isDurationOption` 与 `applyRoundOptions(base, difficulty, durationSec)`（先应用难度倍率，再设置 `roundDurationMs = durationSec * 1000`，不修改基准配置）。
- `projects/game/index.html`：首页难度下方新增 `ROUND TIME` 单选组（`.difficulty.difficulty--time`，`role="radiogroup"`），按钮 `data-duration` = 30 / 60 / 120 / 300，主文案 `30s / 60s / 120s / 300s`，副文案 `0:30 / 1:00 / 2:00 / 5:00`，默认 30s 选中；菜单底部文案改为 `One hit ends it all — survive the round.`，meta description 同步改为 `survive the round`。
- `projects/game/src/platform/i18n.ts`：新增 `durationLabel` 与 `time30/30Sub/60/60Sub/120/120Sub/300/300Sub` 共 9 个英文键；`roundRule` 改为 `One hit ends it all — survive the round.`。
- `projects/game/src/style.css`：`.diff.time-opt` 使用青蓝冷色强调变量与难度暖色区分，复用 `.difficulty` 的响应式/紧凑布局规则。
- `projects/game/src/main.ts`：
  - 新增 `currentDurationSec`、`loadDurationPref`/`saveDurationPref`（键 `daodun-dog.duration`，默认 30）。
  - `applyDifficultyToRuntime` 重构为 `applyRuntimeConfig()`，通过 `applyRoundOptions(DEFAULT_CONFIG, currentDifficulty, currentDurationSec)` 组合难度与时长，切换任一项不会重置另一项。
  - 新增 `syncDurationUi()`、`selectDuration()` 与时长按钮 click / 方向键（radiogroup）事件；`applyI18n()` 同步时长 UI；`boot()` 读取难度与时长偏好后统一应用。
  - 最佳记录升级到 `daodun-dog.best.v3`，用 `bestKey(difficulty, durationSec) = "${difficulty}-${durationSec}s"`（如 `normal-30s`）分桶；`loadBestMap` 遍历全部记录键；`showResult` 按当前难度+时长读写最佳，并把最佳行改为 `NORMAL · 30s · PERSONAL BEST · …`；Playables 环境内仍为会话级记录。
- 测试：`difficulty.test.ts` 新增 3 条测试（时长选项与默认值、`applyRoundOptions` 组合与不改基准、时长越长出招越多且不压线）；`scripts/e2e.mjs` 新增默认时长、四档点击与配置、难度+时长组合、实际 60s 对局 `snapshot.duration`/倒计时、难度与时长偏好刷新保留、方向键切换时长、最佳记录 `normal-30s` 与显示、首页菜单含时长在 320×568 / 360×640 / 844×390 的越界检查。
- 文档同步：`projects/game/README.md`（新增「对局时长」表、配置/目录/测试计数、最佳记录 v3 口径）、`projects/game/AGENTS.md`、`README.md`、`background/overview.md`、`background/workspaces.md`。

## 隔离与集成

- 主工作区存在并发任务 `publish-prep` 的未提交改动，为不污染/不覆盖它们，本任务在临时干净 worktree `/tmp/daodun-duration`（基于 `43990bf`）中实现、验证并提交。
- 功能提交：`24663c40368c3cee6864408012f7904787ab18a4` — `feat: 增加 30/60/120/300 秒对局时长选择`（12 个文件，+331 / -43）。
- 把相同功能改动合入主工作区当前文件（保留并发改动：README/AGENTS 合并双方内容，`main.ts` 保留并发任务的 adapter/ads 调用，`index.html` 保留 `<!--PLATFORM_SDK-->` 占位符），通过 `git reset --mixed 24663c4` 将本地 `main` 快进到功能提交（不触碰工作区），并推送到 `origin/main`；`git ls-remote origin refs/heads/main` 与本地 HEAD 均为 `24663c40368c3cee6864408012f7904787ab18a4`。

## 验证结果

- 干净 worktree（`/tmp/daodun-duration`）：
  - `npm run check`：`tsc --noEmit` 通过；Vitest 3 个文件 **34 条**全部通过（原 31 条 + 时长 3 条）；`vite build` 成功（`dist/index.html` 14.67 kB、CSS 26.86 kB、JS 651.86 kB / gzip 168.88 kB）。
  - `node scripts/e2e.mjs http://127.0.0.1:4180/`：**全部端到端检查通过 ✓**，覆盖时长选项、组合、偏好、实际 60s 对局、最佳 v3、方向键及 320×568 / 360×640 / 844×390 布局回归。
  - `npm run package`：`release/daodun-dog-playable.zip` 174.3 KiB。
  - CJK 扫描：`index.html`、`dist/index.html`、`dist/assets/*.js`、`dist/assets/*.css` 均为 0 个中文字符。
  - 视口测量（Playwright）：320×568 / 390×844 / 844×390 / 1440×900 全部 `OK`：菜单与两个选择器完整位于视口内，无横向溢出；截图人工复核通过（`ROUND TIME` 冷色高亮与难度区分明显）。
- 主工作区（含并发 publish-prep 改动，合并后）：
  - `npm run check`：Vitest 4 个文件 **37 条**全部通过（原 31 + 广告策略 3 + 时长 3）；类型检查与 `node scripts/build-platform.mjs youtube` 构建成功（`dist/index.html` 14.73 kB、CSS 26.86 kB、JS 652.97 kB）。
  - `node scripts/e2e.mjs http://127.0.0.1:4173/`：**全部端到端检查通过 ✓**（含全部新增时长/布局检查）。
  - 预览服务 `http://127.0.0.1:4173/` 与 `http://192.168.1.11:4173/` 返回 200，HTML 中可见 `data-duration="30/60/120/300"`。
- 并发任务 `publish-prep` 的未提交改动保持原状，未被暂存、提交或推送；远端只包含本任务与历史提交。
