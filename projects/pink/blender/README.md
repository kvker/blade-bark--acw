# Blender 角色建模脚本

用本机 Blender 5.3（`/Applications/Blender.app`）在后台模式程序化建模《刀盾狗 · 暗夜拼刀》的两个 3D 角色，导出 glTF `.glb` 到 `projects/pink/assets/resources/models/`。

## 当前状态

- **刀盾狗（玩家）**：已改为 Tripo AI 图生 3D 模型 `assets/resources/models/player_tripo.glb`，流水线见 [tripo/README.md](tripo/README.md)（含 `rig_models.py` 蒙皮骨骼与 `tripoPlayer.ts` 程序化骨骼动画）。`build_models.py` 中保留的 dog 版本仅作历史参考，输出为 `player_legacy.glb`。
- **吸血鬼（敌人）**：已改为 Tripo AI 图生 3D 模型 `assets/resources/models/enemy_tripo.glb`，流水线见 [tripo/README.md](tripo/README.md)（含面部贴图校色、`rig_models.py` 蒙皮骨骼与 `tripoEnemy.ts` 程序化骨骼动画）。`build_models.py` 中保留的吸血鬼版本仅作历史参考，输出为 `enemy_legacy.glb`。
- 本目录的 `build_models.py` 及下文“节点契约 / 材质 / 顶点色”描述对应旧程序化参考模型；当前线上 Tripo 模型的材质、骨骼契约见 [tripo/README.md](tripo/README.md)。

## 重新生成（旧版参考模型）

```bash
cd projects/pink
/Applications/Blender.app/Contents/MacOS/Blender --background --python blender/build_models.py -- enemy
node scripts/build.mjs
```

- 省略参数默认生成 `enemy_legacy.glb`；`-- dog` 可生成旧的程序化狗参考版 `player_legacy.glb`。
- 脚本会同时输出预览图到 `blender/preview/`（已在 `.gitignore` 忽略）。
- 重新生成后必须重新执行 `node scripts/build.mjs` 让 Cocos 重新导入 `.glb`（生成 `assets/resources/models/*.meta`）。

## 设计约定

- **坐标**：脚本中统一写 Cocos 本地坐标（+X 右、+Y 上、+Z 前），导出时转成 Blender / glTF 的 Y-up。狗面向本地 +Z（外层节点旋转 180°，游戏镜头看到背影）；吸血鬼面向本地 +Z（正对镜头）。
- **节点契约**：`.glb` 内的空节点层级与 `assets/scripts/render/player.ts` / `enemy.ts` 的程序化 rig 节点名完全一致；运行时 `render/blenderModel.ts` 按名字找回节点，直接把 Blender 模型节点当作姿态 rig，`player.ts` / `enemy.ts` 原有的姿态动画代码不变。
  - 狗：`Rig → Hip → { LegL, LegR, Body → { Head → { EarL, EarR }, Tail → TailMid, ShoulderShield → ForearmShield → Shield, ShoulderBlade → ForearmBlade → WristBlade } }`
  - 吸血鬼：`Rig → { LegL, LegR, Body → { Head, Collar, Cape, ShoulderR → ForearmR → WristR → BladeTip, ShoulderL → ForearmL → HandL } }`
- **材质**：Blender 材质名直接使用 `render/palette.ts` 的键（如 `fur`、`shieldFace`、`vampireLining`）；额外两个颜色 `black` / `dogTongue` 记在 `render/blenderModel.ts`。运行时统一替换为 `builtin-unlit`（`USE_VERTEX_COLOR`），不依赖 PBR 光照。
- **顶点色**：脚本按 `render/shading.ts` 相同的三向光公式，对每个面在 Cocos 局部坐标下烘焙 grayscale 明暗写入 `COLOR_0`；Cocos 里由 `mainColor`（色板色）× 顶点明暗呈现折纸低多边形质感。
- **减面 / 合并**：同一 rig 节点下同一材质的网格合并成一个对象（`m_<rig>_<material>`），降低运行时 mesh 节点数量与 draw call。
- **动态节点**：接地阴影、盾/刀光晕、蓄力光球仍由 `player.ts` / `enemy.ts` 在运行时挂到对应 rig 节点下，不烘焙进 `.glb`。
- **回退**：`blenderModel.ts` 实例化或绑定时出错、或 `resources.load` 失败，会 `console.warn` 并回退到原有程序化 primitive 模型，不影响玩法与测试。
