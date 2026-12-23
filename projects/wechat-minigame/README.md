# Blade & Bark 微信小游戏独立工程

将「刀盾狗 · 暗夜拼刀（Blade & Bark）」适配为**微信小游戏**的独立工程。**与主项目 `projects/game/` 隔离**：不修改主项目的 `src/`、`index.html`、`vite.config.ts`、`scripts/` 与各平台构建链；仅通过相对 import 复用主项目纯逻辑与文案配置。

- AppID：`wx2b80c820f60647ba`（后台名称「玩弓箭的猫」，账号主体已由 ego lite 登录确认）
- 目标运行环境：微信小游戏（无 DOM），竖屏，主包上限 4MB；当前整包约 1.4 MB
- 文案：默认中文（复用主项目 `locales/zh.json` 72 键 + 微信专用文案），可用 `WECHAT_LOCALE=en` 切英文

## 快速命令

```bash
cd projects/wechat-minigame
npm install --registry=https://registry.npmmirror.com   # 首次
npm run build        # 构建微信小游戏工程 -> dist/
npm run typecheck    # tsc --noEmit
npm test             # vitest：存档 / 广告 / 分享 / 文案 / 布局 / 无 DOM 环境 shim
npm run check        # typecheck + test + build
npm run e2e          # mock-wx 无头 Chrome 端到端（自动构建 dist-e2e 并注入占位广告位）
npm run shots        # 备案截图 14 张（直接加载已构建的 dist/，无广告/无调试浮层，1080×2340）
```

用微信开发者工具打开 **`dist/`** 目录（`dist/project.config.json` 已含 AppID 与 `compileType: "game"`，`dist/game.js` 为单文件 IIFE 产物）。

## 目录结构

```text
wechat-minigame/
├── game.json                       # 小游戏配置（竖屏、隐藏状态栏）
├── project.config.template.json    # 构建时替换 __APPID__ 写入 dist/project.config.json
├── share/cover-share.png           # 5:4 分享卡封面（500×400，裁切自主项目门户封面）
├── assets/audio/*.mp3              # 24 个离线音效（拷贝自抖音子工程离线合成结果；含 4 档难度的前摇音，简单档 easy 共 2 个）
├── vendor/three/                   # 本地 three r160（build + BufferGeometryUtils，拷贝自 douyin/vendor/three）
├── src/
│   ├── main.ts                     # 入口：流程状态机、输入、广告/分享/存档接入、调试入口 GameGlobal.__daodun
│   ├── platform/
│   │   ├── env.ts                  # 无 DOM 适配层：window/document shim、主画布 wx.createCanvas()、viewport
│   │   ├── wx.ts                   # 安全区+胶囊避让快照、720×1560 设计坐标换算、触摸/生命周期/震动
│   │   ├── storage.ts              # wx storage 存档（与主项目同键同结构）
│   │   ├── ads.ts                  # banner / 插屏 / 激励视频（空广告位优雅降级）
│   │   ├── share.ts                # 转发给朋友 / 朋友圈 + query 携带难度与时长
│   │   ├── growth.ts               # 免费增长小能力（1.0.5）：朋友推荐组件 / 游戏更新提醒 / 游戏圈入口（PageLinkController）
│   │   └── i18n.ts                 # 文案（默认 zh，可 en）
│   ├── audio/audio.ts              # wx.createInnerAudioContext 实例池
│   ├── render/                     # three r160 场景/角色/特效（来自抖音子工程适配版，改为注入主画布）
│   └── ui/{draw.ts,layout.ts,feedback.ts,pause.ts,swipe.ts}  # 720×1560 Canvas 2D HUD（菜单/对局/结算/暂停/飘字）+ 准备倒计时/滑动映射纯函数
├── scripts/
│   ├── build.mjs                   # Vite IIFE 打包 + 静态资源复制 + 产物校验
│   └── mock-wx-e2e.mjs             # mock wx 无头端到端
└── tests/*.test.ts                 # vitest 单测（13 文件 92 条）
```

