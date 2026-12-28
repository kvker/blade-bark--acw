# 执行摘要

完成时间：2026-12-28

## 实际产出

- `projects/pink/blender/build_models.py`：Blender 5.3.1 后台程序化建模脚本（狗 / 吸血鬼），按与 `render/shading.ts` 相同的三向光公式烘焙面明暗顶点色，按 `(rig 节点, 材质)` 合并网格，导出：
  - `assets/resources/models/player.glb`（约 501 KB）
  - `assets/resources/models/enemy.glb`（约 432 KB）
  - 同步生成 `*.glb.meta` 以及预览图（`blender/preview/` 已忽略，证据副本见 `execution/blender-preview/`）。
- 模型改进：
  - 刀盾狗：削尖柴犬立耳 + 内耳、奶油色脸颊/口鼻/脚爪与爪尖、三趾脚掌、多层背毛/肩毛、卷尾（Tail + TailMid）、曲面鸢形盾（金边、双层八角星徽、中心圆钉、铆钉、背面皮带与握把）、皮柄叶形宽刃短刀（中脊与护手细节）。
  - 吸血鬼：尖耳、红眼白高光 + 黑眼窝、獠牙、后梳黑发与美人尖、燕尾服/马甲/领结/宝石胸针、立体高领（外深紫内猩红 + 金色细边）、双层实体披风（外深紫内猩红，下摆尖角）、弯刃长剑（中脊、血槽、金色护手与宝石）。
- `projects/pink/assets/scripts/render/blenderModel.ts`：prefab 实例化、glTF 材质 → 项目 `builtin-unlit` 顶点色材质替换、命名 rig 节点收集与校验。
- `projects/pink/assets/scripts/render/player.ts` / `enemy.ts`：新增 `buildFromBlender(prefab)`，复用原姿态动画代码；保留 `buildProcedural()` 作为失败回退。
- `projects/pink/assets/scripts/render/GameRenderer.ts` / `GameRoot.ts`：预加载两个角色 prefab 后再 `boot()`；`ready` 门禁规避异步启动前 `update` / `refreshViewport` 访问未初始化对象。
- 文档：`projects/pink/README.md`、`AGENTS.md`、`blender/README.md`、`.gitignore`（忽略 `blender/preview/`）。

## 关键决策与说明

- 本机 `/Applications/Blender.app` 为 Blender 5.3.1；本会话未加载 Blender MCP 工具，Blender 侧未运行 MCP addon。因此使用 Blender 自带后台 CLI（`--background --python blender/build_models.py`）实际完成建模、导出 `.glb` 与预览渲染，脚本可复现。
- 保留原有程序化姿态动画：Blender 模型只提供 rig 节点层级与网格/材质；节点名与旧 rig 完全一致，运行时按名绑定，动画逻辑零改动。
- `.glb` 材质统一替换为 `builtin-unlit` + `COLOR_0` 顶点色明暗，保持项目现有低多边形折纸观感，不依赖 PBR 灯光/阴影。
- 首次接入时曾因 `GameRoot.onLoad` 改异步后 `update` 在 `boot` 前运行报错，已加 `ready` 门禁修复；模型加载/绑定失败均有 try/catch 回退程序化模型。

## 验证结果

| 检查 | 命令/动作 | 结果 |
| --- | --- | --- |
| Cocos 构建 | `node projects/pink/scripts/build.mjs` | 成功（`build.log`） |
| 纯逻辑测试 | `node projects/pink/tests/run-logic.mjs` | 123 passed / 0 failed（`logic-tests.log`） |
| 浏览器冒烟 | `node projects/pink/tests/browser-smoke.mjs --out .../screenshots` | 30 passed / 0 failed，0 页面/控制台错误（`browser-smoke.log`） |
| 额外截图 | 竖屏经典、盾挡、横屏剑斗 thrust/chop、三视口菜单 | 模型正确加载，剑斗提示方向/颜色与键位一致（`screenshots/extra/`） |
| Blender 预览 | `blender/build_models.py` 渲染 | `blender-preview/dog_back.png`、`dog_front.png`、`vampire_front.png`、`vampire_side.png` |
| 参考工程保护 | `git status --short projects/game` | 无改动 |

## 剩余限制

- 运行时仍无实时动态灯光、实时阴影与贴图光晕；观感依赖顶点色烘焙 + unlit。
- 模型为静态网格 + 节点层级动画（非骨骼蒙皮/变形目标）；与现有程序化姿态动画风格一致。
- Blender MCP addon 未在本会话内接入；当前通过 Blender CLI 脚本执行，等价于 MCP 的 `execute_blender_code` 能力。
