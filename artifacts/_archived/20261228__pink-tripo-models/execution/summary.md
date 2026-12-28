# 执行摘要

完成时间：2026-12-28

## 实际产出

- 玩家刀盾狗模型替换为 Tripo AI 图生 3D 成果：
  - 用户设计图裁剪出 front / side / back 三视图（`raw/refs/dog_*_tile.png`，512×512）。
  - Tripo `multiview-to-model`（H3.1 `v3.1-20260211`，PBR，detailed）生成高模：task `b3308f62-c930-43e6-a9a1-efd3a58c66b2`，40 credits，原始 GLB 57.8 MB / 1,496,434 三角面。
  - Tripo Retopology v4.0（`/mesh/decimate`，face_limit=20000，smart_uv=true，bake=true）：task `bd73faef-c4e3-4d79-9273-cd65f7c73b7b`，35 credits，输出 24,851 三角面 / 15,217 顶点，GLB 6.5 MB。
  - Blender 后处理（`projects/pink/blender/tripo/process_player.py`）：朝向 +X→+Z、镜像 X（背面视角短刀在屏幕左 / 盾在屏幕右，匹配 STRIKE / BLOCK）、缩放 1.45×、底部 y=0、居中；贴图压缩为 BaseColor 1024 / Normal 1024 / ORM 512 JPEG；输出 `projects/pink/assets/resources/models/player_tripo.glb`（1.17 MB）。
- 运行时接入：
  - `projects/pink/assets/scripts/render/tripoPlayer.ts`：新增 `TripoPlayerView`（实现 `PlayerViewLike`），实例化 `player_tripo` prefab，读取 glTF `mainTexture` 并重建 `builtin-unlit` + `USE_TEXTURE` 贴图材质（保持与场景一致的明亮卡通观感），模型运行时缩放 0.82，驱动整体程序化姿态动画（待机/举盾/刺击/剑斗化解/盾击/连斩/受击/胜利）与盾牌/短刀光晕、标记点。
  - `projects/pink/assets/scripts/render/GameRenderer.ts`：`models.player` 存在时优先 `TripoPlayerView`，初始化失败回退 `PlayerView`；移除未使用的 PBR 灯光代码。
  - `projects/pink/assets/scripts/GameRoot.ts`：预加载路径改为 `models/player_tripo/player_tripo` 与 `models/enemy/enemy`。
  - 删除旧 Blender 版 `assets/resources/models/player.glb` 及 `.meta`（减少包体，避免双模型混淆）；`blender/build_models.py` 默认只生成 `enemy.glb`，`-- dog` 输出旧参考 `player_legacy.glb`。
- 文档与可复现脚本：
  - `projects/pink/blender/tripo/{tripo_api.py,process_player.py,README.md,refs/*}`；
  - 更新 `projects/pink/README.md`、`projects/pink/AGENTS.md`、`projects/pink/blender/README.md`；
  - 凭据写入 `my-ai-config/aksk/tripo.jsonc`（`TRIPO_DOMAIN=com`），未输出到日志/文档。

## 关键决策与说明

- Key 属于 Tripo 国内站（`.com`），`.ai` 返回 Invalid API key；通过 `POST /v3/generation/text-to-model` 曾验证余额 0 时返回 2010，用户充值 ¥42（600 credits）后执行。
- 采用多视图重建（设计图三视图）而非单图，细节与前后一致性更好；再用 Retopology v4.0 降到 24.8k 三角面，适配 web-mobile。
- 运行时用 unlit + baseColor 贴图：此前 PBR 材质在无环境光场景下偏暗；unlit 保持明亮、与现有扁平哥特画风统一，并保留贴图细节。
- 因为 Tripo 输出是整体雕塑网格，保留原“整体姿态”玩法表现（不再是分件骨骼），但盾/刀位置通过标记点保持特效定位；原程序化 `PlayerView` 保留为回退。
- 累计消耗 75 credits（¥5.25），余额 525 credits（¥36.75）。

## 验证结果

| 检查 | 命令/动作 | 结果 |
| --- | --- | --- |
| Cocos 构建 | `node projects/pink/scripts/build.mjs` | 成功（`build.log`） |
| 纯逻辑测试 | `node projects/pink/tests/run-logic.mjs` | 123 passed / 0 failed（`logic-tests.log`） |
| 浏览器冒烟 | `node projects/pink/tests/browser-smoke.mjs --out .../screenshots` | 30 passed / 0 failed，无页面/控制台错误（`browser-smoke.log`） |
| 额外截图 | 竖屏菜单/经典/盾挡/反击、横屏 | 模型正常显示、动作与 UI 叠加正常（`screenshots/extra/`） |
| 模型预览 | Tripo 高模渲染、重拓扑渲染、Blender 后处理正/背面 | 与设计图一致（`model-preview/`） |
| 参考工程保护 | `git status --short projects/game` | 无改动 |

## 剩余限制

- 玩家模型为单网格整体动画，没有分件手臂的独立动作（举盾/刺击通过整体倾斜、前冲、缩放、光晕与特效表达）。
- 仅使用 baseColor 贴图（unlit），未启用 Normal / ORM 的 PBR 光照；敌人的渲染仍为上一版顶点色模型，吸血鬼模型待下一步用 Tripo 生成。
- Tripo 原始高模（57.8 MB）和带签名下载 URL 未入库；仅记录 task id、脚本与最终 1.17 MB 资源。
