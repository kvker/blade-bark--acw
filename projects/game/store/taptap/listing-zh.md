# TapTap H5 提交资料

| 字段 | 内容 |
| --- | --- |
| 游戏名称 | Blade & Bark（中文名：刀盾狗 · 暗夜拼刀；正式名称需与软著/授权一致，按 TapTap 要求调整） |
| 游玩提供形式 | H5 / 网页游戏（package_type: h5） |
| 类型 | 动作 / 休闲 / 反应 |
| 简介（前 50 字给出重点） | 血月之下，看穿吸血鬼的前摇，举盾格挡或出刀抢攻，一刀即败，撑满 30 秒。 |
| 详细描述 | 血月之下，吸血鬼领主拔出了猩红长剑。你是孤身守夜的 Q 版刀盾狗，手持木盾与菱形短匕。Blade & Bark 是一款节奏极快的 3D 反应拼刀游戏：敌人压低重心、收剑指你时要举盾格挡刺击；高举长剑蓄力时要在前摇内点按匕首抢攻。判断错一次，本局立刻结束。撑满 30 秒即可守夜成功；简单、普通、困难、地狱四档难度只改变敌人前摇与收招速度，个人最佳按难度分别记录。支持触屏与键盘、横屏与竖屏，无需注册账号、无内购。 |
| 操作说明 | 触屏：按住右侧盾牌按钮格挡刺击，在竖劈前摇期间点按左侧匕首抢攻。键盘：按住 D / K / → / ↓ / 空格举盾，A / J / ← 出刀。 |
| 语言 | 游戏内英文；商店文案中文（TapTap 中国区审核可能要求游戏内简体中文界面，提交前需确认/补中文 UI） |
| 素材：图标 | `store/taptap/icon-1024.png`（1024×1024 PNG，深色背景方形） |
| 素材：截图 | `store/taptap/screenshot-1-chop.jpg`、`screenshot-2-victory.jpg`、`screenshot-3-defeat.jpg`、`screenshot-4-menu.jpg`（均 1920×1080，<2MB） |
| 素材：16:9 图 | `store/taptap/cover-1920x1080.jpg`（1920×1080，仅游戏名，<2MB） |
| 隐私政策 | https://kvker.github.io/daodun-dog-pages/privacy.html |
| H5 包体 | `release/daodun-dog-taptap.zip`（根目录唯一 `blade-and-bark/` 文件夹，内含 `index.html` 与 `assets/`） |
| 屏幕方向 | 上传时选择 0（横屏）或 1（竖屏）；游戏同时支持横竖屏，推荐 0 横屏 |

## 注意事项

- TapTap H5 包体要求 zip 根目录有且只有一个游戏文件夹，`index.html` 直接位于该文件夹内；已由 `npm run package:taptap` 生成。
- TapTap 开发者主体未验证时只能创建草稿、上传包体与填资料；正式提交审核/上线需要完成开发者认证（个人身份证或企业营业执照）。
- TapTap 中文构建使用 `GAME_LOCALE=zh`（默认），运行时从 `i18n.json` 读取 `locales/zh.json`；其他平台默认英文；中文界面截图在 `store/taptap/zh/`。
