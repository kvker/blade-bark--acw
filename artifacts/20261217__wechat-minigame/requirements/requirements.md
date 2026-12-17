# 需求与完成标准

## 目标

在 `projects/wechat-minigame/` 新建独立微信小游戏工程，把 Blade & Bark 的完整玩法搬进微信小游戏（无 DOM 运行环境），并接入微信小游戏的分享、广告、本地存档等能力；不修改主项目 `projects/game` 的源码与构建链。

## 范围

- 新增独立工程 `projects/wechat-minigame/`：源码、构建脚本、单测、mock-wx 端到端脚本、README、产出 `dist/`（微信开发者工具可直接打开的小游戏工程）。
- 复用主项目 `projects/game/src/game/` 纯逻辑、`src/config.ts`、`locales/*.json`；参照 `projects/game/douyin/` 的 Canvas UI 与 three r160 渲染适配（自包含拷贝到本工程 vendor，不依赖主项目构建链）。
- 微信能力：转发分享（`wx.onShareAppMessage` / `wx.onShareTimeline` / `wx.showShareMenu`）、广告（banner / 插屏 / 激励视频，广告位 ID 从 `my-ai-config` 注入，空则优雅降级）、本地存档（`wx.getStorageSync/setStorageSync`，沿用主项目键与结构）、生命周期/安全区/震动/音频。
- 文档：本工程 README；`my-ai-config/aksk/daodun-dog.jsonc` 增加 `WECHAT_*` 字段（不输出密钥）。

## 约束

- 不修改主项目 `projects/game` 下任何文件。
- 不硬编码广告位 ID、AppID 之外的密钥到源码；广告位从 `my-ai-config/aksk/daodun-dog.jsonc` 读取并在构建时注入。
- 英文文案键与主项目保持同步；微信版默认中文（`locales/zh.json`），额外微信专用文案放在本工程内。
- 游戏内容与主项目一致：四档难度（ease/normal/hard/hell，默认 normal，仅缩放出招前摇/收招动画）× 四档时长（30/60/120/300s，默认 30s）；一刀即败、撑满时长获胜；最佳记录按 `难度-时长s` 分桶，比较规则为格挡+抢攻多者优先、相同看存活时间。
- 需要扫码/图形点击的事项（开发者工具登录、服务端口、真机预览、上传确认、流量主/广告位开通等）先登记清楚，等 @zweizhao 处理。

## 完成标准

- [ ] AC-1: 主项目 `projects/game` 零改动（`git status` 无本任务造成的新改动）。
- [ ] AC-2: 独立工程 `projects/wechat-minigame/` 可构建，`dist/` 产出可被微信开发者工具作为小游戏项目打开（`game.js`、`game.json`、`project.config.json`、`assets/`、分享图）。
- [ ] AC-3: 玩法与主项目一致：复用主项目 `src/game/` + `config.ts` 与 `difficulty.ts`；菜单四档难度 × 四档时长、倒计时、对局、结算、最佳记录与偏好存档逻辑一致。
- [ ] AC-4: 无 DOM 适配层：`game.js` 在无 DOM 的小游戏环境可运行（document/window/canvas 适配、触摸输入、安全区/胶囊避让、生命周期暂停恢复、resize）。
- [ ] AC-5: 微信能力接入：转发给朋友/群与朋友圈、banner / 插屏 / 激励视频复活（失败结算页单局一次，仅 `isEnded` 发奖，广告位为空时优雅降级并保持可玩）、`wx` 本地存档、震动、音频。
- [ ] AC-6: 测试与验证：`npm run typecheck`、`npm test`（mock wx 单测：存档/广告/分享/布局/文案）通过；mock-wx 无头 e2e 跑通完整流程（菜单→选难度时长→对局格挡/抢攻→结算→激励复活→存档）；产出体积 < 4MB。
- [ ] AC-7: 文档与配置：`projects/wechat-minigame/README.md` 记录构建/调试/真机与上传步骤、广告位配置、扫码清单；`my-ai-config/aksk/daodun-dog.jsonc` 增加 `WECHAT_*` 字段（不泄露密钥内容）。
- [ ] AC-8: 微信开发者工具验证：能打开工程并编译/预览；若因服务端口或登录需扫码阻塞，明确记录阻塞原因、已完成的替代验证与给 @zweizhao 的扫码清单。
- [ ] AC-9: 本 Artifact 的 execution/review 证据完整（`review/review.json` 覆盖 AC-1..AC-8）。

## 方案（摘要）

采用 `projects/game/douyin/` 已验证的隔离适配模式：
- 源码复用主项目 `../game/src/game/*`、`../game/src/config.ts`、`../game/locales/*.json`；three 使用自包含 vendor r160（拷贝自 douyin/vendor/three）。
- `src/platform/env.ts` 在小游戏启动最早期向 `GameGlobal` 注入最小 DOM shim（`window`、`document.createElement('canvas')` → `wx.createCanvas()`、主画布 `wx.createCanvas()`、`performance` 等），使 three r160 与渲染/贴图代码无改动或少改动运行。
- UI 沿用抖音版 720×1560 Canvas 2D → `THREE.CanvasTexture` 合成方案（`ui/draw.ts` + `layout.ts`），文案改为读取本工程 i18n（默认 zh），结算页增加「观看视频复活」按钮与提示，暂停遮罩、banner 避让。
- 平台层新建 `platform/wx.ts`（系统信息/安全区/胶囊/触摸/生命周期/震动）、`platform/storage.ts`（wx storage）、`platform/ads.ts`（banner/插屏/激励视频 + 复用主项目 `shouldRequestInterstitial`）、`platform/share.ts`；音频改为 `wx.createInnerAudioContext` 实例池播放包内 MP3（拷贝 douyin 已生成音频）。
- 构建：`scripts/build.mjs` 用 Vite（单文件 IIFE）打包 `src/main.ts` → `dist/game.js`，注入 `__WX_AD_*__` / `__WX_LOCALE__` 常量，复制 `game.json`、`project.config.json`、`assets/audio`、分享图；`dist/` 即开发者工具工程目录。
- 验证：vitest mock-wx 单测；`scripts/mock-wx-e2e.mjs` 用 Playwright 无头 Chrome + mock `wx` 驱动 `dist/game.js` 完整流程；微信开发者工具 CLI 在服务端口可用时打开/编译/预览，否则登记扫码阻塞。
