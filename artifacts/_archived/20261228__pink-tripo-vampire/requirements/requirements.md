# 需求与完成标准（Tripo 吸血鬼 BOSS 模型）

## 目标

用 Tripo（文本生成概念图 → 图生 3D / 多视图 → Retopology）制作与刀盾狗同质量的吸血鬼 BOSS 模型，经 Blender 后处理接入 Pink 敌方角色，替换旧低模，同时保持玩法、动作提示与测试不回归。

## 范围与约束

- 修改限于 `projects/pink`、相关 ACW 文档/Artifact；`projects/game` 保持不动。
- 使用 Tripo CN 站点（`openapi.tripo3d.com`），凭据在 `my-ai-config/aksk/tripo.jsonc`，不输出到日志/最终回复。
- 免费 itch 素材可作场景/UI 参考；BOSS 角色使用 Tripo 新生成，需与刀盾狗同风格（暗夜哥特、Q 版/风格化 3D、金/紫/红配色）。
- 保持现有敌军攻击状态机与 UI 提示（6 种攻击方向、硬直、受击、胜利消散等）；模型加载失败可回退现有 Blender 敌方模型/旧表现。

## 完成标准

- [ ] AC-1: 用 Tripo 生成吸血鬼概念图与 3D 模型（多视图/H3.1 + Retopology），记录任务 ID、credits 与最终资源大小。
- [ ] AC-2: Blender 后处理（朝向/缩放/居中/贴图压缩）并导出 `assets/resources/models/enemy_tripo.glb`（或约定资源路径），接入 `TripoEnemyView` / GameRenderer / GameRoot，保留回退。
- [ ] AC-3: 竖屏/横屏/桌面截图确认吸血鬼 BOSS 观感明显精细于旧版，攻击提示、受击、胜利等表现与现有玩法一致。
- [ ] AC-4: web-mobile 构建成功、123 项逻辑测试与 30 项浏览器冒烟通过且无页面/控制台错误；`projects/game` 未改。
- [ ] AC-5: 文档与 Artifact 证据更新，Review PASS 并归档。