## 游戏内容（与主项目一致）

- 玩法逻辑直接复用 `../game/src/game/`（`GameEngine` 240Hz 固定步长、`timeline`、`rng`、`difficulty`、`swordplay`）与 `../game/src/config.ts`，判定规则、时间线、四档难度（简单 / 普通 / 困难 / 地狱，倍率以主项目 `difficulty.ts` 为准，默认普通）、四档时长（30 / 60 / 120 / 300 秒，默认 30 秒）、一刀即败与结算规则一致。
- **玩法模式（菜单 GAME MODE 三选项，与主项目 `f8f15e7` 同步）**：三种模式（`classic` 经典 / `frenzy` 狂暴 / `swordplay` 剑斗）菜单都显示并生效「难度」（四档，默认普通）+ 第二行选择（默认 30s 档），切换模式保留当前选择。`frenzy` 狂暴不再写死 2:00，按所选时长铺排连段 / 提速 / 快慢刀（副标题「连段狂潮」，第二行仍是回合时长 30/60/120/300s）。`swordplay` 剑斗：**第二行直接是「BOSS 血量」档（10 / 20 / 40 / 100 滴血，内部映射 30/60/120/300s 档）**，刀盾狗固定 3 心；**不计时、不显示倒计时、至死方休**（HUD 只显示血条 10 等分刻度 + `当前/最大` + 3 心；打空 BOSS 血获胜、3 心耗尽落败，无超时判负、无复活）；难度缩放节奏与判定窗口（简单节奏 ×1.25 / 窗口 ×2、困难 ×0.75、地狱 ×0.5；简单不拉长间隔）不变；硬直内点左键短刀/右键盾击攻击 1 次掉 1 血；时间线不按时间截断，招式池用尽时由 `extendSwordplayTimeline` 续接补招；BOSS 被命中后的受击后仰/击退动画只占 recover 前 25%（`src/render/swordHitReact.ts`，普通 95ms/380ms，按难度等比），之后回到中性待机，玩法数值/节奏不变。模式偏好写 `daodun-dog.mode`，最佳记录键三模式都按「模式+难度+时长」分桶（经典 `normal-30s`、狂暴 `frenzy-难度-时长s`、剑斗 `swordplay-难度-时长s`，剑斗时长即血量档 300s=100 血；旧剑斗键 `swordplay-难度` 回退读取）。
- 表现层沿用抖音子工程已降级的 **three r160** 场景/角色/特效（`src/render/`），小游戏画布为 `wx.createCanvas()` 第一块屏幕画布，离屏贴图/HUD 画布走 env shim 的 `document.createElement('canvas')` → `wx.createCanvas()`。
- UI 全部为 Canvas 2D 绘制再经 `THREE.CanvasTexture` 合成（720×1560 设计坐标系，HUD 画布按真机物理宽度 1:1 分配像素、封顶 2 倍，材质 `toneMapped:false`），无 DOM 控件；安全区避开刘海与右上胶囊按钮，按钮热区 ≥ 88 设计像素，支持多指同时按「出刀 + 举盾」。
- 3D 渲染像素比按屏幕面积预算（`min(devicePixelRatio, 2.5, sqrt(2.8e6/(w*h)))`），真机 3x 屏不再固定 1.5 倍发糊（曾试过帧率自适应与 fps=1 浮层，@zweizhao 确认真机帧率正常后按要求移除，commit d76831d 回退到当前固定像素比）。`three` 以 `target: es2017` 打包，`project.config.json` 关闭 `es6`/`enhance`（避免开发者工具注入 `@babel/runtime` 运行时报错导致模拟器黑屏，产物本身已是 ES2017，兼容微信 8.x 主流机型）。
- 结算卡片淡入 0.28s：HUD 重绘缓存 key 用 `resultFadeBucket(age)`（floor 分桶 0..12，最后一桶只在 alpha=1 时到达），避免卡片停在半透明不再重绘（`tests/hud-fade.test.ts` 守护）。
- 音效为包内离线 MP3，通过 `wx.createInnerAudioContext()` 实例池播放；首次触摸解锁环境风声。
- 背景音乐与主项目「血月守夜」同一份程序化哥特循环 BGM（D 小调 72 BPM 16 小节，与 `projects/game/src/audio/sfx.ts` 同算法）：`src/audio/bgm.ts` 用 `wx.createWebAudioContext()` 实时合成（不增包体，基础库不支持时优雅降级静音），首次触摸时启动，暂停/切后台随音效一起 suspend/resume；菜单底部 `♪ 配乐 开/关` 切换并持久化到 `daodun-dog.music`（默认开）。`onHide` 自动暂停、`onShow` 停在暂停页等玩家点「继续守夜」（暂停遮罩）。三模式对局的操作键统一放在屏幕左右 1/4 中心（`x=0.25w / 0.75w`，即 180 / 540 设计像素，约束在安全区内）。对局右上角有暂停按钮（经典/狂暴/剑斗通用，92×92，不压计时/血条面板与 chips；剑斗点击暂停优先于滑动起手、不创建滑动指针不算失误）；暂停遮罩为明确按钮「继续守夜 / 重新开始 / 回主菜单」（空白处不再恢复）；点「继续守夜」先走 1.5s 准备倒计时 3→2→1（`src/ui/pause.ts`，期间引擎/计时/音效/输入全部冻结，归零才恢复）；准备倒计时中切后台退回暂停菜单。剑斗硬直窗口 `staggerMs` 取主项目 450ms（难度缩放 563/450/338/225ms），HUD 的 ×1 破绽提示与倒计时条随 `staggerTotal/staggerRemaining` 同步。

