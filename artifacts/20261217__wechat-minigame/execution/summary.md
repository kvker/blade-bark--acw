# 执行摘要

日期：2026-12-17（UTC）

## 产出位置

- 独立工程：`projects/wechat-minigame/`（新增，未改动 `projects/game/` 任何文件）
- 构建产物：`projects/wechat-minigame/dist/`（微信开发者工具可直接打开的小游戏工程目录；已 gitignore，由 `npm run build` 生成）
- e2e 变体：`projects/wechat-minigame/dist-e2e/`（注入占位广告位 ID 的 mock-wx 构建，已 gitignore）
- 配置字段：`my-ai-config/aksk/daodun-dog.jsonc` 新增 `WECHAT_*` 字段（`WECHAT_APP_ID=wx2b80c820f60647ba`、三个广告位 ID 为空待回填、状态说明）；已独立提交 `ad8a183`
- 提交：主工作区 `86d0851 feat(wechat): 新增 Blade & Bark 微信小游戏独立工程（复用玩法逻辑，接入分享/广告/存档）`（只包含 `projects/wechat-minigame` 与 `artifacts/20261217__wechat-minigame`；未动 `projects/game` 的其他未提交改动与 `artifacts/index.json`）

## 实现要点

- **复用主项目玩法**：`src/game/`（GameEngine 240Hz、timeline、rng、difficulty）与 `src/config.ts` 通过相对 import 直接复用；难度 ×2/×1/×0.75/×0.5 与时长 30/60/120/300s、一刀即败、结算与最佳记录规则与主项目一致。
- **渲染与 UI**：three r160 自包含 vendor（拷贝自 `projects/game/douyin/vendor/three`，主包 4MB 约束内）；`src/render/` 来自抖音子工程适配版，`GameRenderer` 改为接收 `wx.createCanvas()` 主画布并用平台 viewport 计算尺寸（dpr 上限 1.5）；Canvas 2D HUD（720×1560）按中文文案重写，新增暂停遮罩、激励视频复活按钮/加载/失败提示。
- **无 DOM 适配**：`src/platform/env.ts` 向 `GameGlobal` 注入最小 `window`/`document`/`performance` shim，`document.createElement('canvas')` → `wx.createCanvas()` 离屏画布，主画布先创建；`performance.now` 回退 `Date.now`。
- **平台能力**：
  - `platform/wx.ts`：`wx.getWindowInfo()` 安全区 + `getMenuButtonBoundingClientRect()` 胶囊避让 + banner 额外避让；触摸事件转 720×1560 设计坐标（多指）；`onHide/onShow` 暂停冻结与恢复（保持暂停等待点击）；`onWindowResize`、音频中断、`vibrateShort`、`setKeepScreenOn`。
  - `platform/storage.ts`：`wx.getStorageSync/setStorageSync`，键 `daodun-dog.best.v3` / `daodun-dog.difficulty` / `daodun-dog.duration` 与主项目同结构；损坏数据与 IO 失败容错回退内存。
  - `platform/ads.ts`：banner（仅菜单/结算页、底部居中、`onResize` 重新避让、失败自动隐藏）、插屏（复用主项目 `shouldRequestInterstitial`：每 2 局且间隔 ≥30s，失败 load 重试后静默）、激励视频复活（仅 `isEnded === true` 发奖，单局一次，失败提示）。广告位 ID 由构建期 Vite define 从 `my-ai-config` 注入，为空时全部优雅降级。
  - `platform/share.ts`：`showShareMenu` + `onShareAppMessage` + `onShareTimeline`；query `from=share|timeline&difficulty=<>&duration=<>`；启动 `getLaunchOptionsSync().query` 套用难度/时长，`seed` 固定随机；分享封面 `share/cover-share.png`（500×400，由主项目 `store/itch-cover-630x500.png` 缩放）。
  - `audio/audio.ts`：`wx.createInnerAudioContext()` 实例池（2 个/音效 + 环境风声循环），包内 26 个离线 MP3（拷贝自 `projects/game/douyin/assets/audio`）。
  - 文案：`platform/i18n.ts` 默认 zh（复用主项目 `locales/zh.json` 72 键 + 微信专用 `shareTitle`/`shareTimelineTitle`/`adBannerNote` 两份语言），`WECHAT_LOCALE=en` 可切英文。
- **构建**：`scripts/build.mjs` 用 Vite 8 lib IIFE 单文件打包 `src/main.ts` → `dist/game.js`（约 605.6 KiB），复制 `game.json`、`project.config.json`（`compileType: "game"`, appid 注入）、`assets/audio/*.mp3`、`share/cover-share.png`；校验必需文件、占位符替换与 <4MB。整包 1.41 MB。
- **测试**：`tests/` 6 个文件 35 条单测（storage/ads/share/i18n/layout/env），`npm run typecheck` 通过；`scripts/mock-wx-e2e.mjs` 用 Playwright 无头 Chrome + mock `wx` 加载 `dist-e2e/game.js`，39 项断言全通过，覆盖完整流程（菜单→难度/时长→开始→暂停/恢复→格挡/抢攻→失败结算→激励视频未看完提示→完整观看复活→同局不可二次复活→再来一局→主菜单→分享→插屏节流→音频/震动→无页面错误），截图存 `execution/screenshots/01..06`。

## 验证证据

