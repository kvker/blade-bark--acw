# 需求与完成标准（Blender 角色模型接入）

## 目标

用 Blender 制作并替换 Pink 版《刀盾狗 · 暗夜拼刀》的刀盾狗与吸血鬼 3D 角色模型，验证 Blender → `.glb` → Cocos 4 / Pink 的资产管线，并保留原有程序化姿态动画与回退路径。

## 范围与约束

- 仅改 `projects/pink` 与此 ACW Artifact；`projects/game` 保持不动。
- 使用本机 Blender 5.3.1 后台脚本建模并导出 `.glb`，脚本可复现；不引入外部模型/贴图/NPM 运行依赖。
- 模型 rig 节点名必须与 `render/player.ts` / `render/enemy.ts` 中的节点名一致，由 `render/blenderModel.ts` 实例化并替换为项目统一的 `builtin-unlit` 顶点色材质。
- 模型加载失败或绑定异常时必须回退到原程序化 primitive 模型，不破坏已有功能。
- 不改变既有玩法判定、UI 布局、测试断言。

## 设计摘要（L2）

- `blender/build_models.py`：在 Blender 中程序化生成狗 / 吸血鬼的网格与空节点 rig，按材质名映射到 `palette.ts`，按与 `render/shading.ts` 相同的三向光公式烘焙顶点色明暗，按 rig 节点 + 材质合并对象，导出 `assets/resources/models/{player,enemy}.glb`。
- `assets/scripts/render/blenderModel.ts`：实例化 glTF prefab、遍历 MeshRenderer 将 glTF PBR 材质替换为 `getUnlitMaterial(hex, { vcolor: true })`、收集命名节点并校验必需节点。
- `assets/scripts/render/player.ts` / `enemy.ts`：新增 `buildFromBlender(prefab)`，用 prefab 节点作为 rig，复用原姿态动画；旧程序化构建保留为 `buildProcedural()` 回退。
- `assets/scripts/GameRoot.ts`：`onLoad` 预加载两个 prefab 后进入 `boot()`；新增 `ready` 门禁避免异步启动前 `update` / 视口刷新调用未初始化的 UI/renderer；`onDestroy` 回调保护。
- `assets/scripts/render/GameRenderer.ts`：接收可选 `RenderModels` 并传给 PlayerView / EnemyView。

## 完成标准

- [ ] AC-1: 使用 Blender 脚本生成刀盾狗与吸血鬼模型并导出 `.glb` 到 `assets/resources/models/`；脚本可重复运行。
- [ ] AC-2: Cocos 运行时成功加载并绑定 Blender 模型，材质替换为 unlit + 顶点色，原有姿态动画（含剑斗提示/受击/盾挡）正常；资源失败可回退。
- [ ] AC-3: 截图确认两个角色在竖屏/横屏/桌面视口中观感明显优于旧程序化 primitive 版本，无渲染异常。
- [ ] AC-4: `node scripts/build.mjs` 成功、123 项逻辑测试通过、30 项浏览器冒烟通过且无页面/控制台错误；`projects/game` 未修改。
- [ ] AC-5: `projects/pink/README.md`、`AGENTS.md`、`blender/README.md` 与 Artifact 证据更新。

## Review 计划

逐项核对上述标准，检查 Blender 脚本/导出物/运行时绑定代码，重新执行构建、逻辑测试、浏览器冒烟与截图核对，结果写入 `review/review.json`。
