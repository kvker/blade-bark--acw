# 执行 Spec

## 目录与产物

```text
projects/wechat-minigame/
├── package.json / tsconfig.json / vitest.config.ts / .gitignore
├── README.md
├── project.config.json.template (或直接 project.config.json → 复制到 dist)
├── game.json
├── share/cover-share.png (500×400 分享卡封面，由主项目 store 封面裁切)
├── vendor/three/ (r160 build + BufferGeometryUtils，拷贝自 douyin/vendor/three)
├── assets/audio/*.mp3 (拷贝自 douyin/assets/audio)
├── src/
│   ├── main.ts
│   ├── platform/{env.ts,wx.ts,storage.ts,ads.ts,share.ts,i18n.ts}
│   ├── audio/audio.ts
│   ├── render/* (来自 douyin/src/render，适配入参 canvas / wx)
│   └── ui/{draw.ts,layout.ts,feedback.ts}
├── scripts/{build.mjs,mock-wx-e2e.mjs}
└── tests/*.test.ts (或 src/**/*.test.ts)
```

构建产物：`projects/wechat-minigame/dist/`（`game.js`、`game.json`、`project.config.json`、`assets/audio/*.mp3`、`share/cover-share.png`）。

## 平台层要点

- **env.ts**：模块顶层创建主画布（第一次 `wx.createCanvas()`），注入 `GameGlobal.window = GameGlobal`（`innerWidth/innerHeight/devicePixelRatio` 取自 `wx.getWindowInfo()`）、`document.createElement/createElementNS('canvas')` → `wx.createCanvas()`、`document.body.appendChild` noop、`performance.now` 回退 `Date.now`、主画布补 `addEventListener/removeEventListener/style` 以适配 three r160。
- **wx.ts**：封装 `wx.getWindowInfo()`/`getMenuButtonBoundingClientRect()` 生成安全区快照（`safeArea` + `avoidAreas` 含右上胶囊按钮与 banner 区域，换算到 720×1560 设计坐标）；触摸事件 `wx.onTouchStart/Move/End/Cancel` 转设计坐标；`wx.onHide/onShow` 暂停恢复；`wx.onWindowResize`；`wx.vibrateShort`；`wx.showShareMenu/onShareAppMessage/onShareTimeline`。
- **storage.ts**：`loadBestMap/saveBest/loadDifficultyPref/saveDifficultyPref/loadDurationPref/saveDurationPref`，键与结构同主项目（`daodun-dog.best.v3` / `daodun-dog.difficulty` / `daodun-dog.duration`）；wx storage 失败时静默回退内存，不崩溃。
- **ads.ts**：构建期注入 `__WX_BANNER_AD_UNIT_ID__` / `__WX_INTERSTITIAL_AD_UNIT_ID__` / `__WX_REWARDED_AD_UNIT_ID__`（空串即未配置）。
  - banner：仅菜单/结算显示，底部居中，`onResize` 计算避让高度；`show()` 失败静默。
  - interstitial：复用主项目 `shouldRequestInterstitial`（每 2 局且 ≥30s），结算页展示后触发；展示期间冻结引擎与音频；失败静默。
  - rewarded：失败结算页「观看视频复活」按钮——仅 `!victory && !revivedThisRound && canShowRewardedAd()` 显示；点击后完整观看（`res.isEnded === true`）才 `engine.reviveFromDefeat()` 并发奖，否则提示 `reviveFailed`；单局一次。
  - 广告模块使用可注入的 `wx` 依赖，便于单测 mock。
- **i18n.ts**：构建期 `__WX_LOCALE__`（默认 `zh`，可 `WECHAT_LOCALE=en`），import `../game/locales/<locale>.json`；`t(key)` 缺失回退；微信专用文案（分享标题、广告提示等）在本模块内维护两份。
- **audio.ts**：`wx.createInnerAudioContext()` 实例池（每个音效 2–3 个实例），`src='assets/audio/*.mp3'`；首次触摸 `unlock()`；`setPaused` 暂停/恢复；`wx.onAudioInterruptionBegin/End` 处理。

