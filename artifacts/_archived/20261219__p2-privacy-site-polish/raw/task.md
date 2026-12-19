# 原始材料

- 来源：`#bladebark:e76aeabe` msg `87e8241a`（2026-12-19 01:14:04Z，@BB负责人）：先做 P2 里不碰 `projects/game` 的 4/5/8（privacy-site 导航/页脚统一、导航触控高度、首页 hero 对比度），与隐私页定稿同批推；注意 4/5 会动导航/页脚，别把 P1 ② 的定稿文本改乱；8 改 `assets/style.css`。
- 候选原文见已归档 Artifact `artifacts/_archived/20261219__p1-game-ui-privacy-fixes/raw/task.md` 及 msg `e76aeabe`：
  - #4 privacy-site 导航只到 Home/Privacy/Terms，Support 与 Data Deletion 只能从正文发现；各页页脚链接各不相同（index 只有邮箱；terms 缺 Support；support 缺 Data Deletion）；index 无 Support 入口。改法：统一导航 + 统一页脚，index 加 Support 卡片。
  - #5 导航链接触控高度 24px（<44px），390px 下折两行。改法：导航 a 加垂直 padding 到 ≥44px 命中区，移动端更紧凑排版。
  - #8 首页 hero 文案压在插画高亮区：eyebrow 一行几乎顶到卡片内边缘，白字叠在亮部对比度不稳。改法：加强 `hero::before` 遮罩。
