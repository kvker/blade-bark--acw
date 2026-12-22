# Blade & Bark 抖音小站独立子工程

将「刀盾狗 · 暗夜拼刀（Blade & Bark）」适配为抖音小站（移动端竖屏）互动内容的独立子工程。**与现有平台构建链隔离**：只在本目录、`scripts/build-douyin.mjs`、`scripts/generate-douyin-audio.mjs`、`scripts/douyin-cover.mjs` 与 `store/douyin/` 里改动，不修改根项目的 `src/`、`index.html`、`vite.config.ts`、`scripts/build-platform.mjs`、`scripts/package.mjs`、`ios/` 与现有平台配置。

## 快速命令

```bash
# 在 projects/game/douyin/ 下执行
npm run build                  # 输出到 ../dist-douyin/（node ../scripts/build-douyin.mjs）
npm run generate:audio         # 重新生成 assets/audio/*.mp3（通常无需执行）

# 变体（#35）：单模式三版（classic / frenzy / swordplay）各出一份 → dist-douyin-<variant>/
npm run build:variants          # = node ../scripts/build-douyin.mjs --variant all
node ../scripts/build-douyin.mjs --variant classic   # 只出一版；默认 full（三模式完整版 → dist-douyin/）

# 在 projects/game/ 下执行（需要先登录抖音小站CLI：auth status --json）
douyin-interact-bridge-cli check douyin --json
bash ~/.agents/skills/douyin-interact-bridge-skill/scripts/web-preview.sh selftest douyin --dpr 1 --evidence <目录外>/evidence
douyin-interact-bridge-cli pack douyin --json      # → release/daodun-dog-douyin.zip
```

`publish`（投稿）只能在用户明确要求后执行；当前未执行上传或投稿。**每个互动内容只投稿一次，投稿后不可更新。**

## 目录结构

```text
douyin/
├── index.html                     # 竖屏入口，加载本地 three r160 importmap 与 SDK
├── openplay.json                  # detailEntry: scenes/detail.js
├── douyin-interact-bridge-sdk.js  # 官方基础 SDK（从官方 template 复制）
├── assets/audio/*.mp3             # 离线 44.1kHz MP3（含 bgm.mp3 哥特 BGM 循环、enemy_strike_sweep.mp3；由脚本离线渲染，运行时无 WebAudio 合成）
├── vendor/three/                  # 本地 three@0.160.1（r160）build + BufferGeometryUtils
└── src/
    ├── main.ts                    # 入口：dy Ready/生命周期/安全区、场景切换、帧循环、输入换算、双引擎（GameEngine + SwordplayEngine）
    ├── runtime.ts                 # 场景共享运行时上下文（classicEngine / swordEngine / engine / mode / setMode）
    ├── platform/dy.ts             # dy 封装：deferFeedReady、watchSafeArea、onLifecycleChange、震动
    ├── platform/archive.ts        # dy 云存档：三模式最佳记录（bestKey 分桶 + 剑斗旧键回退）与难度 / 时长·血量档 / 模式偏好
    ├── scenes/feed.ts             # Feed 场景：仅独立单击 + 宿主平台主按钮
    ├── scenes/detail.ts           # 详情页场景：三模式菜单 / 对局 / 结算 / 重试 / 暂停继续 / 剑斗滑动化解
    ├── audio/audio.ts             # HTMLAudio 实例池，只播放包内 MP3（音效 + 环境风声 + BGM 循环），首次点按后解锁
    ├── ui/draw.ts / layout.ts     # 全部界面 Canvas 绘制与安全区布局/命中（720×1560 设计坐标）
    └── render/                    # 由根项目 src/render 同步到 three r160 的独立副本（模型/动画/受击回弹 25% 与主项目一致）
```

## 同步内容（2026-12-22，对齐 main `8ee4c33`）