## 微信小游戏能力

| 能力 | 说明 |
| --- | --- |
| 转发给朋友 / 群 | `wx.showShareMenu({ withShareTicket: true, menus: ['shareAppMessage', 'shareTimeline'] })` + `wx.onShareAppMessage`；标题用 `shareTitle`，封面 `share/cover-share.png`，query：`from=share&difficulty=<难度>&duration=<秒>` |
| 分享到朋友圈 | `wx.onShareTimeline`；query：`from=timeline&difficulty=…&duration=…` |
| 分享回流 | 启动时读取 `wx.getLaunchOptionsSync().query`：`difficulty` / `duration` 合法时套用为本次运行配置（不覆盖本地偏好）；`seed` 可固定随机（调试） |
| Banner 广告 | 仅菜单页 / 结算页底部居中显示，开局自动隐藏；`onResize` 后按真实高度重新布局避让按钮；`onError` / `show` 失败自动隐藏 |
| 插屏广告 | 结算页出现后按主项目策略触发：每 2 局一次且间隔 ≥ 30 秒（复用 `../game/src/platform/ads.ts` 的 `shouldRequestInterstitial`）；展示期间冻结引擎/音频；失败静默 |
| 激励视频（复活） | 失败结算页显示「观看视频复活」按钮；仅 `onClose` 的 `res.isEnded === true` 才调用 `engine.reviveFromDefeat()` 并保留得分/存活时间；中途关闭/报错/无填充保持结算页并提示「看完完整视频才能复活哦」；**单局仅一次**（复活后按钮隐藏） |
| 本地存档 | `wx.getStorageSync / setStorageSync`，键与结构同主项目：`daodun-dog.best.v3`（三模式都按「模式+难度+时长」分桶：经典 `难度-时长s` 如 `normal-30s`；狂暴 `frenzy-难度-时长s`；剑斗 `swordplay-难度-时长s`，其中时长代表 BOSS 血量档 30s=10 / 60s=20 / 120s=40 / 300s=100 血，旧版 `swordplay-难度` 回退读取；格挡+抢攻多者优先，相同看存活时间 +1ms 容差）、`daodun-dog.difficulty`（四档：easy / normal / hard / hell）、`daodun-dog.duration`、`daodun-dog.mode`（classic / frenzy / swordplay）、`daodun-dog.music`（背景音乐开关 '1'/'0'）；读写失败静默回退内存 |
| 评价与推荐（朋友推荐组件，1.0.5） | `wx.createPageManager()` + 官方推荐 openlink 常量（`RECOMMEND_OPENLINK`）；启动时预加载（`load`），结算「高光时刻」（胜利 / 新纪录 `improved`）卡片淡入 0.55s 后拉起 `show`；同一局只拉一次；本局若弹了插屏则不叠加；`destroy` 回调的 `isRecommended` 记录在 `recommendLastResult`（基础库 3.8.6+ 才返回，低版本缺省不影响）；不用道具奖励诱导推荐 |
| 游戏更新提醒（长期订阅，1.0.5） | 菜单底部「更新提醒」小按钮：点击调用 `wx.requestSubscribeSystemMessage({ msgTypeList: ['SYS_MSG_TYPE_WHATS_NEW'] })`（基础库 ≥ 2.32.1 才显示入口）；启动时用 `wx.getSetting` 读取 `subscriptionsSetting.itemSettings.SYS_MSG_TYPE_WHATS_NEW === 'accept'`，已订阅显示「已订阅更新」；订阅一次长期有效，平台在版本生效后自动下发服务通知（提审时勾选更新词条） |
| 游戏圈入口（1.0.5） | 菜单底部「游戏圈」小按钮：`wx.createPageManager()` + 后台「游戏圈基础设置」拿到的 openlink（构建常量 `__WX_GAME_CLUB_OPENLINK__` / 配置 `WECHAT_GAME_CLUB_OPENLINK`，**为空时不显示入口**，不阻塞提审） |
| 其他 | `wx.vibrateShort`（格挡/抢攻/受击/得分）、`wx.setKeepScreenOn`、`wx.onWindowResize` 重排、`wx.onAudioInterruptionBegin/End` 静音恢复 |

