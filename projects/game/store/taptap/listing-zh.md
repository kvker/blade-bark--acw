# TapTap H5 提交资料

| 字段 | 内容 |
| --- | --- |
| 游戏名称 | Blade & Bark（中文名：刀盾狗 · 暗夜拼刀；正式名称需与软著/授权一致，按 TapTap 要求调整） |
| 游玩提供形式 | H5 / 网页游戏（package_type: h5） |
| 类型 | 动作 / 休闲 / 反应 |
| 推荐语（20 字内） | 这游戏巨难！！！一刀定生死的三模式拼刀 |
| 简介（前 50 字给出重点） | 这游戏巨难！！！血月之下，看穿吸血鬼前摇：举盾格挡、出刀抢攻，或滑刀化解六路剑盾招式，一刀定生死。 |
| 详细描述 | 这游戏巨难！！！血月之下，吸血鬼领主拔出了猩红长剑。你是孤身守夜的 Q 版刀盾狗，手持木盾与菱形短匕。Blade & Bark 是一款节奏极快的 3D 反应拼刀游戏，三种玩法任你选择：经典（CLASSIC）——敌人压低重心、收剑指你时举盾格挡刺击，高举长剑蓄力时在竖劈前摇内点按匕首抢攻，一刀即败，撑满所选回合时间（30 / 60 / 120 / 300 秒）获胜；狂暴（FRENZY）——吸血鬼以连段方式越打越快，混入快慢刀，看穿节奏、见招拆招，撑满回合时间即可守夜成功；剑斗（SWORDPLAY）——BOSS 有 3 种剑招（左斜劈、竖劈、右斜劈）与 3 种盾招（左下斜扫、右下斜扫、刺击），按箭头方向从对应一侧滑出短刀或盾牌化解，精准化解可让 BOSS 陷入硬直（STAGGER），抓紧时机出手一次打掉 1 滴血；BOSS 血量有四档（10 / 20 / 40 / 100 滴），不计时、至死方休——打空 BOSS 血量获胜，3 颗心耗尽落败。简单、普通、困难、地狱四档难度同时影响经典 / 狂暴的前摇与收招速度，以及剑斗的节奏与判定窗口：地狱难度前摇缩到 280 毫秒、硬直缩到 225 毫秒（普通 450 毫秒）。对局中可随时暂停，继续前有 3-2-1 准备倒计时。支持触屏滑动手势与键盘、横屏与竖屏，无需注册账号、无内购。 |
| 操作说明 | 触屏：经典 / 狂暴为按住右侧盾牌格挡刺击、在竖劈前摇期间点按左侧匕首抢攻；剑斗中，从左侧（短刀）或右侧（盾牌）键区按住，朝 HUD 箭头方向滑动化解，BOSS 硬直时点按对应按键出手一次。键盘：按住 D / K / → / ↓ / 空格举盾，A / J / ← 出刀；P / Esc 暂停 / 继续。 |
| 语言 | 游戏内英文（TapTap 构建 `GAME_LOCALE=zh` 输出中文界面，中文截图在 `store/taptap/zh/`）；商店文案中文 |
| 素材：图标 | `store/taptap/icon-1024.png`（1024×1024 PNG，深色背景方形） |
| 素材：截图（英文界面） | `store/taptap/screenshot-1-chop.jpg`、`screenshot-2-victory.jpg`、`screenshot-3-defeat.jpg`、`screenshot-4-menu.jpg`（均 1920×1080，<2MB；4-menu 为三模式菜单，2-victory 为剑斗胜利 10/10）；**高难向候选（2026-12-22）**：`store/hard/taptap/en/screenshot-{1-hell-chop,2-hell-defeat,3-hell-stagger,4-hell-menu}.jpg` |
| 素材：截图（简体中文界面） | `store/taptap/zh/screenshot-1-chop.jpg`、`screenshot-2-victory.jpg`、`screenshot-3-defeat.jpg`、`screenshot-4-menu.jpg`（同上规格，中文 UI，本轮最新）；**高难向候选（2026-12-22，HELL 难度 / 守夜失败 / 225ms 破绽 / 地狱 100 血菜单）**：`store/hard/taptap/zh/screenshot-{1-hell-chop,2-hell-defeat,3-hell-stagger,4-hell-menu}.jpg` |
| 素材：16:9 图 | `store/taptap/cover-1920x1080.jpg`（1920×1080，仅游戏名，<2MB）；中文同规格 `store/taptap/zh/cover-1920x1080.jpg`。**机审只允许完整游戏标题**，「这游戏巨难！！！」只放在文案与截图，不写进 16:9 宣传图 |
| 隐私政策 | https://kvker.github.io/daodun-dog-pages/privacy.html |
| H5 包体 | `release/daodun-dog-taptap.zip`（根目录唯一 `blade-and-bark/` 文件夹，内含 `index.html` 与 `assets/`） |
| 屏幕方向 | 上传时选择 0（横屏）或 1（竖屏）；游戏同时支持横竖屏，推荐 0 横屏 |

## 注意事项

- TapTap H5 包体要求 zip 根目录有且只有一个游戏文件夹，`index.html` 直接位于该文件夹内；已由 `npm run package:taptap` 生成。
- TapTap 开发者主体未验证时只能创建草稿、上传包体与填资料；正式提交审核/上线需要完成开发者认证（个人身份证或企业营业执照）。
- TapTap 中文构建使用 `GAME_LOCALE=zh`（默认），运行时从 `i18n.json` 读取 `locales/zh.json`；其他平台默认英文。截图脚本：`node scripts/taptap-shots.mjs`（默认，中文 → `store/taptap/zh/`，需 `dist-taptap` 为 zh 构建）；`node scripts/taptap-shots.mjs en`（英文 → `store/taptap/`，需 `GAME_LOCALE=en npm run build:taptap`）。