- **三模式**：`CLASSIC`（经典）/ `FRENZY`（狂暴：连段越来越快 + 快慢刀，按所选时长）/ `SWORDPLAY`（剑斗：六路剑/盾招式方向化解、精准/普通化解、硬直 450ms→地狱 225ms、每次硬直攻击 1 次、BOSS 血量 10/20/40/100 滴不计时、3 颗心 exhausted 落败）。
- **统一难度 + 第二行档位**：三模式都显示四档难度（`EASY / NORMAL / HARD / HELL`，默认普通）；第二行经典/狂暴是 `ROUND TIME` 30/60/120/300s，剑斗是 `BOSS HP` 10/20/40/100 HP；菜单规则行随模式切换。
- **引擎复用**：经典/狂暴 `src/game/engine.ts`；剑斗 `src/game/swordplay.ts`（`startRound(timeline, extend)` 用 `extendSwordplayTimeline` 续接补招）；时间线 `generateTimeline` / `generateFrenzyTimeline` / `generateSwordplayTimeline`；配置 `applyRoundOptions(DEFAULT_CONFIG, difficulty, durationSec, mode)` 写入同一 `config` 对象。
- **暂停 / 继续**：对局内左上角暂停按钮（倒计时/对局中可见）；遮罩 `RESUME` / `RESTART` / `MAIN MENU`；继续时 3-2-1 准备倒计时（期间引擎、计时、输入全部冻结）；暂停时音效/BGM 暂停、引擎不推进。
- **两键 25% / 75% 居中**：底部 STRIKE（短刀）/ BLOCK（盾牌）圆形按钮中心分别在屏幕 25% / 75%（720 设计坐标 x=180 / 540）；剑斗时作为左右键区起手点并随出招提示高亮对应一侧。
- **剑斗输入**：左半区起手拖拽 = 短刀（剑招 ↖ ↑ ↗），右半区 = 盾牌（盾招 → ↙ ↘）；最小位移 54 设计像素，8 方向判定与主项目 `classifySwipe` 一致；硬直期间点按左/右键 = 连斩 slash / 盾击 bash。
- **HUD**：经典/狂暴 = 倒计时 + 进度条 + BLOCKS/COUNTERS/难度 chips（狂暴显示 `FRENZY · 难度`）+ 提示；剑斗 = BOSS 血量面板（数值 + 10 等分刻度血条）+ 3 颗心 + 出招方向/武器提示（`DAGGER · LEFT` / `SHIELD · RIGHT` + 箭头 + 临近命中高亮）+ `STAGGER — 1 HIT! ×1` 破绽面板与剩余时间条；结算按模式切换文案与三格数据（剑斗：PERFECT PARRY / STRIKES / BLOOD DEALT `x/max`，最佳记录按 `swordplay-难度-时长s` 分桶）。
- **表现对齐**：`render/` 由根项目最新版同步（包含刀盾狗新模型、竖劈/刺击/格挡/受击动画、剑斗六招姿态、硬直破防、受击回弹 25%、剑斗命中顿帧反馈等）；`GameRenderer` 保留抖音适配（无 canvas 入参、自动挂载、DPR 封顶 1.5）。
- **离线音频**：`scripts/generate-douyin-audio.mjs` 新增 `enemy_strike_sweep.mp3`（下段斜扫风声）与 `bgm.mp3`（主项目「血月守夜」16 小节哥特 BGM 离线渲染为无缝循环 53.33s，96kbps 单声道 ≈ 626 KiB）；运行时仅 `<audio>` 播放包内 MP3，无 `AudioContext` / 振荡器 / 效果器调用。
- **云存档**：`ArchiveData` 增加 `mode`；最佳记录键用主项目 `bestKey`（`<diff>-<dur>s` / `frenzy-…` / `swordplay-…`），读取时用 `readBestFor` 兼容旧版 `swordplay-<难度>` 键；读档失败继续可玩且不覆盖云档。
- **全量中文化（2026-12-22，#34）**：新增 `src/ui/zh.ts` 直接复用主项目 `locales/zh.json`（与微信小游戏同一套中文文案）；Feed（血月之下的拼刀对决 / 刀盾狗 · 暗夜拼刀 / 刺击来袭 / 点按格挡·举起木盾 / 完整对决：经典 · 狂暴 · 剑斗）+ 详情菜单 / 规则卡 / HUD / 剑斗方向提示 / 破绽 / 暂停 / 倒计时 / 结算 / 最佳记录 / 飘字全部中文；`index.html` 改 `lang="zh-CN"`、title「刀盾狗 · 暗夜拼刀」。不再有任何英文界面句子。
- **底部两键上移（2026-12-22，#33）**：`PAD_UP_DESIGN = 148`（720×1560 设计坐标等效 80 CSS px），两键距安全区底 14+148 设计 px，左右仍为 25% / 75%（x=180 / 540）。
- **首屏就绪 / 音频**：入口顶层与官方模板一致 `const ready = dy.deferFeedReady();`（CLI 静态检查需要）；`audio.ts` 的 `makeAudio` 不写 `<audio>.preload`（SDK 合同该属性不可写）。

## 单模式三版（#35，2026-12-22）

智深（msg `896a5b5b`）：抖音小站每个互动内容只投稿一次、不能更新 → 把三个模式拆成三个单模式子游戏各投一次（已上线的三模式完整版保留不动）。三版共用本目录一套代码，用 Vite `define __DOUYIN_VARIANT__`（`src/variant.ts`）在构建时切换：

