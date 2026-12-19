# projects/game 工作单元说明

「刀盾狗 · 暗夜拼刀 / Blade & Bark」——纯前端 3D（Vite + TypeScript + Three.js）反应拼刀 H5 游戏，目标平台为 YouTube Playables，面向海外用户（**英文单语界面**）与 **100% 移动端**。

## 开始前先读

- `README.md`：规则、配置、命令、Playables / Facebook 对接对照与上传步骤。
- `PUBLISHING.md`：各平台发布清单、隐私站点与用户需配合的事项。
- `douyin/README.md`：抖音小站独立子工程（隔离于现有平台构建链）；改抖音版前先读，不要修改现有平台源码/配置。
- `store/listing.md`：门户文案、年龄分级/隐私问卷草稿与素材尺寸映射。
- `src/config.ts`：普通难度、30 秒时长的基准时间 / 节奏参数；四档难度（简单/普通/困难/地狱，默认普通）倍率与 30/60/120/300s 时长选项在 `src/game/difficulty.ts`（`applyDifficulty` / `applyRoundOptions`）。
- `src/platform/i18n.ts`：运行时英文文案词典（菜单、HUD、飘字、结算、暂停、按钮 aria）。`index.html` 的 `<title>`、meta description、静态 aria 与 `data-i18n` 节点兜底文本为页面固有部分，改文案时必须与词典同步。

## 常用命令

```bash
npm run test             # 规则、时间线、难度/时长与广告策略单测，改判定规则后必须跑
npm run typecheck
npm run build            # 类型检查 + YouTube 版 dist/
npm run build:facebook   # 类型检查 + Facebook 版 dist-facebook/
npm run e2e              # 需先启动 dev(5173) 或 preview(4173)
npm run package:all      # 输出 9 个平台 release zip（playable / facebook / crazygames / poki / itch / taptap / y8 / gamemonetize / gamedistribution）
npm run e2e:platforms    # mock SDK 校验全部平台生命周期、游戏事件与广告（含 Y8 / GameMonetize / GameDistribution）
npm run build:ios        # Capacitor iOS 离线构建（dist-ios/，无平台 SDK）
npm run ios:sync         # 构建并同步到 ios/App（Capacitor SPM 工程）
( cd douyin && npm run build )  # 抖音小站独立构建 -> dist-douyin/（不影响其他平台）
```

npm 安装用 `--registry=https://registry.npmmirror.com`。

## 边界与约定

- `src/game/` 是纯逻辑，不得引入 DOM / Three.js；`src/render/` 只读快照与事件做表现，不参与判定。
- 判定时间单位统一在配置里写毫秒，引擎内部换算成秒；tick 固定 240Hz。
- 改规则要同步补 `src/game/*.test.ts`；改配置默认值、`DIFFICULTY_SCALE` 或 `DURATION_OPTIONS` 要同步 README 的配置表、难度表与时长表。
- 难度按倍率缩放敌人的前摇 / 收招（动画时长）及前摇提示音时长，以及玩家举盾动作三段（前摇 / 判定窗 / 收招）；不改变随机间隔、玩家刺击动作与判定规则；默认难度为普通，四档（easy/normal/hard/hell），默认时长 30s。
- 音频全部在 `src/audio/sfx.ts` 纯 WebAudio 合成（无外部音频文件）：音效 + 环境氛围 + 程序化哥特 BGM 循环（管风琴/合唱/低音/定音鼓/拨弦/钟声 + 卷积混响，72 BPM、16 小节无缝循环）；BGM 开关持久化 `daodun-dog.music`（默认开）。
- 判定全量（保留动作表现）：举盾是点按触发的一次性动作（抬盾前摇 → 举盾 → 落盾收招只是动画，从按下瞬间到动作结束整段都算格挡）；刺击的前摇 / 判定窗 / 后摇也是动画，整个刺击动作期间敌人进入竖劈前摇即抢攻成功。动作期间不能再举盾或刺击（输入忽略、不缓存，按住只算一次）。`src/game/engine.ts` 的 `pressShield()` / `pressThrust()` 为唯二动作输入。
- 界面文本统一放在 `locales/en.json` / `locales/zh.json`，通过 `GAME_LOCALE=en|zh` 按打包方式选择（TapTap 默认 zh），运行时读取 `i18n.json`，不做游戏内切换；改文案必须同步两份配置。
- 时长只修改 `roundDurationMs`，与难度互不重置；默认 30s。偏好键 `daodun-dog.difficulty` / `daodun-dog.duration` / `daodun-dog.mode`；个人最佳按模式分桶（`daodun-dog.best.v3`：经典 `难度-时长`，如 `normal-30s`；狂暴 `frenzy-难度-120s`）。
- 玩法模式 `classic`（经典，原规则）/ `frenzy`（狂暴 · 2 分钟固定 120s、不选时长）：`src/game/difficulty.ts` 的 `applyRoundOptions(..., mode)` 仅狂暴时把 `roundDurationMs` 固定为 120s；狂暴时间线由 `src/game/timeline.ts` 的 `generateFrenzyTimeline` 生成（连段 1–15 刀、波内连续出刀无间隙 startAt=上一刀 endAt、波间休息 650–1300ms×提速、线性提速 1.0→0.75、前摇下限 240ms、快慢刀变体 fast/normal/slow 0.85/1/1.45 权重 24/52/24；抢攻成功立即解除刺击输入锁定，踉跄最多持续到下一刀起手不压缩前摇）；`AttackEvent.variant/burstIndex/burstPos` 供渲染与音效使用；经典 `generateTimeline` 不变。
- **面向海外用户与移动端**：玩家可见文案、页面 title / meta、aria-label 只能英文；运行时文案集中在 `src/platform/i18n.ts`，静态 HTML 文案（title / meta / 静态 aria / 兜底文本）在 `index.html` 同步维护。不得重新引入中文文案、Enter / 键盘操作说明或 A / D 键位角标；隐藏键盘绑定仅作调试、可访问性与自动化测试回退，不在界面展示。
- `index.html` 头部必须保留 `<!--PLATFORM_SDK-->` 占位符，由 `vite.config.ts` 按 `GAME_PLATFORM` 注入对应平台 SDK 且位于游戏模块之前；非目标平台不加载对方 SDK；运行时除平台 SDK 外不得增加外部网络请求、外链字体或音频文件。
- 广告策略集中在 `src/platform/ads.ts`（每 2 局一次、最短间隔 30 秒），平台调用统一走 `src/platform/adapter.ts`；CrazyGames 用 midgame 广告、Poki 用 commercialBreak 且只允许在再次进入 gameplay 前、YouTube/Facebook 用各自插屏；TapTap H5 仅支持激励视频（`src/platform/taptap.ts`，失败结算页「观看视频复活」，单局一次，仅宿主注入 `tap` 时显示）；修改后必须跑 `npm run e2e:platforms`。
- Poki 的 `gameplayStart/Stop` 与 CrazyGames 的 game 事件必须严格去重，由 `adapter.ts` 统一管理状态。
- Facebook 插屏广告位 ID 来自 `my-ai-config/aksk/daodun-dog.jsonc`，不得硬编码到源码。
- 所有资源路径必须相对（Vite `base: './'`）；`firstFrameReady` / `gameReady` 只能各调用一次；不要用 `preventDefault()` 处理 `Esc`。
- 美术资源全部程序化生成（Canvas / 几何体 / WebAudio）；`store/` 只放门户素材，`scripts/` 不进入构建产物。
