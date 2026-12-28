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
  - 导出最终产物：`assets/resources/models/player_tripo.glb`（≈ 1.17 MB，24,851 三角面，白模带 3 张内嵌 JPEG）。

## 重新生成

需要 Tripo Key 已配置在 `my-ai-config/aksk/tripo.jsonc`（`TRIPO_DOMAIN=com`）。

```bash
cd projects/pink
python3 blender/tripo/tripo_api.py multiview \
  blender/tripo/refs/dog_front_tile.png \
  blender/tripo/refs/dog_side_tile.png \
  blender/tripo/refs/dog_back_tile.png \
  /tmp/pink-tripo/out/dog-multiview

# 用上一步输出的 task_id 调 /mesh/decimate（v4.0, face_limit=20000, smart_uv, bake）
# 下载 retopo 结果后执行：
/Applications/Blender.app/Contents/MacOS/Blender --background --python blender/tripo/process_player.py -- \
  /tmp/pink-tripo/out/dog-retopo/model_url.glb \
  assets/resources/models/player_tripo.glb
node scripts/build.mjs
```

## 运行时接入

- `assets/scripts/render/tripoPlayer.ts`：`TripoPlayerView` 实例化 `player_tripo` prefab，将 glTF 的 `builtin-standard` 材质换成使用同一张 baseColor 贴图的 `builtin-unlit`（`USE_TEXTURE`），并负责整体程序化姿态动画（待机呼吸、举盾、刺击、剑斗化解/盾击/连斩、受击、胜利、落地光晕与盾/刀标记点）。
- `assets/scripts/render/GameRenderer.ts`：`models.player` 存在时优先使用 `TripoPlayerView`，加载/初始化失败回退到原程序化 `PlayerView`。
- `assets/scripts/GameRoot.ts`：预加载 `models/player_tripo/player_tripo` 与 `models/enemy/enemy`。