- **构建**：`dist-douyin-classic/`、`dist-douyin-frenzy/`、`dist-douyin-swordplay/`；默认 `npm run build` 仍为 `full`（三模式完整版 → `dist-douyin/`）。
- **锁定模式**：`LOCKED_MODE` = classic / frenzy / swordplay（`runtime.mode` 固定、`setMode` 忽略、云存档只恢复难度/时长档，不恢复模式）；菜单去掉「玩法模式」行，只留 难度 + 时长（剑斗为 BOSS 血量）+ 开始守夜。
- **菜单样式**：半透明深色蒙板改为整屏铺满（720×1560 全画布，`drawScreenMask`，菜单与 Feed 同口径），内容仍在安全区内；省下的空间补回首页玩法说明（经典/狂暴 `ruleNote`、剑斗 `swordRuleNote`，来自 `locales/zh.json`）；规则卡对齐核心：左「竖劈 / 点按出刀」右「刺击 / 点按举盾」，图标改为「敌人招式红底长剑圆徽章 → 你的应对金/蓝底匕首·盾牌圆徽章」（竖劈=剑尖朝下、刺击=横剑；`drawBadge`）；长剑图标重画（长直剑身+弧形护手，与匕首明显区分）；剑斗规则卡为「斜劈 / 竖劈 · 左侧 · 滑短刀」「斜扫 / 刺击 · 右侧 · 滑盾牌」。
- **修复**：结算淡入缓存 bug——`keyOf` 的 `resultKey` 改为 `Math.min(12, Math.round(min(1, age/0.28)*12))`（不再封顶在 1），淡入 0.28s 画完，「再来一局」金色按钮正常显示；`text()` 乘上外层 `globalAlpha`（结算淡入时文字与图形透明度一致）。
- **Feed 单击钩子**（平台只允许独立单击）：
  - classic：刺击→点按格挡（举盾）/ 竖劈→点按出刀（抢攻），与完整版一致；底部「完整对局：经典 · 一刀即败」。
  - frenzy：连段狂潮——每次单击「点按抢攻」，连斩计数递增（×1…×9 循环），飘字「抢攻！」；底部「完整对局：狂暴 · 连段狂潮」。
  - swordplay：剑招来袭→点按化解（精准化解触发硬直）→破绽出现！→点按出击（+1），1.8s 不点回到剑招来袭；底部「完整对局：剑斗 · 六路化解」；详情页才是完整滑刀玩法。
- **三版文案**（`src/variant.ts` `VARIANT_COPY`）：小标题/简介/Feed 底部按模式各一套。
- **封面 + 标题**：`scripts/douyin-cover.mjs --variant all`（默认）或 `--variant classic|frenzy|swordplay|full` → `store/douyin/cover-{classic,frenzy,swordplay}-1080x1920.{png,jpg}` + `-3x4-preview.png`（底图 `store/keyart-9x16.png`；小标题/钩子/装饰按钮按版本不同）。
  - **标题（智深 2026-12-22 定稿）**：经典 `这游戏巨难！！！我的刀盾大战吸血鬼`；狂暴 `这游戏巨难！！！游戏作者都玩不过去`；剑斗 `这游戏巨难！！！六路拼刀，刀刀破局`（各 17 字、≤30、互不重复）。
- **#37 小修（2026-12-22，样张复核后）**：① Feed 点按飘字改为在「简介↔状态条」「按钮↔页脚」两段空白中选较高一段取中点（`feedCalloutY`，正常竖屏落在状态条上方空白，有宿主观避区把按钮顶到中部时落在按钮下方场景空白），不压标题/状态条/按钮/页脚；② 结算「个人最佳」行改为按「·」分段拼行（`wrapClauses` + `bestSegments`），数字与单位不拆开、不再有孤字「秒」；③ 菜单玩法说明按标点子句拼行（`splitClauses`/`wrapClauses`，剑斗说明 3 行，不再拆「吸血鬼」）；④ 切场景时清空 Feed 残留飘字（`feedback.clear()`）；`draw.ts` 去掉旧的 `wrapLines`。
- **验证（三版均过，最终包）**：`check` errors 0（warnings 9）；`web-preview.sh selftest --dpr both`（基础往返）+ `--actions`（Feed 钩子→开始→等待结算/对局，DPR1/2 passed）+ `--scene detail` 详情冷启动均 `ok:true`；`pack` → `release/daodun-dog-douyin-{classic,frenzy,swordplay}.zip`；`check <zip>` errors 0。
  - 最终 zip：classic 1,239,982 B / sha256 `ee54446b591de9913fc2fe7b2712a3ca9bb3c6e0c71a14c72e2117ac2b30b628`；frenzy 1,239,990 B / sha256 `523b678ac856f29939ad36a499e16b22334f655c753853c139c8838a8febefe9`；swordplay 1,239,991 B / sha256 `3c3113a5dd69328bf28b8105511da113b3b29f1e5dd7b5dfe325df07bfe67ad0`。
  - 样张截图（本机 gitignored）：`store/tmp/douyin-variants/{classic,frenzy,swordplay}-{menu,feed,feed-tap}.png`、`{classic,frenzy}-result.png`、`swordplay-gameplay.png`；证据 `/tmp/dy-v-<v>/`（基础）、`/tmp/dy-v-<v>-actions/`、`/tmp/dy-v-<v>-detail/`。