## 游戏流程（main.ts）

- 状态：`difficulty` / `durationSec`（从 wx storage 读，非法值回退默认 normal/30s）；`config` 同一对象引用 `applyRoundOptions` 更新。
- 场景流：menu → startRound（倒计时 3-2-1 → playing）→ result（胜利/失败）→ retry / home / 激励视频复活。
- 事件音效/反馈/震动/飘字与主项目、抖音版一致（格挡成功、抢攻成功、受击、破防、胜利/失败等）。
- 输入：menu 点难度/时长/开始；playing 左下出刀圆按钮（touchstart → `pressThrust()`）、右下举盾圆按钮（按住 → `setShieldHeld(true)`，多指支持）；result 点重试/主菜单/复活；暂停遮罩点击任意处恢复。
- 广告：`showResult()` 成功后 `maybeShowInterstitial()`；`requestRevive()` 流程照搬主项目（冻结引擎/音频、`isEnded` 才复活、恢复 HUD/renderer.resetRound、不重复触发）。
- 调试入口：`GameGlobal.__daodun`（engine/renderer/startRound/debugPlay/setFreeze/getSnapshot/getTimeline/getAdState/getPlatformInfo/selectDifficulty/selectDuration/goHome/pauseGame/resumeGame）。
- `?seed=` 等价：`wx.getLaunchOptionsSync().query.seed` 固定随机；分享 query 可携带 `difficulty`/`duration`。

## UI（ui/draw.ts + layout.ts）

- 从 douyin 版移植并本地化：全部可见文案走 i18n（默认 zh），文案键与主项目 `locales/zh.json` 对齐；新增微信专用文案（`shareTitle`、`reviveAd` 已存在、`pauseTitle/Hint` 已存在）。
- 菜单：眉题/标题/副标、两张规则卡、难度四选、时长四选、开始按钮、底部提示。
- 对局：倒计时数字、顶部计时 & 进度条、格挡/抢攻/难度 chips、操作提示、左右圆按钮（出刀 / 举盾）、GO 提示、飘字与闪屏/受击红晕。
- 结算：胜负 eyebrow/title/sub、三项统计、个人最佳行（含难度+时长）、NEW BEST 徽标、复活按钮（仅可复活时显示，含 loading 文案 + 提示行）、再来一局、返回主菜单。
- 暂停遮罩：`pauseTitle` + `pauseHint`（点击任意处继续）。
- 布局：基于安全区（含胶囊避让与可选 banner 避让）计算矩形；按钮热区 ≥ 88 设计像素；支持多指同时按（盾+刺）。
- `HudRenderer` 使用 `wx.createCanvas()`（经 env shim 的 document.createElement）创建 720×1560 离屏 CanvasTexture，逐帧在 three WebGL 上合成。

## 验证计划

1. `npm run typecheck`（tsc --noEmit）。
2. `npm test`（vitest）：storage、ads（策略 + mock wx 生命周期/复活门控/降级）、share payload、i18n 键覆盖、layout 命中/安全区/避让。
3. `npm run build`：产物存在性、体积 < 4MB、无外链请求、`project.config.json` compileType=game/appid 正确。
4. `npm run e2e`：mock-wx 无头 Chrome 加载 `dist/game.js`，完成 menu→难度/时长→开始→倒计时→格挡/抢攻判定（用 `__daodun.debugPlay` 固定时间线）→结算→失败→激励视频复活（mock 广告 isEnded）→回菜单；断言 localStorage 等价存档、分享回调、广告调用、暂停/恢复。
5. 微信开发者工具：尝试 CLI 打开/预览；若服务端口关闭或需扫码，记录到 `execution/summary.md` 并在 #bladebark 登记给 @zweizhao 的扫码/操作清单。

## 约束

- 不改 `projects/game` 任何文件；不把广告位 ID/密钥写进源码；不执行上传/发布。
- 构建后 `dist/` 应可直接用微信开发者工具打开（项目目录 = `projects/wechat-minigame/dist`）。
