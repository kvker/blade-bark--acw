# 原始需求

用户确认：只有刀盾狗模型需要自己提供/定制；其他素材可用现成免费素材，包括 BOSS 模型（如果有合适的）。在对比免费 BOSS 模型后，用户选择 BOSS 吸血鬼也使用 Tripo（付费）制作，费用由用户承担。

目标：用 Tripo 生成刀盾狗同质量的吸血鬼 BOSS 模型并接入 Pink 敌方角色。

## 进展

- 用 Tripo `text-to-image`（seedream_v5, 2K）生成两版 concept：第一版带骷髅底座，第二版无底座（采用，`raw/refs/vampire_concept.png`），共 10 credits。
- `image-to-multiview` 生成 4 视图（10 credits，task `507f9661-87d1-4dce-9f50-c510847f115b`），用于 multiview-to-model。
