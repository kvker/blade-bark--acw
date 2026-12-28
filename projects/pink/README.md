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
│       │   ├── blenderModel.ts            # Blender 导出 glb 的实例化、材质替换与 rig 节点绑定
│       │   └── batMesh.ts                 # BOSS 击败消散的蝙蝠剪影网格（多边形三角化）
│       ├── ui/                            # Cocos UI（UiLayer 原生绘制 + theme 图片皮肤 + 图标/字体）
│       ├── audio/sfx.ts                   # WebAudio 合成音效与环境氛围声（不再合成 BGM）
│       └── platform/i18n.ts               # 英文单语词典（由 locales/en.json 生成）
├── assets/resources/models/               # 角色模型（Tripo player_tripo.glb / enemy_tripo.glb）
├── assets/resources/audio/                # 失败人声 defeat_my_shield.mp3（用户提供 我的刀盾.mp3）与循环 BGM bgm_bibilabu.mp3（用户提供压缩版 我的刀盾-比比拉布_converted.mp3）
├── assets/resources/ui/                   # UI 主题素材：art/*.png（Ashen Relic / Nocturne / Bevelwick）与 fonts/Gotfridus.ttf
├── licenses/                              # 第三方 UI/字体素材许可全文与来源说明
├── blender/                               # Blender 程序化建模脚本（enemy）与 Tripo 流水线（tripo/）
├── scripts/{build.mjs,serve.mjs,cocos-cli.cjs}
└── tests/
    ├── run-logic.mjs / vitest-shim.cjs    # 纯逻辑测试运行器（123 项）
    ├── logic/*.test.ts                    # 从 projects/game 复制的规则测试（路径已适配）
    └── browser-smoke.mjs                  # 真实构建产物浏览器冒烟（30 项）
```

## 角色模型

- **刀盾狗（玩家）**：`assets/resources/models/player_tripo.glb`，由 Tripo 图生 3D（multiview H3.1 + Retopology v4.0 20k 三角面）生成，Blender 后处理并经 `rig_models.py` 绑定 4 根蒙皮骨骼（24,851 三角面 / 1.47 MB，含 1024 BaseColor、1024 Normal、512 ORM JPEG）。`render/tripoPlayer.ts` 关闭预烘焙动画、将 glTF 材质替换为 baseColor `builtin-unlit` 贴图材质，并驱动骨骼动画（举盾护身、回臂蓄力后斜刺、剑斗化解/盾击/连斩、受击、胜利举刀盾），武器标记点挂到对应手臂骨骼跟随动作。流水线与重生成见 [blender/tripo/README.md](blender/tripo/README.md)。
- **吸血鬼 BOSS（敌人）**：`assets/resources/models/enemy_tripo.glb`，由 Tripo 生成（文生概念图 → 4 视图 → multiview-to-model H3.1 → Retopology v4.0 20k），Blender 后处理 + `grade_enemy_texture.py` 面部/整体贴图校色 + `rig_models.py` 绑定 5 根蒙皮骨骼（24,425 三角面 / 1.47 MB）。`render/tripoEnemy.ts` 的 `TripoEnemyView` 以蒙皮骨骼驱动六种招式（举剑蓄力、斜劈/横斩、腰侧水平持剑后向前“戳”出的突刺、剑身与披风随动）、格挡回弹、受击后仰、硬直垂剑、狂笑与击败消散；运行时整体放大 1.12× 并用 `colorScale` 提亮，保证面部红眼/獠牙清晰；胜利时 BOSS 消散会触发 `Effects.spawnBats` 生成 18 只 `batMesh.ts` 蝙蝠剪影（双耳 + 锯齿双翼、随机深浅紫色、上下扇翅并向上散开，替代旧版球体粒子），`spawnVanishBurst` 的球体烟雾收小收淡以免盖过蝙蝠；`GameRenderer` 优先使用 Tripo 敌方视图，失败回退程序化 `EnemyView`。`prepareTripoModel` 在初始化 `builtin-unlit` 材质时设置 `cullMode = NONE`（双面渲染，对应 Tripo 原始材质的 `doubleSided`），避免面部/口腔薄片被背面剔除后露出脑后披风与内衬。
- `GameRoot.onLoad` 会先预加载两个角色 prefab（`resources.load`）、UI 主题素材、失败人声 `audio/defeat_my_shield` 与循环背景音乐 `audio/bgm_bibilabu` 再启动渲染；模型加载或绑定失败时自动回退到原有程序化 primitive 模型，音频加载失败时仅降级对应声音（不阻塞启动）。
- 旧程序化 Blender 版本（`player_legacy.glb` / `enemy_legacy.glb`）仅作历史参考：`/Applications/Blender.app/Contents/MacOS/Blender --background --python blender/build_models.py -- enemy`；当前线上资源以 Tripo 流水线（`blender/tripo/`）为准。


## UI 主题（itch.io 免费素材）

- **素材来源**：Ashen Relic（主面板、按钮、HUD 血条/宝珠、图标、圆形动作按钮）、Nocturne（统计/规则内嵌框、次要按钮、计时条）、Bevelwick Lite（规则小卡片）、Gotfridus 字体（OFL，标题/按钮/数字/倒计时/Callout）。许可全文、作者与使用范围见 [licenses/README.md](licenses/README.md)。
- **资源**：`assets/resources/ui/art/` 仅保留实际使用的 24 个 PNG；`assets/resources/ui/fonts/Gotfridus.ttf`。`ui_pad_strike.png` / `ui_pad_block.png` 是由 Ashen Relic 的 `action_button_blank` 与对应图标合成的衍生图。
- **加载与渲染**：`assets/scripts/ui/theme.ts` 在 `GameRoot.onLoad` 中与角色模型并行预加载全部图片与字体（失败自动回退原有 `Graphics` 基础样式，不阻塞启动）；`makeSkinSprite` 负责 9-slice（`Sprite.Type.SLICED`）、横向填充进度条（`Sprite.Type.FILLED`）和层级（默认插入父节点最底层，文字/图标保持在上层）。字体在 `widgets.createLabel` 中按 `fontFamily: 'Gotfridus'` 启用。
- **布局**：保留原有设计坐标与命中区（竖屏 390×844 / 横屏 844×390），只替换视觉皮肤；菜单规则卡（高 74 / 横屏 42）与选项按钮（高 44 / 横屏 32）上下保留约 8px 视觉间距；各按钮/提示牌按内框金边收缩文字可占宽度并依赖 Cocos Label 的 SHRINK 兜底不同设备字体度量，避免 NORMAL / SWORDPLAY / 规则条等文字左右溢出；规则条改用 Nocturne `panel_inset` 居中显示长句；较长的规则说明在竖屏有独立深色底板、HUD 提示带描边，避免溢出或压在 3D 场景上看不清。
- **全屏蒙版**：`UiLayer.coverW()/coverH()` 计算可见视口相对设计区的真实覆盖尺寸，菜单/暂停/结算的深色蒙版、加载背景以及闪光/受击红屏都按覆盖尺寸绘制；屏幕宽高比与设计稿（390×844 / 844×390）不同时（平板、桌面窗口或超宽屏）左右/上下也全屏覆盖，不再露出未压暗的 3D 场景边条。
- **结算揭示与倒计时**：`GameRoot.updateUi` 的结算延时使用 `uiDt`（按真实帧间隔，上限 0.25s），低帧率设备上结果卡不会明显拖慢；结算统计框内数值+标签组与经典 HUD 顶部计时牌数字/单位均在各自背景块内水平/垂直居中；结算出现时清空场上飘字。`TripoPlayerView` / `PlayerView` 受击倒地动画在失败结算期间把 `hitTimer` 锁在倒地完成值（`KNOCKDOWN_HIT_TIMER`），刀盾狗保持打翻姿态直到 PLAY AGAIN / 重新开局，不再随结算面板出现而复位站立。顶部计时牌考虑 `ar_name_plate` 纹理上下约 15% 的透明留白，9-slice 节点加高至竖屏 60 / 横屏 52，Gotfridus 数字缩小至 24 / 18 并上移 1px，进度条独立置于可见牌面下方，数字上下均留出清晰边距、不贴金边。
- **音频**：失败瞬间（`defeat` 事件 +0.14s）同时播放 `Sfx.defeat()` 程序化失败音效与 `AudioClip`/`AudioSource` 播放的 `assets/resources/audio/defeat_my_shield.mp3`（已替换为用户提供的 `~/Documents/开发/我的刀盾.mp3`，约 1.02s，音量 0.7，与约 1.08s 后的结算揭示自然衔接）。`Sfx.defeat()` 在原有下行旋律上提高增益并加入高八度泛音与丧钟，避免低频在小扬声器下被淹没；剑斗失败同一帧只播放一次受击音（先前 sword_damage 与 player_hit 会重复触发）。
- **循环背景音乐**：`assets/resources/audio/bgm_bibilabu.mp3`（用户提供的压缩版 `~/Downloads/我的刀盾-比比拉布_converted.mp3`，284KB / 8kHz mono / 16kbps / 2:25，替换原 3.3MB 44.1kHz 版本）由 `GameRoot` 的 `AudioSource` 以 `loop=true`、`volume=0.1` 循环播放；原 `Sfx` 程序化 BGM「血月守夜」已移除，`sfx.ts` 只保留 WebAudio 音效与环境风声/低音氛围，避免双 BGM 叠加。首次用户手势后开始；「MUSIC ON/OFF」开关（`daodun-dog.music`）控制 stop/play，游戏暂停时 pause、恢复后从暂停位置续播，结算期间继续播放。`getAudioState()` 额外返回 `musicEnabled/bgmLoaded/bgmLoop/bgmState/bgmTime/bgmDuration/bgmPaused/bgmEngaged/bgmVolume/defeatVoiceLoaded/defeatVoicePlays/defeatVoiceVolume`，`bars` 保留为 BGM 正在播放时的 1 以兼容既有冒烟断言。

## 与原 `projects/game` 的对应

- 直接复用：`src/config.ts` → `assets/scripts/config.ts`；`src/game/{types,rng,difficulty,best,timeline,engine,swordplay}.ts` 原样拷贝；`src/audio/sfx.ts` 原样拷贝（web-mobile 下 WebAudio 可用）；`src/render/{easing,layout,palette,swordHitReact}.ts` 原样拷贝。
- Cocos 重写：
  - `src/render/*`（Three.js）→ `assets/scripts/render/*`：`builtin-unlit` + 顶点色烘焙平面明暗（`render/shading.ts`，低多边形折纸质感）+ 自定义挤出的鸢形盾、八角星徽、叶形短刀、旋转体狗耳、曲面披风、四边形高领与扇形分块顶点色祭坛地面；相机、镜头震动/顿帧、特效调度与事件 → 特效逻辑按原版移植。
  - `src/main.ts` + `src/style.css` + `index.html`（DOM UI）→ `assets/scripts/ui/*` Cocos UI（Label + Graphics + `theme.ts` 图片皮肤）：菜单、三模式/四难度/四档时长或血量、HUD（经典/狂暴与剑斗）、底部双键、倒计时、飘字、暂停、结算、屏幕闪光/受击红屏。
  - 平台适配：仅保留 Web 本地存档与页面失焦/隐藏自动暂停；不接入 YouTube / Facebook / Poki / CrazyGames / Y8 / GameMonetize / GameDistribution / TapTap 平台 SDK 与广告（web-mobile 目标）。

## 已知限制与后续

- 当前仅交付 `web-mobile`；其他 Cocos 平台（小游戏 / 原生）未验证。
- 渲染使用 `builtin-unlit`：玩家与吸血鬼 BOSS 均为 Tripo 贴图模型（仅使用 baseColor，未启用 Normal/ORM 的 PBR 光照），已接入轻量蒙皮骨骼（每角色 4–5 根）并按状态机程序化驱动（不是美术手工 K 帧的完整动画，也没有骨骼动画 clip）；未实现实时动态灯光/阴影与 PBR 反射，后续可继续升级。
- 吸血鬼面部清晰度依赖 BaseColor 贴图校色（整体 gamma/饱和 + 面部区域额外提亮）与运行时 `colorScale` 提亮，模型本身仍是暗紫哥特基调；UI 已接入 Ashen Relic / Nocturne / Bevelwick / Gotfridus，itch.io 免费场景素材（Low Poly Graveyard Pack、Dracula's Castle Kit LITE 等）尚未接入游戏。
- 未接入各 Web 门户的广告 / 生命周期 SDK，因此没有失败复活与平台生命周期回调。
- UI 为按设计稿（竖屏 390×844 / 横屏 844×390）等比缩放的自适应布局，不逐像素复刻原 CSS 细节；图片皮肤使用 9-slice 适配不同宽高，命中区坐标保持不变。
- 常规音效与环境氛围声依赖浏览器 WebAudio 实时合成；循环 BGM 与失败人声走 Cocos `AudioClip`/`AudioSource`（资源包离线 mp3，压缩版 BGM 解码后约 4.6MB AudioBuffer 内存），`web-mobile` 以外的原生 / 小游戏平台需分别验证音频通道与资源加载。
