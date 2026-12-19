# 需求与完成标准

## 目标

在不改动现有其他平台构建/源码的前提下，新增隔离的抖音小站子工程，将 Blade & Bark 适配为符合抖音小站移动端竖屏容器规范的互动内容，并尽可能完成本地/官方校验与打包准备。

## 范围

- 新增 `projects/game/douyin/` 独立子工程（独立 `package.json`、Vite 配置、Canvas UI、Feed/Detail 场景、dy 适配、离线音频、本地 three r160）。
- 新增独立构建入口/脚本与构建产物 `dist-douyin/`、`release/daodun-dog-douyin.zip`（若官方工具可用）。
- 文档同步更新（项目文档、`my-ai-config` 配置/说明），不执行投稿发布（`publish`）。

## 约束

- 现有 `src/`、`index.html`、`vite.config.ts`、`scripts/build-platform.mjs`、`scripts/package.mjs`、`ios/`、现有平台配置不得修改；只允许新增独立文件/目录。
- 抖音版 Three.js 固定 r160（`three@0.160.1`），不改变根项目 `three@0.187`。
- 官方规范：Feed 仅独立单击、两个场景文件、平台主按钮、Canvas 渲染 UI、安全区/避让、`dy` 生命周期/Ready/云存档、包内 44.1kHz MP3、ZIP < 50 MiB。
- 不执行抖音投稿；需要登录授权时向用户索取扫码授权。

## 完成标准

- [ ] AC-1: 现有平台零影响：原有平台构建链与源码未改动；`npm test`、`npm run typecheck` 与现有平台打包/e2e 回归通过。
- [ ] AC-2: 独立抖音子工程位于 `projects/game/douyin/`，拥有独立依赖（three@0.160.1）与独立构建输出 `dist-douyin/`，不依赖根项目 three@0.187。
- [ ] AC-3: 完成抖音容器适配：Feed 与详情页两个场景文件分离；Feed 只支持独立单击并通过平台主按钮进入详情；详情页保留完整拼刀玩法与难度/时长/结算/重试；所有界面为 Canvas UI，无 HTML 业务控件/弹窗。
- [ ] AC-4: 接入 `dy` SDK：安全区/避让、生命周期、`deferFeedReady`、云存档（读档失败可继续玩，跨次进度不依赖 localStorage）；无外链、无 `tt`/`openplay`、无自由文本输入。
- [ ] AC-5: 音频离线化为包内 44.1kHz MP3，运行时无 WebAudio 合成/效果调用，保留核心音效且首次点按后才播放。
- [ ] AC-6: Three.js r160 白名单合规：本地 vendor r160、pixelRatio ≤ 1.5、阴影贴图 ≤ 1024、无 canvas 上下文冲突等阻断问题。
- [ ] AC-7: 官方 CLI 校验与打包流程可用：`check` 无阻断错误、无头 `selftest` 通过（Feed/Detail）、`pack` 产出 `release/daodun-dog-douyin.zip`（如 CLI 登录/授权阻塞则明确记录阻塞与已完成的替代验证）。
- [ ] AC-8: 文档与配置同步：`PUBLISHING.md` / 子工程 README / `aksk/daodun-dog.jsonc` / `my-ai-config` 说明更新；未擅自执行 `publish`。
- [ ] AC-9: 变更通过 git-flow 提交推送，并记录执行摘要与 Review 证据。

## 方案（摘要）

采用推荐方案 A：独立抖音子工程。`douyin/` 独立管理 `three@0.160.1`、Vite 构建、Canvas UI、`scenes/feed.js` 与 `scenes/detail.js`、dy 适配、离线音频；仅通过相对 import 复用 `src/game/` 纯逻辑。根项目不改任何现有平台文件。官方 CLI/Skill 用于校验、无头自检、打包与预览；未授权前先完成隔离工程与本地浏览器验证。