### 广告位配置（不入源码）

广告位 ID 由构建脚本从 `my-ai-config/aksk/daodun-dog.jsonc` 的 `WECHAT_*` 字段读取并以 Vite `define` 常量注入 `dist/game.js`（同名环境变量优先覆盖）：

| 字段 | 用途 |
| --- | --- |
| `WECHAT_BANNER_AD_UNIT_ID` | 菜单/结算页 banner（如 `adunit-xxxxxxxx`） |
| `WECHAT_INTERSTITIAL_AD_UNIT_ID` | 结算插屏 |
| `WECHAT_REWARDED_AD_UNIT_ID` | 失败结算激励视频复活 |
| `WECHAT_APP_ID` | 写入 `project.config.json`（默认 `wx2b80c820f60647ba`） |
| `WECHAT_GAME_CLUB_OPENLINK` | 游戏圈入口 openlink（后台「游戏圈基础设置」获取；默认空 = 菜单不显示「游戏圈」小按钮；拿到后回填 `aksk/daodun-dog.jsonc` 或环境变量再 `npm run build`） |

**当前三个广告位 ID 均为空**：小游戏会正常可玩，只是不展示广告、不显示复活按钮（`ads.canShowRewarded()` 为 false）。开通流量主并创建对应广告位后，回填 `aksk/daodun-dog.jsonc` 并重新 `npm run build` 即可生效。局部调试可用环境变量临时注入占位/真实 ID，例如：

```bash
WECHAT_BANNER_AD_UNIT_ID=adunit-xxx WECHAT_REWARDED_AD_UNIT_ID=adunit-yyy npm run build
```

## 构建产物（dist/）

```text
dist/
├── game.js                 # 单文件 IIFE（含 three r160 场景 + 游戏逻辑 + 平台层，ES2017），约 672 KiB
├── game.json               # {"deviceOrientation":"portrait","showStatusBar":false,...}
├── project.config.json     # compileType: "game", appid: wx2b80c820f60647ba
├── assets/audio/*.mp3      # 24 个包内音效
└── share/cover-share.png   # 分享卡封面
```

