# 执行规格

## 阶段

1. 安装/核对官方抖音小站 CLI 与 Skill（本地工具准备；登录授权待用户扫码）。
2. 建立 `projects/game/douyin/` 独立工程：独立 package.json、Vite 配置、r160 本地依赖、index.html、main/feed/detail 结构、Canvas UI、dy 适配、离线 MP3 资产。
3. 复用 `src/game/` 纯逻辑与必要的渲染视觉代码（抖音侧独立三 r160 适配副本），实现 Feed 预览与 Detail 完整玩法。
4. 运行本地构建与 Playwright 浏览器自测（含模拟 dy / 触控流程 / 截图对照）；尽量运行官方 CLI `check`、`preview`/`selftest`、`pack`（需要用户授权时暂停并索取扫码）。
5. 回归现有平台：`npm test`、`npm run typecheck`、`npm run e2e:platforms`，校验现有文件无 diff；更新文档与配置。
6. 写 execution/summary.md，运行 `$an-review` 填写 review/review.json，PASS 后归档。

## 文件影响边界

- 新增：`projects/game/douyin/**`、`projects/game/scripts/build-douyin.mjs`（可选）等。
- 修改：仅文档（`projects/game/PUBLISHING.md` 等）与 `my-ai-config` 配置/文档；不修改现有平台源码/配置。
- 禁止：修改根 `package.json` 的 `three` 版本、现有 `vite.config.ts`、`src/main.ts`、`src/platform/*`、`src/audio/*`、`src/render/*`；禁止执行 `publish`。

## 检查计划

- 隔离检查：`git status --short` / `git diff --name-only` 确认现有平台文件未改。
- 现有平台回归：`cd projects/game && npm test && npm run typecheck && npm run e2e:platforms`。
- 抖音构建：在 `douyin/` 执行独立构建，检查产物尺寸/无外链/无 WebAudio 合成调用/Three 版本。
- 官方 CLI：授权后 `check --json`、`preview`/`web-preview.sh selftest`、`pack --json`。