- `npm run check`：typecheck 通过；6 test files / 35 tests 通过；build 成功（`game.js 605.6 KiB`，整包 `1.41 MB`）。
- `npm run e2e`：全部通过（见上）。
- `projects/game` 零改动：`git status --short projects/game` 与本任务开始前完全一致（原有未提交改动均来自其他任务）；本任务 commit `86d0851` 仅含 `projects/wechat-minigame/` 与 `artifacts/20261217__wechat-minigame/`。
- 公众平台（ego lite 登录态，账号「玩弓箭的猫」）：开发管理页确认 AppID = `wx2b80c820f60647ba`；访问「流量主」提示「暂无访问权限（需在 管理-成员管理-项目成员-功能权限管理 配置 商业化 权限）」；首页提示「小程序备案 未备案」「微信认证 认证到期」；版本管理页无已上传版本内容。ego 任务空间已 `finish` 关闭，未改动任何后台设置。

## 偏离 spec / 待办

- **微信开发者工具服务端口关闭**：`cli islogin` 提示「IDE service port disabled」，需 @zweizhao 在 IDE「设置 → 安全设置」开启服务端口（并确认已登录该 AppID 开发者账号）；因此尚未完成 `cli open` / 模拟器编译 / 真机预览验证（AC-8 阻塞）。未执行 `upload` / 发布。
- **广告位 ID 未配置**：流量主无权限且通常需 UV 门槛，三个 `WECHAT_*_AD_UNIT_ID` 为空 → 当前小游戏可玩但无广告/无复活按钮；需有权限账号开通流量主并创建广告位后回填 jsonc 并 rebuild。
- **真机未验证**：WebGL1/WebGL2 实际表现、音频首次解锁、多指同时按、分享面板与朋友圈入口、胶囊避让需在真机确认；为 WebGL1 兼容已将雾纹理高度 96→128（POT），HUD 纹理 clamp + 无 mipmap。
- 下一步：@zweizhao 开启服务端口/扫码 → 我用 `cli open --project projects/wechat-minigame/dist` 验证模拟器与 `preview`，之后登记真机预览二维码与广告位回填。


## 第二轮：微信开发者工具模拟器验证（2026-12-17 05:40–06:10 UTC）

- @zweizhao 已开启开发者工具服务端口并授权 MCP 客户端 `blade-bark`；`cli islogin` 返回 `login:true`（开发者账号「心聆赵君」），`cli open --project projects/wechat-minigame/dist` 成功，工程以「小游戏模式」打开（窗口 `blade-bark-wechat - 2.02.2612010 Stable`，iPhone 12/13 模拟器，基础库 3.18.2）。
- **首次编译发现并修复：WebGL2 误判**。小游戏运行时（开发者工具）中 `gl = canvas.getContext('webgl2')` 返回 `VERSION = "WebGL 2.0 (OpenGL ES 3.0 Chromium)"`、`gl.constructor.name = "WebGL2RenderingContext"`，但全局 `WebGL2RenderingContext` 构造器为 `undefined`；three r160 `WebGLCapabilities` 判断为 WebGL1，走 GLSL1 扩展路径，`OES_standard_derivatives` 不可用 → 4 个着色器 `dFdx/dFdy` 编译失败（console error），NPOT 纹理/SRGB 警告。已在 `projects/wechat-minigame/vendor/three/build/three.module.js` 增加 WebGL2 探测（`gl.constructor.name` 或 `gl.getParameter(gl.VERSION)` 以 `WebGL 2.` 开头），不改主项目/douyin 的 three；同时保留 `wx.onError` 诊断与 `__bootError` 捕获。
- **修复后模拟器结果**：完整渲染菜单（中文 UI + 3D 场景/角色），console 仅剩基础库自带 1 条 HarmonyOS 提示、无 error/warn；通过 `wechatide automation_game_action` 指点验证：点「困难」切换高亮 → 切回「普通」→ 点「开始守夜」→ 倒计时 → 对局 → 不操作被刺击 → 失败结算页（格挡 0 / 抢攻 0 / 坚持 1.9 秒；个人最佳 · 普通 · 30 秒 · 格挡 0 · 抢攻 0 · 坚持 1.9 秒）→ 点「再来一局」开局（1.8 秒再次失败）→ 点「返回主菜单」回到菜单；证明触摸命中、安全区、结算法、wx storage 最佳记录、重开与回主页在真实小游戏运行时均正常。
- 证据截图：`execution/screenshots/10-devtools-menu.png`（模拟器菜单）、`14-devtools-result-defeat.png`（模拟器结算页）。
- 已通过 `wechatide create_preview_qrcode` 生成真机预览码 `execution/wx-preview-qr.png`（约 25 分钟有效）并作为 Raft 附件发到 `#bladebark:584aa5c4` 请 @zweizhao 扫码真机试玩。
- 流量主：@zweizhao 说明当前账号用户量不足、暂无流量主能力 → 广告位 ID 保持为空，游戏按设计优雅降级（不请求广告、失败结算不显示复活按钮）。ego lite 重新打开 mp.weixin.qq.com 提示「登录超时，请重新登录」，未能查看新管理员账号下的页面。
- `npm run check`（typecheck + 35 tests + build，`game.js 606.2 KiB` / 整包 1.41 MB）与 `npm run e2e`（39 项）在改动后重新通过。
- 仍待：@zweizhao 真机扫码试玩反馈（画面/帧率、音频解锁、多指同时按、胶囊避让、切后台恢复、转发/朋友圈）；真机有反馈后更新 Review/归档。
