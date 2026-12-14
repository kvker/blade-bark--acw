# 工作区概览

## 定位

「mine-daodun--acw」是游戏项目 **刀盾狗 · 暗夜拼刀（Blade & Bark）** 的 AI Context Workspace。游戏为 3D 上下布局的反应拼刀 H5，目标是可直接打包发布到 YouTube Playables。

## 已确认的目标与玩法（来自用户输入）

- 3D 上下布局：敌人在上半屏、正脸对镜头；我方在下半屏、背对镜头；我方是 Q 版低多边形「刀盾狗」，敌人是 Q 版低多边形吸血鬼。
- 每局暂定 30 秒，时长可配置。
- 敌人只有两种招式：刺击（前摇压低收剑）与竖劈（前摇高举过顶）；玩家只有两种应对：按住盾挡与点按刺击。
- 敌刺→举盾格挡；敌劈→在竖劈前摇时刺击抢攻。
- 敌人每局随机生成节奏，有最短 CD 与最长 IDLE 限制。
- 屏幕下半屏左右是半透明按钮：左匕首（刺击）、右盾牌（盾挡）。
- 结算规则：**纯存活、一刀即败**；任何一次失误立刻结束本局，撑满一局即过关。
- 首页提供四档难度：简单 / 普通 / 困难 / 地狱；默认普通。难度按当前敌人动画时长缩放：简单 ×2、普通 ×1、困难 ×0.75、地狱 ×0.5（2026-12-14 追加）。
- 技术路线由 AI 决定：Vite + TypeScript + Three.js；第一版不依赖 Blender，用 three.js 程序化低多边形角色与动作，保留升级 GLB 的接口。
- 交付位置：`projects/game`。

## 当前交付现状（2026-12-14）

- 完整可玩版本已实现：标题菜单、3-2-1 倒计时、30 秒对局、胜负结算与个人最佳、暂停遮罩、中英双语界面（跟随 `navigator.language`，Playables 环境内跟随 `ytgame.system.getLanguage()`）。
- 纯逻辑引擎 `GameEngine`（240Hz 固定步长）+ 随机时间线生成；刺击前摇 / 判定窗 / 后摇、抢攻仅在出刀判定窗开始且敌人处于竖劈前摇时成立。
- 程序化 3D 场景与角色（刀盾狗、吸血鬼、哥特祭坛、月亮、城堡、枯树、墓碑、火把、雾、粒子），运行时合并静态几何体；无头 Chrome 1280×720 实测约 60fps、约 360 draw calls / 2.1 万三角形。
- 四档难度已实现：仅缩放敌人前摇与收招（以及前摇提示音长短），随机间隔与判定规则不变；HUD 与结算标注当前难度，个人最佳按难度分别记录，偏好刷新后保留。
- 31 条单测通过；桌面键盘、手机触控与难度流程端到端脚本通过（中英两种语言）；生产构建与上传压缩包已生成（`projects/game/release/daodun-dog-playable.zip`）。
- 门户素材在 `projects/game/store/`（中英 16:9 封面、中文 9:16 封面、玩法截图）。
- 详细规则、配置、命令与 Playables 合规对照见 `projects/game/README.md` 与 `projects/game/AGENTS.md`。

## 待确认

- 实际在 YouTube Playables Developer Portal 上传、SDK Test Suite 与审核结果（需要用户的开发者账号与 Partner Manager 流程）。
- 是否在后续版本用 Blender 制作 GLB 替换程序化角色，以提升模型精度（当前并非瓶颈，接口已预留）。
- 是否扩展更多敌人、更多招式或按局数递增难度（当前仅吸血鬼两招、单局固定难度）。

## 来源

- 用户对话输入（玩法规则、结算方式、角色设定、技术选型授权）。
- `projects/game/README.md`、`projects/game/package.json`、`projects/game/src/` 源码与测试。
- `.agents/recipes.json`（由 `an-recipes` 从 `projects/game/package.json` 探测）。
