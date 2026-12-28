# 需求与完成标准（Tripo 图生 3D 刀盾狗模型）

## 目标

按用户提供的刀盾狗三视图设计图，用 Tripo 图生 3D 生成高精度带贴图模型，经 Blender 后处理为适合 web-mobile 的 `.glb`，替换 Pink 中程序化 primitive 刀盾狗并保持玩法/测试不回归。（吸血鬼模型作为下一阶段，不在本次范围。）

## 范围与约束

- 修改限于 `projects/pink`、`my-ai-config/aksk/tripo.jsonc` 与相关 ACW 文档/Artifact；`projects/game` 保持不动。
- Tripo API Key 存于 `my-ai-config/aksk/tripo.jsonc`（CN 站 `openapi.tripo3d.com`），不输出到日志/交付物/最终回复；不提交带签名 auth_key 的下载 URL。
- 玩家模型为带贴图的 Tripo 模型（`player_tripo.glb`），采用 unlit 贴图材质保持与场景一致的观感；保留原程序化模型作为加载/初始化失败回退。
- 保持原核心动作表现：待机、举盾（BLOCK）、刺击/攻击、剑斗化解/盾击/连斩、受击、胜利，以及盾牌受击特效定位点。

## 完成标准

- [ ] AC-1: 使用用户设计图三视图通过 Tripo 图生 3D + Retopology 得到带 PBR 贴图模型；原始与最终任务记录、脚本可复现。
- [ ] AC-2: Blender 后处理完成朝向/镜像/缩放/居中/贴图压缩，导出 `assets/resources/models/player_tripo.glb` 并接入 `tripoPlayer.ts` / `GameRenderer.ts` / `GameRoot.ts`，保留回退。
- [ ] AC-3: 竖屏/横屏/桌面菜单与对局截图确认新刀盾狗模型观感明显精细于旧程序化版本，且动作/光晕/盾牌特效定位正常。
- [ ] AC-4: web-mobile 构建成功、123 项逻辑测试与 30 项浏览器冒烟通过且无页面/控制台错误；`projects/game` 未改。
- [ ] AC-5: 文档（README/AGENTS/blender README/tripo README）与 Artifact 证据更新，Review PASS 并归档。
