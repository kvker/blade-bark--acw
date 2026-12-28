# Tripo 刀盾狗模型流水线

当前游戏内玩家模型 `assets/resources/models/player_tripo.glb` 来自 Tripo（CN 站 `openapi.tripo3d.com/v3`）图生 3D，再经 Tripo Retopology 与 Blender 后处理得到。

## 输入与产物

- 参考图：`refs/dog_front_tile.png` / `dog_side_tile.png` / `dog_back_tile.png`（来自 `artifacts/20261228__pink-tripo-models/raw/refs/dog_design.png` 三视图裁切，512×512）。
- 生成任务（multiview-to-model，H3.1 `v3.1-20260211`，PBR，texture_quality=detailed）：
  - task_id：`b3308f62-c930-43e6-a9a1-efd3a58c66b2`
  - 结果：原始高模 GLB ≈ 57.8 MB（1,496,434 三角面，4096 贴图），耗时 40 credits
- 重拓扑任务（`/mesh/decimate`，v4.0，20,000 三角面，`smart_uv=true`, `bake=true`）：
  - task_id：`bd73faef-c4e3-4d79-9273-cd65f7c73b7b`
  - 结果：24,851 三角面 / 15,217 顶点，4096 BaseColor/Normal + 2048 ORM，GLB ≈ 6.5 MB，耗时 35 credits
- Blender 后处理：`process_player.py`
  - 朝向：模型正面由 +X 转到 +Z，并镜像 X（使背面视角下短刀在屏幕左、盾在屏幕右，与 STRIKE / BLOCK 按钮一致）；
  - 缩放 1.45×、底部对齐 y=0、X/Z 居中；
  - 贴图压缩：BaseColor 4096→1024 JPEG、Normal 4096→1024 JPEG、ORM 2048→512 JPEG；
  - 导出中间产物（未绑定，≈ 1.17 MB，24,851 三角面，带 3 张内嵌 JPEG）；再经 `rig_models.py player` 绑定骨骼，最终 `assets/resources/models/player_tripo.glb` ≈ 1.47 MB。

## 重新生成

需要 Tripo Key 已配置在 `my-ai-config/aksk/tripo.jsonc`（`TRIPO_DOMAIN=com`）。

```bash
cd projects/pink
# 1) 生成/重拓扑阶段（图片、multiview、decimate）见命令与 task_id；下载 retopo GLB 后：
/Applications/Blender.app/Contents/MacOS/Blender --background --python blender/tripo/process_player.py -- \
  /tmp/pink-tripo/out/dog-retopo/model_url.glb /tmp/pink-tripo/rebuild/player_unrig.glb
/Applications/Blender.app/Contents/MacOS/Blender --background --python blender/tripo/rig_models.py -- \
  player /tmp/pink-tripo/rebuild/player_unrig.glb assets/resources/models/player_tripo.glb
node scripts/build.mjs
```

（旧的 `trip_api.py multiview` 生成步骤保留：`python3 blender/tripo/tripo_api.py multiview refs/dog_front_tile.png refs/dog_side_tile.png refs/dog_back_tile.png /tmp/pink-tripo/out/dog-multiview`。）

## 蒙皮骨骼与面部校色（rig_models.py / grade_enemy_texture.py）

Tripo 导出的是单一整体网格，没有可独立摆动的四肢/武器骨骼。`rig_models.py` 在 Blender 里按连通分量 / 空间权重给网格加上轻量骨架并导出带蒙皮的 GLB；`assets/scripts/render/tripoModel.ts` 会在运行时关闭 `SkeletalAnimation.useBakedAnimation`（否则 Cocos 会烘焙动画而忽略关节节点的实时旋转），并按名字找回骨骼节点，用代码按状态机驱动骨骼欧拉角：

| 模型 | 骨骼节点名 | 绑定依据 |
| --- | --- | --- |
| 玩家刀盾狗 | `body`（根）、`head`、`armDagger`、`armShield` | 以身体中线为轴，按 X 方向平滑权重分离左右臂（`smoothstep`），顶部小范围分给 `head` |
| 吸血鬼 BOSS | `body`（根）、`head`、`armR`（持剑臂）、`armL`（爪臂）、`cape` | 按连通组件：头/发/獠牙（限制在躯干中线附近 `|cx|<0.25`，避免把长剑误分给头）、持剑臂与武器、左爪臂、披风、其余躯干 |

- 所有骨骼统一为竖直 +Y、roll=0 的节点，在 Cocos 中局部轴与角色坐标同向：X 轴前后俯仰、Y 轴左右扭转、Z 轴左右摆动；具体符号组合由 `tripoPlayer.ts` / `tripoEnemy.ts` 按动作调校（`Quat.fromEuler` 顺序下，X 先旋转、Z 后旋转）。
- 玩家的 `ShieldMarker` / `DaggerMarker` 运行时挂到 `armShield` / `armDagger` 骨骼（带 0.82 缩放补偿），盾/刀光晕与盾牌打击点跟随动作；BOSS 的 `BladeTip`（蓄力光球与火星位置）挂到 `armR`（局部偏移 `(-0.46, 0.729, 0.596)`）。
- BOSS 面部清晰度：Tripo BaseColor 贴图脸部与披风都偏暗，`grade_enemy_texture.py` 对 GLB 内嵌的 BaseColor JPEG 做整体 gamma 0.84 / 饱和度 1.10，并对脸部 UV 区域（1024 贴图中 `x 238..470, y 18..226`）额外 gamma 0.72 + 饱和 1.22（高斯羽化蒙版）；运行时再对敌方材质设置 `colorScale [2.7, 2.55, 2.45]`，并把模型整体放大 1.12×（`TripoEnemyView`）。命令参数为 `<src.glb> <dst.glb> [gamma] [saturation] [face|no]`（默认 `gamma=0.84 sat=1.10 face`）。
- 已知限制：权重来自程序化规则，弯折大角度时关节处会拉伸；没有 IK、没有手工动画 clip，所有动作是代码驱动的程序化姿态。后续若要更精细的骨骼/动画，可在 Blender 手动绑定或换用带骨架生成的 Tripo 流程。