构建脚本会校验：必需文件存在、构建常量占位符已全部替换、整包 < 4MB。`dist/` 与 `dist-e2e/` 为构建产物（已 gitignore）。

## 自动化验证

- `npm run typecheck`：通过。
- `npm test`（13 个测试文件 / 92 条）：`tests/storage.test.ts`（同键同结构、分桶、比较规则、容错、wx storage 适配、easy 存档分桶读取、模式偏好持久化、三模式按模式+难度+时长分桶互不覆盖、旧键兼容回退）、`tests/swordplay-hp.test.ts`（剑斗四档时长→10/20/40/100 血、经典/狂暴仍限时且血量恒 10、不计时超过设定时长不判负、100 血档时间线不截断+续接补招、难度缩放与血量无关）、`tests/swordHitReact.test.ts`（BOSS 受击动画 25% 比例：四档难度 recover 不变、25% 时刻后权重恒 0、单峰曲线、异常兜底）、`tests/ads.test.ts`（空配置降级、banner 生命周期与避让、插屏失败重试、激励视频 `isEnded` 门控与并发、主项目插屏策略）、`tests/share.test.ts`、`tests/i18n.test.ts`（主项目 zh/en 112 键一致 + 暂停/继续文案 + 微信专用文案两语言键一致）、`tests/layout.test.ts`（安全区/胶囊避让、720×1560 坐标、三选项玩法模式行 + 4 难度按钮 + 4 时长按钮、按钮 ≥ 88、窄屏 320 模式行在安全区内、banner 避让、菜单底部小按钮行（更新提醒/配乐/游戏圈，三枚等宽居中、按启用情况居中、窄屏 320 在安全区内）、音乐开关不重叠、对局暂停按钮与暂停遮罩三按钮 ≥ 88 且不压面板/chips、窄屏 320 亦在安全区内）、`tests/pause.test.ts`（继续准备倒计时 1.5s、3/2/1 分档与归零）、`tests/swipe.test.ts`（剑斗滑动 8 方向分类、最小拖动阈值、起手侧→武器映射）、`tests/env.test.ts`（无 DOM 环境 shim）、`tests/hud-fade.test.ts`（结算淡入重绘分桶）、`tests/bgm.test.ts`（WebAudio 不可用降级、首次 unlock 调度声部、开关与 suspend/resume）、`tests/growth.test.ts`（1.0.5：基础库版本比较 / 更新提醒订阅与 getSetting 状态 / PageLinkController 预加载·拉起·失败静默·destroy 回调）。
- `npm run e2e`（mock-wx 无头 Chrome，`dist-e2e/` 注入占位广告位 ID + 占位游戏圈 openlink）：102 项断言全通过，覆盖 启动/菜单截图 → WebAudio BGM 解锁/开关/持久化 → 菜单底部小按钮行（更新提醒/配乐/游戏圈三枚在安全区内）→ 更新提醒长期订阅（`msgTypeList=[SYS_MSG_TYPE_WHATS_NEW]`、显示已订阅）→ 游戏圈入口用配置 openlink 拉起 → 难度/时长选择与 wx storage → 开始/倒计时 → 经典两键在 25%/75% 屏宽中心 → onHide 暂停时间冻结 + BGM 挂起 / onShow 保持暂停 / 点击恢复 + BGM 恢复 → 固定时间线点按举盾格挡 1 次（按住只算一次）+ 抢攻 1 次 + 失败 → 最佳记录写 storage → 激励视频未看完不发奖并提示 → 完整观看复活成功且保留得分 → 同一局二次失败不再提供复活 → 再来一局 → 返回主菜单 → 分享 payload / showShareMenu → 插屏第 2 局展示 1 次、第 3 局 30s 内被节流 → 音频/震动触发 → **三模式难度+时长 / 剑斗 SWORDPLAY**：菜单点模式按钮切换并持久化 `daodun-dog.mode` → 切模式保留当前难度/时长（默认普通 + 30s）→ 狂暴 30s 开局按所选时长（时间线按 30s 铺排）→ 狂暴菜单可切难度/时长（困难 + 60s → 开局 duration=60）→ 剑斗菜单切难度/血量档（普通 / 10 血档；四档 30s→10 / 60s→20 / 120s→40 / 300s→100、刀盾狗恒 3 心；切回经典 BOSS 血量恒 10 且仍限时）→ 地狱难度前摇 280 / 精准窗口 90 / 硬直 225 生效 → 剑斗两键也在 180/540 → 剑斗开局 10 血 / 3 心 / 不计时（duration=0、remaining=0）→ 剑斗暂停按钮不触发滑动/失误、暂停期间拖动无效且冻结、准备倒计时期间滑动/点按输入冻结 → 真实触摸从正确一侧朝箭头方向滑动精准化解（敌硬直，`staggerTotal=0.45`）→ 硬直内点左键短刀攻击 1 次（-1 血、硬直立即结束）→ BOSS 受击动画在 recover 前 25% 内完成（命中约 160ms 后 `renderer.enemy.hitReactWeight` 归零且仍在 recover 内）→ 第二次化解 + 点右键盾击（8 血）→ 3 心掉光失败、不提供激励复活、最佳记录写 `swordplay-normal-30s`（精准化解 2 / 连斩命中 2）→ 再来一局 → 剑斗 100 血档开局：100/100、3 心、duration=0、时间线 200 招不按 300s 截断 → 人为把 roundDurationMs 改到 1.5s 后开局等待 2.8s 仍在对局（不计时、无超时判负）→ **免费增长小能力（1.0.5）**：启动预加载朋友推荐组件（官方 openlink `load`）→ 首次失败（非胜利/非新纪录）不拉起 → 新纪录结算淡入后拉起 `show`（同一局只拉一次、destroy 回调记录 `isRecommended`）→ 无页面错误。
- 截图证据：`artifacts/20261217__wechat-minigame/execution/screenshots/`（01–06 为 mock-wx e2e；10、14 为首轮微信开发者工具模拟器截图；16 为修复后模拟器菜单全屏背景；17、18 为 zweizhao 真机反馈截图：首页旧面板、胜利结算停在半透明）。
- 微信开发者工具模拟器（iPhone 12/13，基础库 3.18.2）：已通过 `cli open` + `wechatide` 工具验证菜单渲染（中文 UI + 3D 场景）、点选难度、开始守夜 → 倒计时 → 对局 → 失败结算 → 最佳记录显示 → 再来一局 / 返回主菜单；console 无报错（仅基础库自带 HarmonyOS 提示）。
- **three r160 补丁（vendored）**：微信开发者工具/小游戏运行时不一定暴露全局 `WebGL2RenderingContext` 构造器，three r160 原判断 `typeof WebGL2RenderingContext !== 'undefined' && gl.constructor.name === 'WebGL2RenderingContext'` 会误判为 WebGL1，导致 `dFdx/dFdy` 着色器编译失败（材质报错/黑屏）。已在 `vendor/three/build/three.module.js` 的 `WebGLCapabilities` 中补充按 `gl.constructor.name` 与 `gl.getParameter(gl.VERSION)` 字符串（`/^WebGL 2\./`）判断 WebGL2；不改主项目与 douyin 的 three。`__WX_*` 构建常量与启动错误诊断（`wx.onError` / `__bootError`）保留在 `platform/env.ts` 与 `main.ts`。
- 调试入口：小游戏内 `GameGlobal.__daodun`（浏览器 mock 下 `window.__daodun`）暴露 `engine / swordEngine / classicEngine / renderer / startRound / debugPlay / getSnapshot / getLayout / getAdState / getPlatformInfo / getMode / selectMode / swipe / swordTap / selectDifficulty / selectDuration / goHome / pauseGame / resumeGame / requestResume / getResumeCountdown / isPaused / requestRevive`。

