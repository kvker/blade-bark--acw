# 原始需求

用户接受推荐的“AI 图生 3D → Blender 精修 → 贴图/描边渲染”路线，并提供 Tripo API Key 以开始生成刀盾狗与吸血鬼的高精度模型。

## 追加输入

- 用户充值 Tripo CN 余额 ¥42（600 credits），要求先做刀盾狗模型。
- 用户提供设计图附件：`raw/refs/dog_design.png`（1024×1024，三视图 + 细节设定）。
- 从设计图裁出三视图并输出为 512×512 参考图：`raw/refs/dog_{front,side,back}_tile.png`，用于 Tripo multiview-to-model。

## 追加进展

- 用户充值 ¥42（600 credits）；提供刀盾狗设计图（`raw/refs/dog_design.png`），要求先做刀盾狗模型。
- 已用设计图裁出 front/side/back 三视图（`raw/refs/dog_{front,side,back}_tile.png`），调用 Tripo multiview-to-model（H3.1，task `b3308f62-c930-43e6-a9a1-efd3a58c66b2`，40 credits）生成 57.8 MB 原始 GLB/1.49M 三角面，再调用 Retopology v4.0（task `bd73faef-c4e3-4d79-9273-cd65f7c73b7b`，35 credits）得到 24,851 三角面、带贴图的模型；Blender 后处理后输出 `assets/resources/models/player_tripo.glb`（1.17 MB）并接入 Pink。
- 累计消耗 75 credits（¥5.25），余额 525 credits（¥36.75）。吸血鬼模型留待下一阶段。
