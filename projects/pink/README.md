# Blade & Bark — Pink / Cocos 版

「刀盾狗 · 暗夜拼刀（Blade & Bark）」的 **Pink（Cocos Creator 4.0.0-beta.4）** 移植工程，目标平台为 `web-mobile`。玩法、三模式（经典 / 狂暴 / 剑斗）、四难度 × 四档时长（剑斗为 BOSS 血量档）、英文单语界面与程序化 3D 表现均按 `projects/game` 完整复刻；`projects/game` 保持原样，仅作参考与现有平台发布基线。

## 环境

- 本机安装 PinK（`/Applications/PinK.app`，自带 Cocos Creator `4.0.0-beta.4` 引擎与 CLI）。
- **构建**：`node scripts/build.mjs`（自动调用 PinK 内置 Electron Node 运行 Cocos CLI，规避系统 Node 与 CLI 原生模块的 ABI 差异）。
- **逻辑测试**：`node tests/run-logic.mjs`（使用本机 Cocos 引擎自带的 TypeScript 转译，不新增 npm 依赖）。
- **浏览器冒烟**：需要本机 Chrome 与 `playwright-core`（优先读取本工程 `node_modules`，否则复用同级 `../game/node_modules/playwright-core`，也可用 `PLAYWRIGHT_PATH` / `CHROME_PATH` 指定）。

## 常用命令

```bash
cd projects/pink

# 构建 web-mobile（输出 build/web-mobile/）
node scripts/build.mjs

# 本地静态服务（默认 http://127.0.0.1:4173/）
node scripts/serve.mjs

# 纯逻辑测试（经典 / 狂暴 / 剑斗引擎、难度/时长、最佳记录、剑斗受击动画，共 123 项）
node tests/run-logic.mjs

# 浏览器冒烟（真实构建产物 + 手机视口触控 + 横竖屏，30 项检查）
node tests/browser-smoke.mjs --out /tmp/pink-smoke-shots
```

也可以用 PinK 直接打开本目录（`projects/pink`），运行场景 `assets/scenes/main.scene` 预览。

## 玩法与操作

- 经典：敌人 **刺击（THRUST）**→点按右下方 **BLOCK（盾）**；**竖劈（CLEAVE）**→在竖劈前摇期间点按左下方 **STRIKE（匕首）** 抢攻；一刀即败，撑满所选时长获胜。
- 狂暴（FRENZY）：敌人连续段出刀并全程提速，混入快刀 / 慢刀；规则同上。
- 剑斗（SWORDPLAY）：不计时，打空 BOSS 血量获胜、3 心耗尽落败。敌人六种招式按 剑招（左半屏短刀起手）/ 盾招（右半屏盾牌起手）出招，按 HUD 箭头方向同向拖动化解：精准化解使敌人硬直，硬直窗口内点按左键（短刀连斩）或右键（盾击）造成 1 格伤害；每次硬直只允许命中一次。
- 隐藏键盘回退（调试 / 自动化，不在界面展示）：
  - 经典 / 狂暴：`A/J/←` 刺击，`D/K/→/↓/空格` 盾挡；
  - 剑斗：`Q/W/E` 短刀（↖/↑/↗），`←/→/↓` 盾牌（←/→/↓），`J` 连斩，`K/空格` 盾击；
  - `P/Esc` 暂停/继续，`Enter/空格` 开始或重玩，菜单方向键切换选项。
- 调试钩子：`window.__daodun`（`engine`、`renderer`、`sfx`、`config`、`startRound/debugPlay`、`selectMode/selectDifficulty/selectDuration`、`swipe/swordTap`、`goHome/pauseGame/resumeGame`、`getSnapshot/getTimeline`、`getPauseState/getAudioState/getPlatformInfo` 等）；URL 参数 `?seed=<uint>` 可固定随机时间线。

## 目录结构

```text
projects/pink/
├── package.json / tsconfig.json / settings/cocos.config.json
├── build-templates/web-mobile/index.ejs   # 英文标题/meta/favicon 页面模板
├── assets/
│   ├── scenes/main.scene                  # Canvas + UI Camera + GameRoot 组件
│   └── scripts/
│       ├── GameRoot.ts                    # 状态机、输入、偏好/最佳记录、调试钩子
│       ├── config.ts                      # 节奏/数值配置（与 projects/game 一致）
│       ├── game/                          # 纯逻辑：引擎/剑斗/时间线/难度时长/最佳记录
│       ├── render/                        # Cocos 3D 场景、角色、特效、相机与自定义几何
│       │   └── blenderModel.ts            # Blender 导出 glb 的实例化、材质替换与 rig 节点绑定
│       ├── ui/                            # 原生 Cocos UI（菜单/HUD/暂停/结算/飘字）+ 图标
│       ├── audio/sfx.ts                   # WebAudio 合成音效与哥特 BGM
│       └── platform/i18n.ts               # 英文单语词典（由 locales/en.json 生成）
├── assets/resources/models/               # 角色模型（Tripo player_tripo.glb / enemy_tripo.glb）
├── blender/                               # Blender 程序化建模脚本（enemy）与 Tripo 流水线（tripo/）
├── scripts/{build.mjs,serve.mjs,cocos-cli.cjs}
└── tests/
    ├── run-logic.mjs / vitest-shim.cjs    # 纯逻辑测试运行器（123 项）
    ├── logic/*.test.ts                    # 从 projects/game 复制的规则测试（路径已适配）
    └── browser-smoke.mjs                  # 真实构建产物浏览器冒烟（30 项）
```