## 在微信开发者工具中打开 / 预览 / 上传

> 本机微信开发者工具已安装并在运行，但**服务端口处于关闭状态**，官方 `cli` 无法直接调用；需要 @zweizhao 在 IDE 内一次性开启（见下）。

1. 打开微信开发者工具 → 右上角「设置 / 偏好设置」→「安全设置」→ 打开 **服务端口**；确认工具已登录拥有 AppID `wx2b80c820f60647ba` 权限的开发者账号（未登录时用微信扫码）。
2. 打开项目：开发者工具选择「小游戏」→ 导入项目 → 目录选择 `projects/wechat-minigame/dist`（AppID 会自动从 `project.config.json` 读取；或命令行 `"/Applications/wechatwebdevtools.app/Contents/MacOS/cli" open --project projects/wechat-minigame/dist`）。
3. 模拟器编译检查：菜单四档难度/四档时长、配乐开关、开始对局、出刀/举盾、结算、分享按钮、vConsole 无报错；`GameGlobal.__daodun.getPlatformInfo()` 查看配置识别情况。
4. 真机预览：工具栏「预览」生成二维码，用手机微信扫码（需 @zweizhao 扫码）；真机上重点确认 WebGL 渲染、音频解锁与播放、触摸多点同时按、安全区/胶囊避让、onHide/onShow 暂停恢复、分享面板与朋友圈入口。
5. 上传：工具栏「上传」或 `cli upload --project projects/wechat-minigame/dist -v <版本号> -d <备注>`（需登录 + 服务端口；**本次未执行上传**）。上传后到公众平台「版本管理」提交审核、发布。

