# 执行规格

1. Blender 模型：
   - `blender/build_models.py` 以 Cocos 本地坐标建模（+X 右、+Y 上、+Z 前），经 `C` 矩阵转换到 Blender Z-up / glTF Y-up。
   - 狗 rig：`Rig → Hip → { LegL, LegR, Body → { Head → { EarL, EarR }, Tail → TailMid, ShoulderShield → ForearmShield → Shield, ShoulderBlade → ForearmBlade → WristBlade } }`。
   - 吸血鬼 rig：`Rig → { LegL, LegR, Body → { Head, Collar, Cape, ShoulderR → ForearmR → WristR → BladeTip, ShoulderL → ForearmL → HandL } }`。
   - 细节：尖立耳/内耳、脚趾与爪、多层背毛、尾巴、金属盾牌（曲面、金边、八角星徽、圆钉、背带）、叶形短刀；吸血鬼燕尾服/马甲/领结/宝石胸针、尖耳尖牙红眼、后梳黑发、立体高领与双层披风、弯刃长剑、尖爪。
   - 顶点色：按 `KEY/FILL/RIM` 三向光公式对每个面在 Cocos 局部坐标烘焙 grayscale shade 到 `COLOR_0`；材质名使用 `palette.ts` 键 + `black` / `dogTongue`。
   - 合并：按 `(rig 节点, 材质)` 合并网格，减少节点与 draw call。
2. 运行时：
   - `GameRoot.onLoad` 用 `resources.load(['models/player/player', 'models/enemy/enemy'], Prefab, cb)` 预加载，再调用 `boot(scene, uiCamera, models)`；`ready` 标志位阻止异步完成前进入 `update` / `refreshViewport`。
   - `blenderModel.ts` 遍历 prefab 节点，统一 layer 为 `DEFAULT`，按材质名映射色板并 `setSharedMaterial(getUnlitMaterial(hex, { vcolor: true }), i)`；`requireNode` 校验必需 rig 节点。
   - `PlayerView` / `EnemyView` 绑定 prefab 节点作为 rig，设置与旧版一致的初始位置/缩放；动态阴影/光晕/蓄力球仍在运行时创建并挂到对应节点；失败时回退 `buildProcedural()`。
3. 验证：
   - `node scripts/build.mjs`
   - `node tests/run-logic.mjs`
   - `node tests/browser-smoke.mjs --out <artifact>/execution/screenshots`
   - 额外截图脚本核对竖屏经典、盾挡、横屏剑斗 thrust/chop 提示、菜单三视口。