## 角色模型

- **刀盾狗（玩家）**：`assets/resources/models/player_tripo.glb`，由 Tripo 图生 3D（multiview H3.1 + Retopology v4.0 20k 三角面）生成，Blender 后处理为 24,851 三角面 / 1.17 MB（1024 BaseColor、1024 Normal、512 ORM JPEG）。`render/tripoPlayer.ts` 将 glTF 材质替换为使用同一 baseColor 贴图的 `builtin-unlit`，并驱动整体姿态动画（待机/举盾/刺击/剑斗化解/受击/胜利）。流水线与重生成见 [blender/tripo/README.md](blender/tripo/README.md)。
- **吸血鬼（敌人）**：`assets/resources/models/enemy.glb`，由 `blender/build_models.py` 在 Blender 5.3 后台模式程序化建模并导出；节点层级与名字对应 `render/enemy.ts` 的姿态 rig，`render/blenderModel.ts` 运行时实例化并替换为 `builtin-unlit` 顶点色材质。
- `GameRoot.onLoad` 会先预加载两个角色 prefab（`resources.load`）再启动渲染；模型加载或绑定失败时自动回退到原有程序化 primitive 模型。
- 旧程序化 Blender 版本（`player_legacy.glb` / `enemy_legacy.glb`）仅作历史参考：`/Applications/Blender.app/Contents/MacOS/Blender --background --python blender/build_models.py -- enemy`；当前线上资源以 Tripo 流水线为准。

## 与原 `projects/game` 的对应

- 直接复用：`src/config.ts` → `assets/scripts/config.ts`；`src/game/{types,rng,difficulty,best,timeline,engine,swordplay}.ts` 原样拷贝；`src/audio/sfx.ts` 原样拷贝（web-mobile 下 WebAudio 可用）；`src/render/{easing,layout,palette,swordHitReact}.ts` 原样拷贝。
- Cocos 重写：
  - `src/render/*`（Three.js）→ `assets/scripts/render/*`：`builtin-unlit` + 顶点色烘焙平面明暗（`render/shading.ts`，低多边形折纸质感）+ 自定义挤出的鸢形盾、八角星徽、叶形短刀、旋转体狗耳、曲面披风、四边形高领与扇形分块顶点色祭坛地面；相机、镜头震动/顿帧、特效调度与事件 → 特效逻辑按原版移植。
  - `src/main.ts` + `src/style.css` + `index.html`（DOM UI）→ `assets/scripts/ui/*` 原生 Cocos UI（Label + Graphics）：菜单、三模式/四难度/四档时长或血量、HUD（经典/狂暴与剑斗）、底部双键、倒计时、飘字、暂停、结算、屏幕闪光/受击红屏。
  - 平台适配：仅保留 Web 本地存档与页面失焦/隐藏自动暂停；不接入 YouTube / Facebook / Poki / CrazyGames / Y8 / GameMonetize / GameDistribution / TapTap 平台 SDK 与广告（web-mobile 目标）。

## 已知限制与后续

- 当前仅交付 `web-mobile`；其他 Cocos 平台（小游戏 / 原生）未验证。
- 渲染使用 `builtin-unlit`：玩家与吸血鬼 BOSS 均为 Tripo 贴图模型（仅使用 baseColor，未启用 Normal/ORM 的 PBR 光照），整体动作为程序化整体姿态而非分件骨骼；未实现实时动态灯光/阴影与 PBR 反射，后续可继续升级。
- 未接入各 Web 门户的广告 / 生命周期 SDK，因此没有失败复活与平台生命周期回调。
- UI 为按设计稿（竖屏 390×844 / 横屏 844×390）等比缩放的自适应布局，不逐像素复刻原 CSS 细节。
- 音频依赖浏览器 WebAudio；`web-mobile` 以外的原生 / 小游戏平台需要改用离线音频资源方案。
