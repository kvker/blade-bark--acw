# 需求与完成标准（Pink 角色蒙皮骨骼与动作/面部修复）

## 目标

针对用户反馈的三点问题修复 Pink 版「刀盾狗 · 暗夜拼刀」：
1. BOSS 动作太僵硬（已有 3D 模型却只是整体滑动/倾斜）；
2. 刀盾狗攻击动作太僵硬；
3. BOSS 脸部看不清。

用轻量蒙皮骨骼驱动 Tripo 模型（刀/盾/剑/手臂、头、身体、披风），改善贴图与面部可读性，同时不回归现有玩法、状态机时序、构建与测试。

## 范围与约束

- 修改限于 `projects/pink` 与相关 ACW 文档/Artifact；`projects/game` 保持不动。
- 不重新生成 Tripo 模型、不消耗 credits；在已有 `player_tripo.glb` / `enemy_tripo.glb` 基础上做绑定、贴图校色与运行时动画。
- 保留 `GameRenderer` 在 Tripo 视图初始化失败时回退程序化 `PlayerView` / `EnemyView` 的能力；保留现有攻击提示、蓄力光球位置接口（`getBladeTip` / `isCharging`）、盾牌位置接口（`getShieldWorldPosition`）。
- 不引入外部 CDN / 运行时 npm 依赖；不改玩法数值与测试断言。

## 完成标准

- [ ] AC-1: 两个 Tripo 模型绑定可实时变形的蒙皮骨骼（玩家：body/head/armDagger/armShield；BOSS：body/head/armR/armL/cape；剑必须随 armR 摆动），运行时关闭 baked 动画并通过骨骼节点实际驱动网格。
- [ ] AC-2: 重写 TripoPlayerView 与 TripoEnemyView 的骨骼动画：玩家具备举盾、蓄力刺击、短刀/盾牌化解、盾击、连斩、受击与胜利举武器；BOSS 六种招式前摇/出招有差异化的持剑、身体、披风与头部动作，并覆盖格挡回弹、受击、硬直、狂笑与击败消散；盾/刀/剑尖标记随骨骼或动画对齐。
- [ ] AC-3: 明显改善 BOSS 面部可读性：BaseColor 贴图校色（整体提亮 + 脸部区域额外提亮/提饱和）、运行时 `colorScale` 提亮与整体 1.12× 放大；截图确认脸部、红眼、獠牙清晰且不破坏暗夜哥特风格。
- [ ] AC-4: web-mobile 构建成功；123 项逻辑测试与 30 项浏览器冒烟全部通过且无页面/控制台错误；动作截图确认玩家与 BOSS 的动作变化；`projects/game` 未改。
- [ ] AC-5: 文档（`projects/pink/README.md`、`AGENTS.md`、`blender/README.md`、`blender/tripo/README.md`）与 Artifact 证据更新，Review PASS 并归档。
