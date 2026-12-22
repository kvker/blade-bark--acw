# Blade & Bark 抖音小站独立子工程

将「刀盾狗 · 暗夜拼刀（Blade & Bark）」适配为抖音小站（移动端竖屏）互动内容的独立子工程。**与现有平台构建链隔离**：只在本目录、`scripts/build-douyin.mjs`、`scripts/generate-douyin-audio.mjs`、`scripts/douyin-cover.mjs` 与 `store/douyin/` 里改动，不修改根项目的 `src/`、`index.html`、`vite.config.ts`、`scripts/build-platform.mjs`、`scripts/package.mjs`、`ios/` 与现有平台配置。

## 快速命令

```bash
# 在 projects/game/douyin/ 下执行
npm run build                  # 输出到 ../dist-douyin/（node ../scripts/build-douyin.mjs）
npm run generate:audio         # 重新生成 assets/audio/*.mp3（通常无需执行）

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
