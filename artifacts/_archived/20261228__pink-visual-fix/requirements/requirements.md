# 需求与完成标准（视觉/反馈修复）

## 目标

修复用户对 Pink 版《刀盾狗 · 暗夜拼刀》的三项反馈：UI 文字对齐与溢出、剑斗模式提示箭头方向/配色一致性、3D 模型与场景观感；不破坏已通过的功能与测试。

## 范围与约束

- 修改限于 `projects/pink` 与此 ACW 文档/Artifact；`projects/game` 保持不动。
- 继续仅支持 `web-mobile`，不新增外部资源或 npm 运行依赖。
- 保留原版语义：短刀（左）/ 金色暖调提示，盾牌（右）/ 冷蓝提示（原 `style.css` 明确 `sword-cue--blade #ffd58a`、`--shield #bfe8ff`）；修正 Cocos 旋转方向与 CSS 相反的箭头指向 bug。
- 文字统一使用 Cocos `Overflow.SHRINK`（单行）/ `CLAMP`（自动换行），并调整布局避免重叠/溢出。
- 3D 升级使用 `builtin-unlit` 的 `USE_VERTEX_COLOR` 宏 + 烘焙平面明暗、自定义网格（盾/星/刃/耳/披风/竞技场扇形地面）、更暗的哥特紫色场景与火把/雾气收敛。

## 设计摘要（L2）

- 文字：`ui/widgets.ts` 修正 UITransform 锚点与 Label overflow；`ui/UiLayer.ts` 重排竖屏/横屏菜单（Label 与选项行居中、避免标签压边）、修正规则卡徽章/文字位置、HUD 计数 chip 图标/文案/数值列、结果页 NEW BEST 独立行、按钮文案 SHRINK。
- 剑斗提示：`SWORD_CUE_ROTATION` 改为 Cocos 逆时针角度（up=90 等）；提示条加入武器图标，箭头/图标/文字/对应键位高亮共用同一武器色（blade 金、shield 蓝）。
- 3D：`render/shading.ts` 面法线烘焙双光源明暗顶点色；`render/cocos.ts` 为 primitive 网格展开平面三角形并写入顶点色、opaque 材质开启 `USE_VERTEX_COLOR`；`render/geometry.ts` 为自定义网格与扇形分块竞技场地面生成顶点色；`render/world.ts` 暗化天空/地面/城堡/树/墓碑与紫色地面，收敛火把光晕与雾气；`render/player.ts`/`enemy.ts` 调整头部/耳朵/盾/披风与阴影比例。

## 完成标准

- [ ] AC-1: 竖屏 / 横屏 / 桌面视口下菜单、规则卡、HUD、暂停、结算文字均对齐且无可见溢出/重叠。
- [ ] AC-2: 剑斗提示箭头方向正确（↑/↗/→/↘/↓/↙/←/↖），颜色与武器一致（短刀暖金、盾牌冷蓝），并与对应键位高亮一致。
- [ ] AC-3: 3D 场景与角色观感显著提升：平面明暗低多边形质感、自定义盾/刃/耳/披风/地面、暗色哥特配色、火把/雾气收敛；无运行时报错。
- [ ] AC-4: 原有功能与测试不回归：web-mobile 构建成功、123 项逻辑测试通过、30 项浏览器冒烟通过、`projects/game` 未修改。
- [ ] AC-5: 文档（`projects/pink/README.md`）与 Artifact 证据更新（截图/日志）。

## Review 计划

逐项核对上述标准，运行构建/逻辑测试/浏览器冒烟并人工查看最终截图；结论写入 review.json 后归档。
