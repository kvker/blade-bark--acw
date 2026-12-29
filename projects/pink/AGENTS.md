# projects/pink 工作单元说明

「刀盾狗 · 暗夜拼刀」的 Pink / Cocos Creator `4.0.0-beta.4` 移植工程（目标平台 `web-mobile`），与 `projects/game`（原 Vite + Three.js 基线，只读参考）功能对齐。

## 开始前先读

- `README.md`：构建、预览、逻辑测试、浏览器冒烟、目录结构与已知限制。
- `assets/scripts/GameRoot.ts`：状态机、输入、偏好/最佳记录与 `window.__daodun` 调试钩子。
- `assets/scripts/ui/UiLayer.ts`：设计坐标（竖屏 390×844 / 横屏 844×390）、原生 UI 绘制/命中与主题皮肤挂载。
- `assets/scripts/ui/theme.ts` 与 `licenses/README.md`：itch.io UI 主题素材（`assets/resources/ui/art`、`fonts/Gotfridus.ttf`）的预加载、`SpriteFrame` 9-slice/FILLED 渲染、回退逻辑与许可来源。
- `assets/scripts/render/GameRenderer.ts` / `player.ts` / `enemy.ts` / `effects.ts`：Cocos 3D 表现层。
- `assets/scripts/render/blenderModel.ts` 与 `blender/README.md`：Blender 导出 `.glb` 的加载、材质替换与 rig 名字契约（节点名必须与 `player.ts` / `enemy.ts` 一致）。
- `assets/scripts/render/tripoModel.ts` / `tripoPlayer.ts` / `tripoEnemy.ts` 与 `blender/tripo/README.md`：Tripo 图生 3D 玩家与吸血鬼 BOSS（`player_tripo.glb` / `enemy_tripo.glb`）的接入、unlit 贴图材质替换、蒙皮骨骼命名契约（`body/head/armDagger/armShield`、`body/head/armR/armL/cape`）与程序化骨骼动画；重新生成与绑定流水线见 Tripo 文档。

## 常用命令

```bash
node scripts/build.mjs            # Cocos CLI 构建 web-mobile -> build/web-mobile
node scripts/serve.mjs            # 本地静态服务 http://127.0.0.1:4173/
node tests/run-logic.mjs          # 123 项纯逻辑测试
node tests/browser-smoke.mjs --out <dir>  # 30 项浏览器冒烟 + 截图

# 重建 Blender 敌方模型（Blender 5.3 后台模式）
/Applications/Blender.app/Contents/MacOS/Blender --background --python blender/build_models.py -- enemy
```

## 约定

- `assets/scripts/game/` 与 `assets/scripts/config.ts`、`audio/sfx.ts` 来源 `projects/game`；改判定规则需同步 `tests/logic/*.test.ts` 并保持与 `projects/game` 一致。
- 失败人声 `assets/resources/audio/defeat_my_shield.mp3` 来自用户提供的 `~/Documents/开发/我的刀盾.mp3`，循环 BGM `assets/resources/audio/bgm_bibilabu.mp3` 来自用户提供的压缩版 `~/Downloads/我的刀盾-比比拉布_converted.mp3`（`projects/game` 无此文件，勿删）。`GameRoot` 预加载两者为 `AudioClip`：失败事件 +0.14s 与 `Sfx.defeat()` 叠加播放人声；BGM 通过 `AudioSource(loop=true)` 首次手势后循环播放，受 Music 开关与暂停控制。`audio/sfx.ts` 已移除原程序化 BGM，只保留 WebAudio 音效与环境氛围声。
- `assets/scripts/ui/UiLayer.ts` 的 `coverW()/coverH()` 用于全屏蒙版（菜单/暂停/结算/加载/闪光/受击）；新增全屏遮罩必须使用覆盖尺寸而不是仅 `designW×designH`，否则宽屏会露边。
- BOSS 胜利消散的蝙蝠来自 `assets/scripts/render/batMesh.ts` 的自定义剪影网格（`Effects.spawnBats`）；不要改回球体粒子。
- 新建 Cocos 脚本/目录会由构建生成 `.meta`，需随 Git 提交；`library/`、`temp/`、`build/`、`profiles/` 已忽略。
- 所有资源路径相对；不引入外部 CDN 或 npm 运行依赖（测试复用本机 Cocos 引擎 TypeScript 与同级 `playwright-core`）。
- OpenPaaS / SUD sp 运行时里 `window`/`document` 存在但**没有 `URLSearchParams`**，`cc.sys.isBrowser` 为 false：`assets/scripts` 里不要引用 `URLSearchParams`（`tests/run-logic.mjs` 有静态检查），网页专属 DOM 逻辑一律经 `assets/scripts/platform/env.ts` 的 `isWebDomEnv()` 判定（sp 下整段跳过），URL query 用 `parseQueryUint()`；`localStorage` / `AudioSource` 调用要带存在性判定或 try/catch，失败只降级不阻塞启动。
- 构建必须通过 `scripts/build.mjs`（使用 PinK 内置 Electron Node，避免系统 Node 与 Cocos CLI 原生模块 ABI 不匹配）。
- 角色模型是 `assets/resources/models/*.glb`，两者都来自 Tripo 流水线 `blender/tripo/`（`process_* → [grade_enemy_texture] → rig_models → build`）；改模型后必须重新 build 让 `*.glb.meta` 更新并提交。`blender/preview/` 是忽略的预览输出。
- 界面英文单语、移动端优先；不在玩家可见界面展示键盘说明。