## 抖音容器规范核对

- **Feed 与详情页分离**：`scenes/feed.ts` 与 `scenes/detail.ts` 是两个独立场景文件；Feed 只响应独立单击（格挡/抢攻即时反馈），不使用拖拽、长按、双击；进入详情的平台主按钮由宿主提供，不在 Canvas 自绘。全部控件热区 ≥ 88×88 设计像素（按 `safeArea` / `avoidAreas` 重排）。
- **Canvas UI**：界面全部由 `src/ui/draw.ts` 使用 Canvas 2D 合成到 Three.js 画布之上，无 HTML 业务控件、无业务弹窗、无自由文本输入。
- **dy 接入**：同步初始化调用 `dy.deferFeedReady()`，首帧可玩后触发 Ready；统一使用 `dy.onLifecycleChange` 处理 `hide` / `show` / `scene`；订阅安全区变化并重排 UI 与命中区；跨次进度走 `dy.loadArchive` / `dy.saveArchive`。
- **Three.js r160 白名单**：pixelRatio 上限 1.5，阴影贴图尺寸 ≤ 1024，单渲染器单画布，无外部网络请求 / 外链字体 / 外链资源。
- **构建**：`scripts/build-douyin.mjs` 以 Vite 仅作 TS 打包器，`three` 外部化给 `dist-douyin/vendor/three/build/three.module.js`，并把动态场景 import 处理为 CLI 可静态识别的相对路径；同时复制 `index.html`、`openplay.json`、SDK、vendor 与全部 MP3。

## 投稿素材（2026-12-22）

- 封面候选（竖版 1080×1920，PNG ≤10MB；9:16 供给，3:4 居中裁切内名称/关键视觉/装饰按钮完整）：`store/douyin/cover-1080x1920.png`（另 `.jpg` 备选、`cover-3x4-preview.png` 裁切预览）；脚本 `node scripts/douyin-cover.mjs`。
- 标题候选（≤30 字）：
  1. `这游戏巨难！！！刀盾狗暗夜拼刀，一刀即败`
  2. `这游戏巨难！！！看穿前摇才能活过血月`
  3. `这游戏巨难！！！一刀即败，你敢来吗`

## 构建产物与验证状态（2026-12-22，CLI 已授权）

- 产物目录：`projects/game/dist-douyin/`（约 3.5 MiB；`main.js` ≈ 179 KiB，含 28 个离线 MP3、three r160、vendor 与场景脚本）。
- 本地验证：`npm run build` 通过；douyin 源码严格 tsc 0 error；根项目 `npm run typecheck`、`npm test`（141 条单测）、`npm run e2e`、`npm run e2e:platforms` 全过，现有平台文件零改动。
- 官方抖音小站CLI（v1.2.0，已授权至 2027-01-21）——**以构建产物目录 `dist-douyin` 作为工程输入**（`douyin/` 源目录缺 `main.js`）：
  - `douyin-interact-bridge-cli check dist-douyin --json` → exit 0、**errors 0**、warnings 10（非阻塞静态提醒：regexp-unicode-property / canvas2d-gradient-alpha-bleed / three-canvas-texture-mipmap / api.budget ×2 / runtime-filtered 等）；压缩后包体 ≈ 1,237,249 B（<50MiB）。
  - `web-preview.sh selftest dist-douyin --dpr both` → exit 0、`ok: true`、`screen_painted: true`、`first_playable_frame_ms: 259`、`scene_7001_mode: explicit / count 1`、acceptance `iframe_loaded/detail_requested/detail_delivered/screen_painted` 均 true（`gameplay: requires-playtest`，真机待验）；中文界面截图目视无方框 / 无溢出 / 无裁切。
  - `douyin-interact-bridge-cli pack dist-douyin --json --out release/daodun-dog-douyin.zip` → `projects/game/release/daodun-dog-douyin.zip`，**1,237,248 B**，sha256 `e81ee9cf366966821fc8a98f7503d5dc1e1c5f7cb2344ab4c7f8b8cec779b2b9`。
  - 备注：`upload`/`publish` 由 @BBPublish负责人 执行（每个互动内容只投稿一次）；2026-12-22 首次上传的英文包（task `7721981421732580105`）未投稿，中文版终包用于重新 upload 覆盖。