### 当前状态 / 需要 @zweizhao 操作的事项

1. **开发者工具服务端口**：已开启（`cli islogin` 返回 `login:true`，`cli open --project dist` 成功）；MCP/wechatide 工具需在 IDE 弹窗中对该 client 点一次「允许」。
2. **真机验收（已完成）**：@zweizhao 四轮扫码反馈后确认「功能和 UI 都 OK」，并确认帧率正常（此前以为是帧率低，实测是错觉；帧率自适应/`fps=1` 浮层已按要求移除，commit `d76831d`）。最终代码 = `b12c56c`（含清晰度/首页全屏背景/结算淡入修复 `f7e9680`、ES2017+Babel 规避 `06e9e1b`、结算排版 `d983ce0`），`dist/` 已重建（game.js 610.7 KiB，整包 1.41 MB）。微信小游戏发布（备案/认证/资料/上传提审）由 @BBPublish负责人 接手，见任务 `#bladebark:#2`。
3. **广告位（流量主）**：当前账号用户量不足，暂无流量主能力 → 三个 `WECHAT_*_AD_UNIT_ID` 保持为空，游戏按设计优雅降级（不请求广告、失败结算不显示复活按钮）。以后开通流量主并创建 **Banner / 插屏 / 激励视频** 广告位后，把 `adunit-…` 填入 `my-ai-config/aksk/daodun-dog.jsonc` 并 `npm run build` 即可生效。ego lite 的公众平台会话当前提示「登录超时，请重新登录」。
4. **发布前置（公众平台首页提示）**：「小程序备案」未备案（需在上架发布前完成）；「微信认证」显示认证到期。

## 边界与约定

- 不修改 `projects/game/` 下任何文件；主项目改动由 @BB负责人 负责。
- 不硬编码广告位 ID / 密钥；仅 AppID 是公开信息。
- 主项目 `src/game/` 逻辑或 `locales/*.json` 文案变更后，重新 `npm run typecheck && npm test && npm run build` 即可同步；主项目 72 键文案一致性由 `tests/i18n.test.ts` 守护。
- 未执行过 `upload` / 发布；广告位为空时不会产生任何广告请求。
