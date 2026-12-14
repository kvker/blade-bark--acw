# projects/game 工作单元说明

「刀盾狗 · 暗夜拼刀 / Blade & Bark」——纯前端 3D（Vite + TypeScript + Three.js）反应拼刀 H5 游戏，目标平台为 YouTube Playables，面向海外用户（**英文单语界面**）与 **100% 移动端**。

## 开始前先读

- `README.md`：规则、配置、命令、Playables 合规对照与上传步骤。
- `src/config.ts`：普通难度、30 秒时长的基准时间 / 节奏参数；四档难度倍率与 30/60/120/300s 时长选项在 `src/game/difficulty.ts`（`applyDifficulty` / `applyRoundOptions`）。
- `src/platform/i18n.ts`：运行时英文文案词典（菜单、HUD、飘字、结算、暂停、按钮 aria）。`index.html` 的 `<title>`、meta description、静态 aria 与 `data-i18n` 节点兜底文本为页面固有部分，改文案时必须与词典同步。

## 常用命令

```bash
npm run test        # 规则与时间线单测，改判定规则后必须跑
npm run typecheck
npm run build       # 类型检查 + dist/
npm run e2e         # 需先启动 dev(5173) 或 preview(4173)；或 npm run package 验证构建
npm run package     # 输出 release/daodun-dog-playable.zip
```

npm 安装用 `--registry=https://registry.npmmirror.com`。

## 边界与约定

- `src/game/` 是纯逻辑，不得引入 DOM / Three.js；`src/render/` 只读快照与事件做表现，不参与判定。
- 判定时间单位统一在配置里写毫秒，引擎内部换算成秒；tick 固定 240Hz。
- 改规则要同步补 `src/game/*.test.ts`；改配置默认值、`DIFFICULTY_SCALE` 或 `DURATION_OPTIONS` 要同步 README 的配置表、难度表与时长表。
- 难度只缩放敌人的前摇 / 收招（动画时长）及前摇提示音时长，不改变随机间隔、玩家动作与判定规则；默认难度为普通。
- 时长只修改 `roundDurationMs`，与难度互不重置；默认 30s。偏好键 `daodun-dog.difficulty` / `daodun-dog.duration`；个人最佳按 `难度-时长` 分桶（`daodun-dog.best.v3`，如 `normal-30s`）。
- **面向海外用户与移动端**：玩家可见文案、页面 title / meta、aria-label 只能英文；运行时文案集中在 `src/platform/i18n.ts`，静态 HTML 文案（title / meta / 静态 aria / 兜底文本）在 `index.html` 同步维护。不得重新引入中文文案、Enter / 键盘操作说明或 A / D 键位角标；隐藏键盘绑定仅作调试、可访问性与自动化测试回退，不在界面展示。
- `index.html` 头部必须保持 `https://youtube.com/game_api/v1` 脚本在游戏模块之前；运行时不得增加外部网络请求、外链字体或音频文件。
- 所有资源路径必须相对（Vite `base: './'`）；`firstFrameReady` / `gameReady` 只能各调用一次；不要用 `preventDefault()` 处理 `Esc`。
- 美术资源全部程序化生成（Canvas / 几何体 / WebAudio）；`store/` 只放门户素材，`scripts/` 不进入构建产物。
