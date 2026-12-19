# Blade & Bark 抖音小站独立子工程

将「刀盾狗 · 暗夜拼刀（Blade & Bark）」适配为抖音小站（移动端竖屏）互动内容的独立子工程。**与现有平台构建链隔离**：本目录、`scripts/build-douyin.mjs`、`scripts/generate-douyin-audio.mjs` 均为新增文件，不修改根项目的 `src/`、`index.html`、`vite.config.ts`、`scripts/build-platform.mjs`、`scripts/package.mjs`、`ios/` 与现有平台配置。

## 快速命令

```bash
# 在 projects/game/ 下执行
cd douyin && npm run build       # 输出到 ../dist-douyin/
npm run generate:audio           # 重新生成 assets/audio/*.mp3（通常无需执行）

# 官方抖音小站CLI（需要先登录授权）
douyin-interact-bridge-cli check projects/game/douyin --json
douyin-interact-bridge-cli preview projects/game/douyin
douyin-interact-bridge-cli pack projects/game/douyin --json
```

`publish`（投稿）只能在用户明确要求后执行；当前未执行上传或投稿。

## 目录结构

```text
douyin/
├── index.html                     # 竖屏入口，加载本地 three r160 importmap 与 SDK
├── openplay.json                  # detailEntry: scenes/detail.js
├── douyin-interact-bridge-sdk.js  # 官方基础 SDK（从官方 template 复制）
├── assets/audio/*.mp3             # 离线 44.1kHz MP3 音效（由脚本合成，运行时无 WebAudio 合成）
├── vendor/three/                  # 本地 three@0.160.1（r160）build + BufferGeometryUtils
└── src/
    ├── main.ts                    # 入口：dy Ready/生命周期/安全区、场景切换、帧循环、输入换算
    ├── runtime.ts                 # 场景共享运行时上下文
    ├── platform/dy.ts             # dy 封装：deferFeedReady、watchSafeArea、onLifecycleChange、震动
    ├── platform/archive.ts        # dy 云存档：最佳记录与难度/时长偏好
    ├── scenes/feed.ts             # Feed 场景：仅独立单击 + 宿主平台主按钮
    ├── scenes/detail.ts           # 详情页场景：完整拼刀玩法（难度/时长/对局/结算/重试）
    ├── audio/audio.ts             # HTMLAudio 实例池，只播放包内 MP3，首次点按后解锁
    ├── ui/draw.ts / layout.ts     # 全部界面 Canvas 绘制与安全区布局/命中
    └── render/                    # 由根项目 src/render 适配到 three r160 的独立副本
```

## 适配要点

- **隔离**：仅通过相对 import 复用根项目 `src/game/` 纯逻辑（引擎、时间线、难度/时长）与 `src/config.ts`；Three.js 固定使用本地 `vendor/three` r160，不依赖根项目 `three@0.187`。
- **Feed 与详情页分离**：`scenes/feed.ts` 与 `scenes/detail.ts` 是两个独立场景文件；Feed 只响应独立单击（格挡/抢攻即时反馈），不使用拖拽、长按、双击；进入详情的平台主按钮由宿主提供，不在 Canvas 自绘。全部控件热区 ≥ 88×88 设计像素（按 `safeArea` / `avoidAreas` 重排）。
- **Canvas UI**：界面全部由 `src/ui/draw.ts` 使用 Canvas 2D 合成到 Three.js 画布之上，无 HTML 业务控件、无业务弹窗、无自由文本输入。
- **dy 接入**：同步初始化调用 `dy.deferFeedReady()`，首帧可玩后触发 Ready；统一使用 `dy.onLifecycleChange` 处理 `hide` / `show` / `scene`；订阅安全区变化并重排 UI 与命中区；跨次进度走 `dy.loadArchive` / `dy.saveArchive`，读档失败时继续可玩且不覆盖云档。
- **音频离线化**：`scripts/generate-douyin-audio.mjs` 将原 WebAudio 合成音效离线渲染为包内 44.1kHz MP3；运行时只用 `<audio>` 播放包内资源，无 `AudioContext` / 振荡器 / 效果器调用，首帧静音、首次点按后播放。
- **Three.js r160 白名单**：pixelRatio 上限 1.5，阴影贴图尺寸 ≤ 1024，单渲染器单画布，无外部网络请求 / 外链字体 / 外链资源。
- **构建**：`scripts/build-douyin.mjs` 以 Vite 仅作 TS 打包器，`three` 外部化给 `dist-douyin/vendor/three/build/three.module.js`，并把动态场景 import 处理为 CLI 可静态识别的相对路径；同时复制 `index.html`、`openplay.json`、SDK、vendor 与 MP3。

## 构建产物与验证状态

- 产物目录：`projects/game/dist-douyin/`（约 2.8 MiB，含 26 个离线 MP3、three r160 与三段场景脚本）。
- 打包目标：`projects/game/release/daodun-dog-douyin.zip`（由官方 CLI `pack` 产出）。
- 根项目回归：`npm run typecheck`、`npm test`（39 条单测）已通过；现有平台构建/打包链未改动。
- 官方 CLI `check` / 无头自检 / `pack`：需要先完成抖音小站CLI 登录授权与使用资格；用户已人工提交申请，审核通过后再继续（2026-12-16 任务已 `paused`）。结果与未覆盖范围记录在任务 Artifact `artifacts/20261216__douyin-xiaozhan-isolated-adapt/`。
- 尚未执行 `upload` / `publish`；模拟器/真机能力尚未完全对齐，实际效果以真机为准。