## 运行时接入

- `assets/scripts/render/tripoModel.ts`：`prepareTripoModel(root, opts)` 统一 layer、关闭 `SkeletalAnimation` 的 baked 模式、将 glTF 的 `builtin-standard` 材质换成使用同一张 baseColor 贴图的 `builtin-unlit`（`USE_TEXTURE`，支持 `colorScale` 提亮），并返回 `TripoBones`（按名字收集骨骼节点）。
- `assets/scripts/render/tripoPlayer.ts`：`TripoPlayerView` 实例化 `player_tripo` prefab，用 `body / head / armDagger / armShield` 骨骼驱动：待机呼吸、举盾护身、回臂蓄力后斜刺（经典抢攻）、剑斗化解（向上/左上/右上短刀迎击、盾格挡）、盾击/连斩、受击后仰、胜利举刀盾；根节点仍负责位移/前冲/倒地，保留盾/刀光晕。
- `assets/scripts/render/GameRenderer.ts`：`models.player` 存在时优先使用 `TripoPlayerView`，加载/初始化失败回退到原程序化 `PlayerView`。
- `assets/scripts/GameRoot.ts`：预加载 `models/player_tripo/player_tripo` 与 `models/enemy_tripo/enemy_tripo`。

## 吸血鬼 BOSS 模型（当前 enemy_tripo.glb）

- 概念图：Tripo `text-to-image`（seedream_v5, 2K）生成两版，采用无底座版（`refs/vampire_concept.jpg`，第一版带底座留档于 artifact）；共 10 credits。
- 多视图：Tripo `image-to-multiview`（task `507f9661-87d1-4dce-9f50-c510847f115b`，10 credits）→ 4 视图（`refs/{front,left,back,right}_view.jpg`）。
- 3D 生成：`multiview-to-model`（H3.1 `v3.1-20260211`，PBR detailed，task `4d3ec402-ed81-4d6a-a4d5-f0f15b17135b`，40 credits）→ 原始 GLB ≈ 54 MB。
- 重拓扑：`/mesh/decimate`（v4.0，20,000 三角面，smart_uv，bake，task `76cad79b-6856-462a-8534-f5a876ecc3ed`，35 credits）→ 24,425 三角面 / 15,055 顶点 / 5.8 MB。
- Blender 后处理：`process_enemy.py`（旋转正面 +X→+Z、不镜像、缩放 1.9×、底部对齐 y=0、X/Z 居中；BaseColor/Normal 1024 + ORM 512 JPEG）→ 中间未绑定 GLB（≈ 1.12 MB）。
- 贴图校色：`grade_enemy_texture.py`（整体 gamma 0.84 / 饱和 1.10 + 脸部区域额外提亮 gamma 0.72 / 饱和 1.22）→ ≈ 1.17 MB。
- 蒙皮绑定：`rig_models.py enemy`（body / head / armR / armL / cape；剑与右臂都绑定到 armR）→ 最终 `assets/resources/models/enemy_tripo.glb`（≈ 1.47 MB）。
- 运行时：`assets/scripts/render/tripoModel.ts` 共用 unlit 贴图材质转换与骨骼查找，并在材质初始化时设置 `rasterizerState.cullMode = gfx.CullMode.NONE`（双面渲染；Tripo 原始材质为 doubleSided，若按默认背面剔除会导致 BOSS 面部/口腔三角面缺失、透出披风与内衬）；`assets/scripts/render/tripoEnemy.ts` 的 `TripoEnemyView` 用骨骼 + 根节点驱动六种招式（举剑蓄力、劈斩、横斩、突刺、盾招对应弧线）、格挡回弹、受击后仰、硬直垂剑、狂笑与击败消散，保留挂在 `armR` 上的剑尖标记与蓄力光球；其中突刺起手为腰侧水平持剑、剑尖指向前方玩家（不再举剑过头），出招时靠 `armR` 沿本地 +Z 前移与身体突进把剑“戳”出；模型 1.12× 放大 + `colorScale [2.7,2.55,2.45]` 提亮；`GameRenderer` 优先 Tripo 敌方视图，失败回退程序化 `EnemyView`。
- 重生成：

```bash
# 1) text-to-image / image-to-multiview 见 artifact 任务记录（或重新生成候选图）
# 2) 下载 retopo GLB 后：
/Applications/Blender.app/Contents/MacOS/Blender --background --python blender/tripo/process_enemy.py -- \
  /tmp/pink-tripo/vampire/retopo/model_url.glb /tmp/pink-tripo/rebuild/enemy_unrig.glb
python3 blender/tripo/grade_enemy_texture.py /tmp/pink-tripo/rebuild/enemy_unrig.glb /tmp/pink-tripo/rebuild/enemy_graded.glb 0.84 1.10 face
/Applications/Blender.app/Contents/MacOS/Blender --background --python blender/tripo/rig_models.py -- \
  enemy /tmp/pink-tripo/rebuild/enemy_graded.glb assets/resources/models/enemy_tripo.glb
node scripts/build.mjs
```

本次 BOSS 累计消耗 95 credits（10 concept + 10 multiview 图像 + 40 3D + 35 retopo），刀盾狗 75 credits，合计 170 credits。
