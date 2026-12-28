# 执行规格

1. 概念图：Tripo `POST /v3/generation/text-to-image`（seedream_v5 / 2K）生成吸血鬼 BOSS 正面全身概念图；必要时多候选并选优。
2. 3D：概念图 → `image-to-model` 或 `image-to-multiview` + `multiview-to-model`（H3.1 + PBR）→ `POST /v3/mesh/decimate`（v4.0, ~20k 三角面, smart_uv, bake）。
3. Blender：导入/变换朝向/缩放/贴图压缩，导出 `enemy_tripo.glb`；Blender 脚本保留。
4. 运行时：新增 `TripoEnemyView`（整体姿态/攻击前摇与受击/消散动画，保持 `getBladeTip` 等接口与特效），GameRoot 预加载 `enemy_tripo`，GameRenderer 优先使用，失败回退旧 `EnemyView`。
5. 验证：构建、逻辑测试、浏览器冒烟与多视口截图。
