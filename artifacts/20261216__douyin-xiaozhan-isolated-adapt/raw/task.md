# 原始任务

用户希望把 Blade & Bark 发布到抖音小站，且明确要求「这个转换不能影响我们其他平台」。在讨论隔离方案后，用户确认：「好，确保不影响其他的就开始吧。」

## 已确认约束

- 现有平台（YouTube Playables、Facebook Instant Games、CrazyGames、Poki、itch.io、TapTap、Y8、GameMonetize、iOS/Capacitor）的源码、构建链与发布包不得受到本次抖音适配影响。
- 推荐采用独立抖音子工程：新增 `projects/game/douyin/`，仅复用 `src/game/` 纯逻辑，独立依赖 `three@0.160.1`，独立输出 `dist-douyin/` 与 `release/daodun-dog-douyin.zip`。
- 遵循抖音小站官方容器规范：Feed 与详情页两个场景文件、Feed 仅独立单击 + 平台主按钮、Canvas UI、安全区、dy SDK、离线 MP3 音效、云存档、Three.js r160。
- 每个互动内容只能投稿一次，投稿后不可更新；未经用户明确要求不执行 `publish`（投稿）。
- 抖音小站 CLI 当前未安装/未授权；`check` 等实际命令需要登录授权与使用资格，可能在中期停下等待用户扫码授权。

## 来源

- 用户对话：隔离方案讨论与确认。
- 官方文档：`https://bytedance.larkoffice.com/wiki/P0Xpw9opjiWSTGkRJAwcQGHhneo`（抖音小站创作手册）、`https://creator.douyin.com/doubridge/interact_bridge_cli/install.md`（CLI 安装指南）、官方 Skill 包 v1.2.0。
