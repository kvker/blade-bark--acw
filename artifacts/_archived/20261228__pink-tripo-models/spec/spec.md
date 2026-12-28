# 执行规格

1. 凭据：`my-ai-config/aksk/tripo.jsonc`，`TRIPO_DOMAIN=com`；脚本 `projects/pink/blender/tripo/tripo_api.py` 读取该配置。
2. 参考图：从用户设计图裁切 front/side/back 并填充 512×512 干净底色（`blender/tripo/refs/`）。
3. 生成：`POST /v3/generation/multiview-to-model`（H3.1, PBR, detailed, 40 credits）→ `POST /v3/mesh/decimate`（v4.0, face_limit=20000, smart_uv=true, bake=true, 35 credits）。
4. Blender 后处理：`blender/tripo/process_player.py` 旋转朝向（+X→+Z）、镜像 X（使背面视角下短刀在屏幕左/盾在屏幕右）、缩放 1.45×、底部对齐 y=0、居中、贴图压缩至 BaseColor 1024 / Normal 1024 / ORM 512 JPEG，导出 `assets/resources/models/player_tripo.glb`。
5. 运行时：`TripoPlayerView` 实例化 prefab，取 glTF `mainTexture` 贴图重建 `builtin-unlit` + `USE_TEXTURE` 材质，模型缩放 0.82、整体程序化动画驱动角色，盾/刀标记点提供特效定位；`GameRenderer` 优先使用 Tripo 视图，失败回退 `PlayerView`；`GameRoot` 预加载 `models/player_tripo/player_tripo` 与 `models/enemy/enemy`。
6. 验证：`node scripts/build.mjs`、`node tests/run-logic.mjs`、`node tests/browser-smoke.mjs --out ...` 与额外多视口/动作截图。
