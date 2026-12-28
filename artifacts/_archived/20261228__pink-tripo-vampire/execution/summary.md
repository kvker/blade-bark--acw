# 执行摘要

完成时间：2026-12-28

## 实际产出

- 吸血鬼 BOSS 概念图：Tripo `text-to-image`（seedream_v5，2K）生成两版，采用无底座版 `raw/refs/vampire_concept.jpg`（高领黑紫红披风、苍白脸、红眼獠牙、金护手弯剑、尖爪）；共 10 credits。
- 多视图：`image-to-multiview`（task `507f9661-87d1-4dce-9f50-c510847f115b`，10 credits）生成 front/left/back/right 四视图。
- 3D 生成：`multiview-to-model`（H3.1 `v3.1-20260211`，PBR detailed，task `4d3ec402-ed81-4d6a-a4d5-f0f15b17135b`，40 credits）→ 原始 GLB ≈ 54 MB。
- 重拓扑：`/mesh/decimate`（v4.0，20,000 三角面，smart_uv，bake，task `76cad79b-6856-462a-8534-f5a876ecc3ed`，35 credits）→ 24,425 三角面 / 15,055 顶点 / 5.8 MB。
- Blender 后处理（`projects/pink/blender/tripo/process_enemy.py`）：旋转正面 +X→+Z、**不镜像**（正面视角剑在屏幕左，匹配原 EnemyView 与攻击方向）、缩放 1.9×、底部 y=0、X/Z 居中；贴图压缩为 BaseColor 1024 / Normal 1024 / ORM 512 JPEG；输出 `assets/resources/models/enemy_tripo.glb`（1.12 MB）。
- 运行时接入：
  - 新增 `assets/scripts/render/tripoModel.ts`：共用 `prepareTripoModel`（统一 layer，glTF PBR 材质替换为 `builtin-unlit` + baseColor 贴图的材质，可选 colorScale）。
  - 新增 `assets/scripts/render/tripoEnemy.ts`：`TripoEnemyView` 整体姿态动画（悬浮待机、六种招式前摇/出招/格挡/硬直/受击/击败/胜利消散，蓄力光球与剑尖标记），保留原 `EnemyViewLike` 接口（`getBladeTip` / `isCharging` / `hitReactWeight` 等）。
  - `GameRenderer.ts`：优先使用 `TripoEnemyView`，初始化失败回退程序化 `EnemyView`。
  - `GameRoot.ts`：预加载 `models/enemy_tripo/enemy_tripo`。
  - 移除旧 `assets/resources/models/enemy.glb` 及 `.meta`；`blender/build_models.py` 旧程序化敌人输出改为 `enemy_legacy.glb`（仅作参考）。
- 文档：更新 `projects/pink/README.md`、`AGENTS.md`、`blender/README.md`、`blender/tripo/README.md`；新增 `blender/tripo/process_enemy.py` 与 `refs/vampire_concept.jpg` / 四视图。

## 费用

- 本次 BOSS：10（2 版 concept）+ 10（multiview 图像）+ 40（3D）+ 35（retopo）= 95 credits（¥6.65）。
- 累计（含刀盾狗 75）：170 credits；充值 ¥42 / 600 credits 后余额 **430 credits（¥30.10）**。

## 关键决策与说明

- 免费 itch BOSS 模型均不够合适（AIlluminate Low-Poly Vampire 授权不明且静态 T-pose；Vault Models Free Low Poly Vampire Elf 是动漫精灵少女；LOWHO CC0 过于简陋），经用户确认改用 Tripo 生成。
- 采用 text-to-image → image-to-multiview → multiview-to-model 流程，比直接单图生成有更完整的背面披风与侧面细节。
- 吸血鬼色盘整体偏暗，运行时为敌方材质设置 `colorScale [2.25, 2.05, 1.9]` 提亮，保证暗色背景中仍可看清面部与披风层次；未加额外光晕以免出现明显圆形光圈。
- 模型为整体网格 + 整体姿态动画，非分件骨骼；六种招式通过不同前倾/后撤/旋转、充能光效与现有攻击提示 UI 区分，保留原状态机时序与特效位置接口。

## 验证结果

| 检查 | 命令/动作 | 结果 |
| --- | --- | --- |
| Cocos 构建 | `node projects/pink/scripts/build.mjs` | 成功（`build.log`） |
| 纯逻辑测试 | `node projects/pink/tests/run-logic.mjs` | 123 passed / 0 failed（`logic-tests.log`） |
| 浏览器冒烟 | `node projects/pink/tests/browser-smoke.mjs --out .../screenshots` | 30 passed / 0 failed，无页面/控制台错误（`browser-smoke.log`） |
| 截图 | 竖屏菜单/经典/盾挡/反击、横屏 | 新 BOSS 正常显示、动作与特效正常（`screenshots/extra/`） |
| 模型预览 | 原始渲染、Retopo 渲染、后处理正面/背面/侧面 | 与概念图一致（`model-preview/`） |
| 参考工程保护 | `git status --short projects/game` | 未改动 |

## 剩余限制

- BOSS 为整体网格程序化动画，没有分件手臂/披风骨骼；动作表现通过整体倾转/位移/缩放与特效实现。
- 仅使用 baseColor 贴图（unlit），未启用 Normal / ORM 的 PBR 光照与实时阴影。
- itch 免费 UI/场景素材已下载评估，尚未接入项目。
