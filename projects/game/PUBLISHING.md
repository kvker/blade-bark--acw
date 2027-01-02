# 发布状态总览（Blade & Bark 各平台）

> 通用多平台发布方案见 `my-ai-config/skills/game-publish/SKILL.md`（平台矩阵、SDK/广告、素材与隐私页模板）；本文件只记录「Blade & Bark」的平台状态、差异与待办。**各平台状态以本文件为准，最后盘点：2026-12-16（ego lite）。**

## 平台状态一览（2026-12-21 01:05 CST 更新：三模式统一难度+时长 / 剑斗血量档 / 硬直 25% / 暂停 / 两键居中，最终源 `main` `62fb6e7`，微信 `ada05b2`；#26 商店素材与文案替换见文末记录）

| 平台 | 状态 | 关键信息 / 下一步 |
| --- | --- | --- |
| itch.io | ✅ 已上线 **1.4.0**；✅ **2026-12-22 难度改版已生效**（`main 8ee4c33`：短标语 + 长描述/How to play 首行 `This game is brutally hard!!!`、5 张 HELL 16:9 新截图替换旧 5 张、新封面 `store/hard/itch-cover-en-630x500.png`） | <https://zweizhao.itch.io/blade-bark>；构建上传仍用 `butler push`；商店编辑页 `https://itch.io/game/edit/5618263` |
| TapTap H5 | ✅ **线上 `V-20261222`**（2026-12-23 09:00 CST 复查 `get-mini-app-info`：published_version V-20261222 / app_version_id 1552510 / h5_package_id 350427 / h5VersionId 925651 / review_status online）：新 H5 包 `daodun-dog-taptap.zip`（`index-BAtoiBAR.js`，含两键上移 80px）+ 新 description 567 字（首行「这游戏巨难！！！」）/ promotion_text 19 字 / 4 张中文 HELL 截图（banner_4 纯标题版） | app `1165451` / developer `259753`；复查 `taptap-cli app get-mini-app-info --dev-id 259753 --app-id 1165451` |
| 微信小游戏 | ✅ **线上版本 1.0.8**（**2026-12-25 22:54:13 发布**，发布者 心聆赵君；`1697adc`：① 玩家被击败后播放「我的刀盾」专属提示音 ② 修复暂停页重新开始/回主菜单后整局静音；更新说明 54 字 / 更新信息「被击败时新增专属提示音」11/15 / 词条 修复bug+推出新功能；12-25 16:57:48 提交审核、当晚过审；2026-12-25 23:33 CST 复核：线上 1.0.8，审核版本空，开发版本 1.0.8 体验版）；此前 1.0.7 线上（12-24 09:08:01 发布，`003f50b`：游戏圈入口+更新提醒修复+两键上移 80px+朋友推荐）；✅ **线上版本 1.0.7**（**2026-12-24 09:08:01 发布**，发布者 心聆赵君；`003f50b`：① 游戏圈入口 ② 更新提醒修复[touchend 调订阅、失败/取消有提示] ③ 含 1.0.5 的两键上移 80px / 朋友推荐组件；2026-12-25 09:50 CST 复核：线上 1.0.7，审核版本空，开发版本 1.0.7 体验版；1.0.7 2026-12-23 18:27:14 提交审核、12-23 夜间过审；发布由智深扫码完成）；✅ 运营素材 4 项过审（12-22）；✅ 大盘性能监控已开通；✅ **推广视频-实机画面 2 套已通过审核**（通知中心 12-23）；✅ 游戏圈已开通 + 5 篇官方帖已发布；✅ 小程序成长计划已领取（云开发 env `bladebark`）；✅ **订阅消息能力已开通**（18:15，更新提醒订阅前提）；⏳ 备案：小游戏备案主管部门审核中，小程序备案待其完成 | AppID `wx2b80c820f60647ba`；1.0.7 更新说明 100 字 + 更新信息「新增游戏圈入口+修复更新提醒」（14/15）；词条下拉置灰（暂无订阅用户）未选 |
| GameMonetize | ✅ 旧条目 `Blade & Bark: Night Vigil`（98674）APPROVED；✅ 旧站 `97100` APPROVED；✅ **新条目 `Blade & Bark: Brutally Hard`（edit id `99693`，gameId `oxgmtz4pieh773uvjeky6v1h38km7qra`）APPROVED（22.12.2026，2026-12-23 09:00 CST 复查 My Games）**——新描述 589 字 + 控制说明 + 3D/Action/Arcade + 9 标签 + 3 张 HELL 新图 + `daodun-dog-gamemonetize.zip`（`index-sg_YuBnb.js`）。**GM 每次更新需新条目** | 旧站点 `97100`、`98674`（`dakd1hqml9qeiwdfsmmjuwp89g5pfwks`）；新 `99693` |
| Facebook Instant Games | 🔄 **版本 3（`62fb6e7`）测试中**（应用仍开发模式）；#26 无商店截图/文案可改（应用设置仅有图标/隐私链接，图标未变） | App `Blade & Bark`（ID `2366730237392281`）；v3 bundle `30024657953812266`；v2 `29968025609457745` 待命 |
| CrazyGames | ✅ 已上线（Basic Launch）；**2026-12-22 难度改版已生效**：Game Info 新 Description（首行 This game is brutally hard!!!）+ Controls 已保存；Art 新版本 `d8aa0eb0-aff5-44a2-8954-043b0f751cfb` **PUBLISHED**（22/12 04:45 UTC，预览视频 16:9 / 2:3 换新 HELL 版；封面未动） | <https://www.crazygames.com/game/blade-bark>；游戏 ID `231889`；Basic Launch 到 2027-01-09 07:13 UTC |
| Y8 | 🔄 Build 004（1.4.0）In review（2027-01-01 10:00 CST 复查仍 In review）；**2026-12-22 难度改版**：Description 590 字（首行 This game is brutally hard!!!）已保存；HELL 新图已上传（Standard 3 / Widescreen 3 / Promo landscape 1 / Portrait 1 / Game card 1，各槽留 1 张旧图）+ Gameplay video 换新（cloudvideo 218097）→ 全部 Pending review | `Blade & Bark`（slug `blade_bark`，Game ID `301277`） |
| App Store（iOS） | ✅ **1.3.1 已上线**（READY_FOR_SALE，2026-12-23 09:00 CST 复查；Build 7 `e7f16c90-7872-488f-bf9f-c238ac2e53c1`，版本 `72b0e4ae-4ccc-4b5f-ba17-b7f4bdb212fd`；新 description 1796 字（首行「这游戏巨难！！！」）/ keywords 83 字 / promo 156 字 / whatsNew 210 字）；1.3.0 此前已上线 | 中国大陆区未供应 |
| YouTube Playables | ⛔ 阻塞（频道无 Portal 权限） | 已登录频道「污斑兔」显示 **Unauthorized**；用户决定先不管，等待审核/权限 |
| Poki | ⏳ 已提交初始表单，等待联系 | 收到 Poki 回复后 `npx @poki/cli auth login` 上传 `release/daodun-dog-poki.zip` |
| GameDistribution | 🔄 **新条目 #83989 已提审（In Review / Not Active，Updated 2027-01-02 9:10 AM，SDK Yes）**：旧条目 #82793 于 2026-12-29 7:48 PM 被 GD 删除（Review Complete / Deleted，无邮件/工单回复）；2027-01-02 用 New Game 重建条目（同文案/同 5 张素材/同 1.4.0 构建，`GD_OPTIONS.gameId` 改为新 gameId 重打包），上传 zip → iframe 验 SDK Yes + Rewarded Ads 勾选 → Request Activation（Version 1.4.0）→ 审核中 | 新条目 ID `83989`，gameId `84044cced93043a0a0ddceaa333bd98d`（旧 `82793` / `e4668c1945f3408d83771ca7531e9fa8` 已删）；任务 `#品道-BladeBark:#4` |
| Kongregate | ⏳ 开发者申请已提交 | 申请（Blade & Bark / Wubantu Studio）已提交；**开发者申请审核假期暂停，明年初恢复** |
| Discord Activities | ✅ 发现已开启；**2026-12-22 难度改版已保存**：摘要 183 字 + 详细描述 1745 字 + 5 张 HELL 新图（`kvker/daodun-dog-pages` main `48ce90f`，`media/*-v20261222.jpg`） | App ID `1582643500682453159`；支持服务器 https://discord.gg/HRrtMdYtU |
| 抖音小站 | ✅ **当前使用：完整版**（2026-12-22 13:37 投稿并已发布；task_id `7721970911733566271`，version `0.0.1`，标题「这游戏巨难！！！刀盾狗暗夜拼刀，一刀即败」，封面 `store/douyin/cover-1080x1920.png`；中文界面版，含两键上移 148 设计 px；抖音创作者平台「内容管理」已发布，343 播放）。**三版单模式（经典/狂暴/剑斗）2026-12-22 19:23 投稿后已由智深主动删除，不再跟进** | 作品链接 https://creator.douyin.com/doubridge/?task_id=7721970911733566271 ；**每个互动内容只投稿一次**；原英文 task `7721981421732580105` 未投稿作废 |
| Telegram Mini App | ❌ 暂不推进 | 无公开提交入口/无自然流量；官方 Mini App Store 为挑选制且偏好接 Telegram Stars，故搁置 |

## 玩法更新记录（2026-12-19：举盾点按化 + 狂暴 2 分钟）

- **举盾点按化**（`de8d928`）：举盾从「按住持续」改为「点按动作」——前摇 100 / 判定窗 400 / 收招 160ms（普通基准），三段随难度倍率缩放（normal 100/400/160、hard 75/300/120、hell 50/200/80）；仅判定窗内格挡；举盾与刺击互斥忽略、按住只算一次。文案改为 `Tap Shield / 点按举盾`。
- **狂暴 · 2 分钟 + 快慢刀**（本轮）：菜单新增玩法模式选择（经典 / 狂暴）；狂暴固定 120s 不选时长，连段 1–15 刀（常见 2–5、尾部可到 15）、波内 90–260ms / 波间 650–1300ms（×提速）、线性提速 1.0→0.75、前摇下限 240ms、相邻命中最小间隔 780ms、快慢刀 fast/normal/slow（前摇 ×0.85/1/×1.45，权重 24/52/24）。最佳记录分桶：经典 `难度-时长`（兼容旧键），狂暴 `frenzy-难度-120s`；偏好键新增 `daodun-dog.mode`。
- **判定全量调整（2026-12-19 后续提交）**：保留举盾（抬盾/举盾/落盾）与刺击（前摇/判定窗/后摇）动作表现，但判定改为全量——举盾从按下瞬间到动作结束整段都算格挡；刺击整个动作期间敌人进入竖劈前摇立即抢攻成功；ruleNote/support 措辞同步为「前摇时点按」。
- **验证**：`npm run typecheck`、`npm test`（72 条）、`npm run package:all`（9 平台 release zip 已重打）、`npm run e2e`（含狂暴模式交互/分桶/偏好）、`npm run e2e:platforms` 全过；gh-pages 已重建（<https://kvker.github.io/blade-bark--acw/>）。
- **待办（@BBPublish负责人）**：各平台线上版本仍是旧规则；新 release zip 已就绪，按审核/发布节奏依次上传（TapTap 需新版本提审、itch `butler push` 等；GD/微信等按当前审核状态处理，微信 1.0.2 由 @BB小程序开发 基于 `fbd4442` + 主项目引擎重建 `dist/`）。

## 玩法更新记录（2026-12-19 后续：移除简单难度 + 吸血鬼风格 BGM）

- ~~移除简单难度~~（同日已按智深要求**撤回**：恢复 EASY 四档难度，默认仍是 NORMAL + 30s）。
- **新增背景音乐（纯 WebAudio 程序化合成，无外部音频文件）**：D 小调 72 BPM 16 小节无缝循环（约 53 秒）——管风琴和弦与后半段主旋律、合唱铺底、低音踏板、定音鼓、羽管键琴分解和弦、教堂钟声 + 程序化混响；音量低于音效，随总增益在暂停/静音时自动静音。菜单底部新增 `♪ MUSIC ON/OFF` 开关（偏好键 `daodun-dog.music`，默认开启）。
- **locales**：`locales/en.json` / `zh.json` 现在共 **83 键**（四档难度 + 4 个配乐键 `bgmLabel/bgmOn/bgmOff/bgmAria`）。
- **部署**：gh-pages 已更新到本版（`9d6b3cd`，线上 `assets/index-BmkwJgeL.js`，<https://kvker.github.io/blade-bark--acw/>）；已实测点击任意按钮后音频解锁并启动 BGM。
- **2026-12-19 02:40Z 后续调整（智深）**：① 撤回「移除简单难度」，恢复 **EASY / NORMAL(默认) / HARD / HELL 四档**，默认普通 + 30s；② **狂暴连段内连续出刀无间隙**（上一刀收招结束立刻接下一刀起手，`startAt = 上一刀 endAt`；波间休息保留 650–1300ms×提速）；移除 `frenzy.burstGapMinMs/MaxMs` 与 `frenzy.minHitGapMs`；③ 为保证连段可解：抢攻成功后立即解除刺击动作的输入锁定（剩余动作仅表现），敌人被抢攻后的踉跄最多持续到下一刀起手（不压缩下一刀前摇）；自动玩家测试同步优化（竖劈前摇起手即抢攻、举盾允许命中前按下），四档难度 120s 全部可解。BGM 功能保留。
- **部署（02:42Z）**：gh-pages 已更新到 `348d09f` 版（`e8dcfa8`，线上 `assets/index-BEZQ4rn2.js`）；线上实测四档难度、默认普通+30s、狂暴连段内出刀间隔 0、BGM 正常。
- **仓库改名（2026-12-19）**：GitHub `kvker/main-daodun--acw` → `kvker/blade-bark--acw`，本地目录 `~/project/self/mine-daodun--acw` → `~/project/self/blade-bark--acw`；gh-pages 试玩链接变为 <https://kvker.github.io/blade-bark--acw/>（旧地址 404，Discord Activities URL 映射需同步改新地址，等智深通知）。
- **2026-12-19 03:20Z 两项优化（智深，两个独立 commit）**：① `b41a062` 去掉连续相同招式上限（移除 `enemy.maxSameInARow`；经典/狂暴每刀独立 50/50，可出现全刺击/全下劈，新增测试覆盖）；② `574623e` 按参考图重做我方刀盾狗模型（圆滚滚柴犬：暖棕背 + 奶油肚皮/脸颊，立耳，无衣物；鸢形金属盾 + 金边八角星徽 + 皮带握把盾背；乌木柄宽刃短刀 + 黄铜护手；新色板 `fur/furMid/furLight/furDark/earInner/shieldFace/shieldBack/gold`），姿态动画/格挡/刺击/受击/欢呼逻辑不变。抖音子工程同步 `f7d4650`。验证：typecheck、73 单测、e2e、e2e:platforms（线上）、抖音构建全过。
- **部署（03:20Z）**：gh-pages 已更新到 `574623e` 版（`0b5b97f`，线上 `assets/index-qTpB9hgw.js`，<https://kvker.github.io/blade-bark--acw/>）；对线上跑 e2e 全过。
- **2026-12-19 05:05Z 刀盾狗建模微调（`7cd2559`，智深反馈）**：尾巴改为屁股靠下的一小团毛球（不再是长尾）；耳朵改圆润的柴犬立耳（不再是尖锥猫耳）；去掉背部深色块，背毛与头部统一同一毛色（不再像背了贝壳）。抖音子工程同步。gh-pages 已更新（`09d2d65`，线上 `assets/index-BkmsD8z7.js`），对线上跑 e2e 全过。
- **2026-12-19 06:05Z 下劈手感调整（`121ae48`，智深反馈）**：① `enemy.chopWindupMs` 660 → **560**（与刺击前摇一致；各难度随倍率：简单 1120 / 普通 560 / 困难 420 / 地狱 280）；② 被抢攻后的受击/踉跄缩短：`counterStaggerMs` 320 → **200**，且改为从抢攻成功时刻起算；经典模式下被破解的下劈直接取消，踉跄结束后按原有休息间隔（`下一招 startAt - 被破解下劈 endAt`）尽快接下一招——引擎把后续时间线整体前移（保留每招前摇与间隔），反击后不再出现长空窗；狂暴模式保持「踉跄最多持续到下一刀起手、不压缩下一刀前摇」。验证：typecheck、74 单测、e2e（含线上）全过；gh-pages 已更新（`1313792`，线上 `assets/index-WkLCyZCa.js`）。
- **2026-12-19 06:35Z 竖劈改极快拔刀（`616647f`，智深反馈：前摇太长）**：`enemy.chopWindupMs` 560 → **260**（只保留「举起来」动作；各难度：简单 520 / 普通 260 / 困难 195 / 地狱 130ms），`enemy.chopRecoveryMs` 520 → **200**（收刀极快；简单 400 / 普通 200 / 困难 150 / 地狱 100ms）；敌人竖劈前摇动画举刀更快（raiseEnd chop 0.55），竖劈前摇音效时长压缩（chop 0.25/0.23/0.24×scale，WebAudio 与抖音离线 MP3 重新生成 windup_chop_*）。经典模式抢攻后空窗进一步缩短（下一招间隔 = 踉跄 200ms + 原休息间隔，原休息间隔因收招缩短而更小）；狂暴模式前摇仍受 minWindupMs 240ms 下限保护。验证：typecheck、74 单测、e2e（含线上）、shots 全过；gh-pages 已更新（`d308a0b`，线上 `assets/index-C_vpCDqr.js`）；抖音子工程重建通过。
- **2026-12-19 07:10Z 竖劈节奏与刺击对齐（`c018326`，智深更正）**：竖劈总时长保持与刺击一致——`enemy.chopWindupMs` 260 → **560**（举刀蓄力，与前摇同为动态延迟/快慢刀窗口），`enemy.chopRecoveryMs` 200 → **420**（劈下瞬发、收刀与刺击同长）；只改姿态/音效表现不改节奏时长（刺击=架刀→刺出→收刀，竖劈=举刀→劈下→收刀）。撤回 06:35Z 的 260/200 与压缩版前摇音（恢复原竖劈前摇音时长 0.6/0.55/0.58×scale，抖音 `windup_chop_*` 恢复原 MP3；`enemy.ts` raiseEnd 统一同刺击）；保留 06:05Z 的 200ms 抢攻踉跄 + 经典模式取消下劈后按原间隔尽快接下一招（收招 420 后间隔相应调整）。验证：typecheck、74 单测、e2e（含线上）、shots 全过；gh-pages 已更新（`2d4a585`，线上 `assets/index-DVgNfWZ3.js`）；抖音子工程重建通过。
- **2026-12-19 07:35Z BGM 健壮性修复（无 BGM 行为改动：`sfx.ts` / `main.ts` / `vite-env.d.ts` / `e2e.mjs`）**：针对智深反馈「BGM 好像没了」（线上 gh-pages 在 Chromium 实测 BGM 正常）做防御性加固：① `unlock()` 失败时完整清理 `musicTimer` / `ctx` / 各 gain（此前失败残留会让 BGM 永久不再启动而音效正常，并泄漏 interval / context）；② 手势内立刻 `ctx.resume()` + 静音 BufferSource 解锁 iOS Safari/WKWebView，`resumeContext()` 覆盖 `suspended` 与 `interrupted`；`resumeGame()` 与 `visibilitychange` 可见时恢复 context；③ `pumpMusic()` 后台节流后跳过错过的小节，避免一次补发大量节点；④ 单个 BGM 声部（`musicVoice` / `timpani`）异常隔离；⑤ e2e 新增「context running + 调度小节数 > 0」断言，`window.__daodun.getAudioState()` 暴露状态。另：`dist/`、`dist-ios`、`ios/App/App/public` 本地旧产物过期（早于 BGM / 竖劈节奏改动），发版前需重新构建。
- **iOS**：`ios/App/App.xcodeproj` 版本号改为 `MARKETING_VERSION = 1.1.0`、`CURRENT_PROJECT_VERSION = 2`，已用 `66359e3` 的 `dist-ios` 归档并 `altool` 上传 Build 2（Delivery UUID `7a2eb280-29ea-4033-8f56-f3c4be1e2571`），等 Apple 处理 VALID；提审等智深通知。

## 玩法更新记录（2026-12-20：新玩法「剑斗 SWORDPLAY」+ 菜单 GAME MODE 调整）

- **新玩法模式 SWORDPLAY（剑斗）**：菜单 GAME MODE 第三项（偏好存 `daodun-dog.mode = 'swordplay'`，单难度、不选时长、不接激励复活；结算最佳记录分桶 `swordplay-normal`；独立引擎 `src/game/swordplay.ts` `SwordplayEngine`，经典 / 狂暴时间线与引擎不受影响）。
  - **敌人 6 种招式 = 3 剑招 + 3 盾招，出招五五开**：每次先 50/50 抽剑招 / 盾招（`config.swordplay.bladeChance = 0.5`），再类内等概率抽方向。剑招（左手短刀，须从左侧键区起手）：左斜劈 `diagLeft` ↖、竖劈 `chop` ↑、右斜劈 `diagRight` ↗；盾招（右手盾牌，须从右侧键区起手）：刺击 `thrust` →、左下斜扫 `sweepLeft` ↙、右下斜扫 `sweepRight` ↘。前摇 560ms / 收招 420ms，间隔 650–1250ms；硬直 1800ms。
  - **化解 = 武器 + 方向都对**：屏幕左半（短刀键区）化解剑招、右半（盾牌键区）化解盾招，并朝 HUD 箭头方向滑动。判定三档（以命中帧为基准）：精准 `[hitAt-180ms, hitAt+60ms]` → 敌人硬直 1.8s；普通 `[hitAt-420ms, hitAt-180ms)` → 挡下但敌人收招 380ms；太早 / 方向错 / 用错一侧键区 → 空挥不化解，到命中帧掉 1 心。玩家 3 心，掉光失败；敌人 10 格血，打空获胜。HUD：敌人血条 + 心数、方向箭头 + 武器提示（`DAGGER · LEFT` / `SHIELD · RIGHT`）并高亮对应一侧键位、硬直提示 `×1 / STAGGER — 1 HIT!` + 剩余时间条。
  - **硬直只能攻击 1 次**：仅敌人硬直期间点击左键（短刀）/ 右键（盾击）才掉血，每次 1 格（`strikeDamage = 1`）；命中后硬直立即结束、敌人短收招（`postBlockRecoveryMs` 380ms）后按原间隔提前进入下一招；同一次硬直内再点无效（右键盾击同样只算 1 次）。
  - **命中表现（玩家出击 → 敌人受击）**：命中后快照清零被打断的招式（`enemy.attack = null`、`enemy.result = 'countered'`），敌人播受击后仰 + 被击退（不再延续被化解招式的出招姿态）；玩家左键短刀前刺 / 右键盾牌先蓄力再前撞；命中反馈为金色闪光 + 顿帧（盾击 0.05 / 短刀 0.034s）+ 敌人头顶 `+1` 飘字，不出现红屏 / 受击震动 / 掉心。
  - **菜单 GAME MODE 样式**：三个选项统一上下结构（标题在上、说明小字在下）——`CLASSIC / STANDARD RULES`、`FRENZY / 2:00 · COMBO RUSH`（新增 `modeFrenzySub`；标题改用 `modeFrenzyShort`）、`SWORDPLAY / NEW · PARRY & STRIKE`；三列等宽 `grid minmax(0,1fr)` + 流体字号 + 窄屏说明可折行（≤350px 宽缩到 40px 高保持单行），横屏矮屏也保持上下结构；`html, body` 设 `text-size-adjust: 100%` 关闭移动端系统字号放大（Android font boosting）。
  - **locales**：`locales/en.json` / `zh.json` 共 **105 键**（新增剑斗 HUD/规则/结算/武器提示与 `modeFrenzySub`，键一致；zh 同步）。
  - **验证**：`npm run typecheck`、`npm test`（9 文件 **94 项**，含 `swordplay.test.ts` 剑/盾五五开大样本、用错手掉心、硬直单次攻击/命中后招式清零等）、`npm run e2e`（经典/狂暴/剑斗全过，剑斗 19 项，含 390/360/320 三档 GAME MODE 布局断言）、`npm run build:web`、`npm run package:all`（9 平台 release zip 重打）、`npm run e2e:platforms`、`ios:sync` 全过；390×844 / 360×640 / 320×568 / 844×390 截图核对无溢出。
  - **分支 commits**（`feat/swordplay-mode`，已 fast-forward 合入 `main`）：`de67eb8` 阶段 1 模式 + HUD；`4bf0544` 阶段 1 文档/artifact；`873bce7` 3 剑 3 盾五五开 + 左右键区起手；`c3bbfbe` 硬直只能攻击 1 次 + HUD 简化；`754794d` 命中改为玩家出击→敌人受击；`d1b85cd` 菜单 GAME MODE 上下结构 + 溢出修复。设计/验收见 `artifacts/20261220__swordplay-mode`。
  - **发布**：见下方 2026-12-20 剑斗统一发布执行记录（gh-pages 根路径、9 平台 zip、iOS 1.2.0 / Build 5、各平台更新/提审由 @BBPublish负责人 执行；微信由 @BB小程序开发 同步）。

## 玩法更新记录（2026-12-20 晚：三模式统一难度+时长 / 剑斗 BOSS 血量档 + 不计时 / 硬直 25% / 回弹 25% / 暂停继续 / 两键居中）

本轮连续两批改动（智深 msg=8e056923 / 05354aa6 / 3aeeeeba / 4cfda48f / ae25e579 / 26035efe），由 @BB前端开发 实现并过独立子代理 review，@BB负责人 复核，智深 15:04Z 确认预览 OK 并批准发布（`#bladebark:#24` 的两键居中并入本轮）：

- **三模式统一「难度 + 第二行选择」**（`#17`）：经典 / 狂暴 / 剑斗菜单都显示并生效难度（EASY / NORMAL / HARD / HELL，默认 NORMAL）与第二行选择；切换模式保留选择。狂暴不再写死 2:00，按所选时长（30/60/120/300s）铺排时间线与提速（副标题 `COMBO RUSH` / 连段狂潮）。剑斗难度缩放节奏与判定窗口（`SWORDPLAY_TIMING_SCALE` / `SWORDPLAY_WINDOW_SCALE`：轻松 ×1.25/×2、普通 ×1、困难 ×0.75、地狱 ×0.5；gap 只缩不拉长）。
- **剑斗「时长」= BOSS 血量档，不计时至死方休**（`#19`）：菜单第二行在剑斗下直接叫 **BOSS HP / BOSS 血量**，四档显示 **10 / 20 / 40 / 100 滴血**（内部分桶映射 30/60/120/300s 档，默认 10 滴）；刀盾狗固定 3 滴血、1 硬直 1 击掉 1 格、无复活。**移除剑斗倒计时与超时判负**（无 `TIME'S UP`），打空 BOSS 血胜 / 3 心耗尽负（`defeat` 带受击原因）；HUD 只留 BOSS 血条（10 等分刻度）+ `当前 / 最大` + 3 心；结算第三格改 **`BLOOD DEALT` / 打掉血量**（如 `0 /100`），不再显示存活时间；最佳行标注血量档（如 `10 HP`），分桶键沿用 `swordplay-难度-时长s` 并兼容旧键 `swordplay-难度`；最佳记录改由 `src/game/best.ts`（`bestKey` / `readBestFor`，狂暴 `frenzy-难度-时长s`、经典 `难度-时长s`）分桶。时间线不再按 `roundDurationMs` 截断（200 招池），用尽时 `extendSwordplayTimeline` 续接补招（100 血不会没招）；`attackCount` 200 为初始池大小。
- **BOSS 命中回弹动画 25%**（`#20`）：玩家硬直攻击命中后敌人的受击后仰/击退视觉动画压到 recover 前 25%（普通约 95ms / 380ms，难度等比 119/95/71/48ms；`src/render/swordHitReact.ts` `SWORD_HIT_REACT_ANIM_SCALE = 0.25` + `EnemyView.hitReactWeight`），之后回中性待机；`postBlockRecoveryMs`（380）等玩法数值不变。
- **剑斗硬直窗口砍到 25%**（`#21`）：精准化解后等玩家出手的硬直 `staggerMs` 1800 → **450ms**（简单 563 / 普通 450 / 困难 338 / 地狱 225ms）；破绽 HUD（`STAGGER — 1 HIT!` ×1 + 倒计时条）同步缩短；硬直过期后点击无效；命中后仍立即结束硬直 → 380ms 短收招 → 下一招原间隔。地狱 225ms 对真人实操极难，按需求如实执行并记录。
- **三模式游戏内暂停 / 继续**（`#21`）：对局左上角暂停按钮（44px 安全区，仅倒计时/对局显示；不遮挡经典计时/分数 chip 与剑斗 BOSS 血条/心形，不与左右 1/4 键位重叠，点击不误判剑斗滑动）；暂停冻结引擎与音效；遮罩明确按钮 **继续守夜 / RESUME**（主）、**重新开始 / RESTART**（直接重开、不走插屏广告）、**回主菜单 / MAIN MENU**（点背景不再恢复）；**继续先播 1.5s 3-2-1 准备倒计时**（三模式一致，期间引擎/计时/出招与全部操作输入冻结，不预输入免费架招/格挡；开局倒计时中暂停→继续数字逐帧一致）；键盘 `P` 暂停/继续、`Esc` 暂停与暂停时继续；自动暂停（visibilitychange/失焦/`onPause`）照旧，玩家主动暂停切后台保持暂停；`adPlaying` 时不能暂停、暂停中不触发广告/复活；`#app overflow: clip` 防止新增按钮后被焦点滚动偏移。
- **STRIKE / BLOCK 两键统一居中左右 1/4**（`#24`）：经典 / 狂暴 / 剑斗的底部两键中心统一在屏幕 **25% / 75%**（`left: 25% / 75%` + `translateX(-50%)`，剑斗键位略大略高）；`.is-pressed` 与点按脉冲关键帧带居中位移不跳位；390/360/320 与 844×390 横屏不溢出。
- **locales**：`locales/en.json` / `zh.json` 共 **112 键**（新增 `bestKey` 相关无需文案；新增 `durationLabelSwordplay` / `hpUnit` / `resultBloodDealt` / `pauseResume` / `pauseRestart` / `pauseAria`，改 `roundRuleSwordplay` / `pauseHint`，删 `swordTimeout*`），en/zh 键集合一致。
- **验证**：`npm run typecheck` 0 error；`npm test` 11 文件 **141 项**全过（含四档血量档、不计时 45s 不判负、3 心耗尽负、extend 续接、硬直四难度 563/450/338/225 与过期点击无效、受击动画权重 25%、bestKey 分桶）；`npm run e2e` **165 项 ✓ / 0 失败**（三模式菜单 BOSS 血量四档、HUD 无倒计时、久等不超时、心耗尽负、100 HP HUD/结算、暂停按钮 9 组布局、暂停冻结/继续 3-2-1/预输入无效/键盘/重开/回菜单、硬直 450ms 破绽 HUD 与过期无效、三模式两键中心 25%/75%）；`build:web` `index-DQ0Ys0uA.js` 727.13 kB / `style-DpEOXhmN.css` 37.32 kB；自动对局 50 种子 × 4 难度 × 4 血量档 **200/200 胜**（100 血最坏 212.75 / 189.36 / 141.21 / 93.49s，10 血 30s 档最坏 21.52 / 19.26 / 14.68 / 10.13s 仍 <30s）；截图 `tmp/mode-shots/`、`tmp/sword-hp-shots/`、`tmp/hit-react-frames/`、`tmp/pause-stagger-shots/`、`tmp/pads-shots/`。
- **分支 commits**（`feat/modes-difficulty-duration` → ff `main`）：`ef652a0` / `d2bf6be` / `467401a` / `213a343`（#17 三模式难度+时长 + 归档）；`791da68`（微信同步 #17）；`bc5e36c` / `895ca86` / `ebcddd4`（#19 血量档不计时）；`b76fd8b`（微信同步 #19）；`8af89e5` / `3969fa2` / `f8f15e7`（#20 回弹 25%）；`6b2dcbd`（微信同步 #20）；`c5ac2a8` / `d5cfb42` / `e10b0b9`（3-2-1 预输入与数字修复）/ `3e23b60` / `ef7198c`（微信同步 #21）/ `52c731e`（#21 复审 PASS + 归档）；`828e072`（#24 两键居中）；`ada05b2`（微信同步 #24）；其后为本记录 + iOS 1.3.0/Build 6 记录提交。设计/验收见 `artifacts/_archived/20261220__modes-difficulty-duration`、`20261220__swordplay-hp-duration-no-timer`、`20261220__pause-and-stagger-shorten`、`20261220__pads-quarter-layout`。
- **微信侧**（@BB小程序开发）：`791da68`（三模式难度+时长）→ `b76fd8b`（剑斗 BOSS 血量档/不计时）→ `6b2dcbd`（回弹 25%）→ `ef7198c`（硬直 450 + 三模式暂停/继续）→ **`ada05b2`（两键居中 25%/75%，最终微信包）**；`projects/wechat-minigame/dist` 重建（整包约 1.47 MB），待 @BBPublish负责人 上传/顶掉在审版本。
- **本轮发布交付**（@BB前端开发 → @BBPublish负责人，`#bladebark:#22`）：`main` 最终源见交付消息；9 平台 release zip 23:20 CST 重打（crazygames `index-BmKdisxa.js` / facebook `index-CPFJcvt3.js` / gamedistribution `index-DAeSs-GL.js` / gamemonetize `index-sg_YuBnb.js` / itch `index-DQ0Ys0uA.js` / playable `index-fKPQrFX9.js` / poki `index-FhhXIuNf.js` / taptap `index-BAtoiBAR.js` / y8 `index-B35ZcOl2.js`，CSS `style-DpEOXhmN.css`）；`e2e:platforms` 全过；iOS **1.3.0 / Build 6**（archive `BladeBark-1.3.0-b6.xcarchive` / `export-b6/App.ipa` 7,149,629 B，Delivery UUID `0c77511e-2fb8-4c27-89c1-ba6d505b4dc3`，替换在审的 1.2.0 Build 5）。平台状态表与各平台执行结果由 @BBPublish负责人 更新。

## 代码与构建

```bash
npm run test                # 单测（含插屏频率控制）
npm run typecheck
npm run package:youtube     # release/daodun-dog-playable.zip（YouTube Playables SDK 在游戏代码前）
npm run package:facebook    # release/daodun-dog-facebook.zip（fbinstant.8.0.js + 根目录 fbapp-config.json）
npm run package:crazygames  # release/daodun-dog-crazygames.zip（crazygames-sdk-v3.js）
npm run package:poki        # release/daodun-dog-poki.zip（poki-sdk.js）
npm run package:itch        # release/daodun-dog-itch.zip（无平台 SDK，HTML5 可直接上传）
npm run package:all         # 依次构建并打包全部 9 个平台（youtube / facebook / crazygames / poki / itch / taptap / y8 / gamemonetize / gamedistribution）
npm run package:gamedistribution # 只打包 release/daodun-dog-gamedistribution.zip（GD_OPTIONS + GameDistribution SDK）
npm run e2e:platforms       # mock SDK 校验全部平台构建的生命周期 / 游戏事件 / 广告（含 Y8 / GameMonetize / GameDistribution；需先 package:all）
node scripts/crazygames-video.mjs  # 生成 CrazyGames 预览视频 16:9 与 2:3（需先 build:itch）

# 抖音小站（独立子工程，不触碰上面任何现有平台构建链）
cd douyin && npm run build          # 输出到 ../dist-douyin/（独立 three@0.160.1，详见 douyin/README.md）
cd douyin && npm run generate:audio # 重新离线生成包内 44.1kHz MP3（通常无需执行）
```

## 多平台适配说明

- **CrazyGames**（`GAME_PLATFORM=crazygames`）：SDK `https://sdk.crazygames.com/crazygames-sdk-v3.js`；初始化 `CrazyGames.SDK.init()`（2.5 秒超时兜底）；菜单就绪调用 `loadingStop()`；每局开始/暂停/结算/回菜单上报 `gameplayStart()` / `gameplayStop()`（去重）；结算后每 2 局请求 `ad.requestAd('midgame')`（无库存/adblock/冷却/Basic Launch `adsDisabled` 均静默降级，最长 45 秒兜底）；监听 `game.settings.muteAudio` 并响应设置变更；非 CrazyGames 域名自动 disabled 不阻塞。
- **Poki**（`GAME_PLATFORM=poki`）：SDK `https://game-cdn.poki.com/scripts/v2/poki-sdk.js`；`PokiSDK.init()`（失败如 adblock 仍继续）；菜单就绪调用 `gameLoadingFinished()`；每局开始/恢复 `gameplayStart()`，暂停/结算/回菜单 `gameplayStop()`（严格去重）；已完成至少一局后再次开始对局前调用 `commercialBreak()`（60 秒兜底）；非 Poki 环境不影响游戏。
- **itch.io**（`GAME_PLATFORM=web` 构建到 `dist-itch`）：不加载任何平台 SDK，无广告调用，纯静态 HTML5 包。
- 原有 YouTube / Facebook 逻辑不变；平台 SDK 互斥注入，打包脚本逐个校验。

- 平台选择：`GAME_PLATFORM=youtube|facebook|web`，默认 `youtube`；`index.html` 用 `<!--PLATFORM_SDK-->` 占位，由 `vite.config.ts` 按平台注入唯一对应 SDK，互不加载对方脚本。
- Facebook 广告位 ID 从 `my-ai-config/aksk/daodun-dog.jsonc` 的 `FACEBOOK_INTERSTITIAL_PLACEMENT_ID` 读取（环境变量 `FB_INTERSTITIAL_PLACEMENT_ID` 可覆盖）；为空时自动不请求广告、不影响游戏。修改 jsonc 后需重跑 `npm run package:facebook`。
- 插屏策略：每结算 2 局请求一次，最短间隔 30 秒（`src/platform/ads.ts`）；失败/无库存/非宿主环境静默跳过。YouTube 用 `ytgame.ads.requestInterstitialAd()`；Facebook 用 `FBInstant.getInterstitialAdAsync(id)` + `loadAsync()` + `showAsync()`。当前未接入激励视频 UI。
- 本地预览：`npm run preview`（YouTube 构建，127.0.0.1:4173）；Facebook 构建可 `npx vite preview --outDir dist-facebook --port 4174`，非 Facebook 环境自动 2 秒超时兜底为普通网页模式。

## 素材与文案

- 门户文案、年龄分级/隐私问卷草稿、素材尺寸映射：`store/listing.md`。
- 图标与主视觉：`store/icon-1024.png`、`store/keyart-16x9.png`、`store/keyart-9x16.png`（gpt-image-2 生成，原图在 `store/raw/`）。
- 实机封面/截图：`store/cover-*.png`、`store/gameplay-*.png`（`scripts/store-shots.mjs` 真实运行截屏）。

## 隐私与条款站点

源码在 `../privacy-site/`，本地预览：`cd ../privacy-site && python3 -m http.server 8912`。

已上线（2026-12-15）：公开仓库 `kvker/daodun-dog-pages` 已创建并推送 `projects/privacy-site/` 内容，GitHub Pages 已启用（`main` / root，状态 built）。URL：

- `https://kvker.github.io/daodun-dog-pages/privacy.html`
- `https://kvker.github.io/daodun-dog-pages/terms.html`
- `https://kvker.github.io/daodun-dog-pages/data-deletion.html`

## 门户公开信息

记录在 `my-ai-config/aksk/daodun-dog.jsonc`；拿到以下 ID 后回填并重跑对应打包：

1. `FACEBOOK_APP_ID`（Meta 开发者后台 → App Settings → Basic）
2. `FACEBOOK_INTERSTITIAL_PLACEMENT_ID`（Instant Games 变现 → 广告位）
3. YouTube Playables 门户里创建游戏后补充 `YOUTUBE_PLAYABLES_GAME_ID`、`YOUTUBE_CHANNEL_ID` 等。

## 需要用户登录/授权完成的步骤

### YouTube Playables

> **2026-12-16 盘点（ego lite）**：`https://www.youtube.com/playables_portal` 已登录频道「污斑兔」（UC9Ng-bB-oNNcvMC4_QYTo_A），但页面显示 **Unauthorized — Your channel is not authorized to use the Playables Developer Portal**；账号切换器里只有这一个账号。门户提供 waitlist 申请表。阻塞点：频道尚无 Playables Developer Portal 权限，尚未能创建游戏或上传 `daodun-dog-playable.zip`。用户指示：先不管 YouTube，等待审核/权限结果。

1. 扫码登录 <https://www.youtube.com/playables_portal>（微信注册的账号；上传时需现场扫码）。
2. Add a new game → Details：上传 `release/daodun-dog-playable.zip`，入口 `index.html`。
3. 填写标题/描述/分类/开发者/发行商（直接用 `store/listing.md`），语言 English。
4. 上传缩略图与截图：按门户要求的横竖比例从 `store/` 选择（16:9 1920×1080、9:16 1080×1920、1:1 1080×1080 已备好）。
5. 广告设置：pre-roll 必开；interstitial 保持开启（游戏已调用 `requestInterstitialAd`）；rewarded 可关闭（当前未使用激励视频）。
6. Test：用门户的预览链接与 Playables Test Suite 在桌面、移动网页、Android、iOS 上过一遍。
7. Age rating：IARC 问卷按 `store/listing.md` 草稿填写，联系邮箱 `zweizhao@foxmail.com`。
8. Review & publish：提交审核，通过后 Publish。

### Facebook Instant Games

1. Meta 开发者后台创建/选择 Gaming 应用，添加 **Instant Games** 产品；完成企业验证。
2. 把 App ID / App Secret 填进 `aksk/daodun-dog.jsonc`；在 Instant Games 变现（Audience Network）创建插屏广告位，把 Placement ID 填进 `FACEBOOK_INTERSTITIAL_PLACEMENT_ID`。
   - 注意：用 App ID + App Secret 走 `oauth/access_token?grant_type=client_credentials` 能拿到 `GG|` 前缀 token（已实测 200），但用它调 bundle 上传会返回 `403 User must be admin or developer of the app`；上传 bundle 仍需网页托管的 **资产上传访问令牌**（`FACEBOOK_UPLOAD_ACCESS_TOKEN`）或 Meta Business Suite 系统用户 token。
3. 本机执行 `npm run package:facebook`（会自动读取 jsonc 里的广告位 ID）。
4. 上传：`release/daodun-dog-facebook.zip` 已通过 Graph API 上传为版本 1（bundle_instance_id `41033174356295914`，2026-12-15）并 push-to-test；该版本构建时未配置插屏广告位，回填 Placement ID 并重新打包后需上传版本 2 再 push-to-test。也可在 App Dashboard → Instant Games Web Hosting（网页托管）点「上传版本」手动上传。测试用测试账号在桌面与手机 Facebook App 验证。
5. 填写应用隐私政策 URL、服务条款 URL、数据删除说明（隐私政策中已包含说明）、IARC 年龄分级、广告与数据申报。
6. 通过审核后 Push to Production（推送前注意 jsonc 中的 App ID / Placement ID 已回填）。

### itch.io（已发布 1.0.0，已验证可玩）

1. 页面已创建：<https://zweizhao.itch.io/blade-bark>（slug `blade-bark`）。
2. 已用 `butler push dist-itch zweizhao/blade-bark:html5 --userversion 1.0.0` 上传，build `#2719558` 已处理完成；`ITCH_API_KEY` 已转存到 `aksk/daodun-dog.jsonc`。
3. 页面已由用户发布：标题 `Blade & Bark by Wubantu`，公开页含 browser-playable iframe `https://html-classic.itch.zone/html/21448920-2719558/index.html`（对应 html5 频道 build `#2719558` / version `1.0.0`），已验证页面公开可访问。
4. 本机自动请求会被 Cloudflare 挑战（403 Just a moment），验证时通过 reader 获取页面 HTML 确认 iframe 与描述存在。

### CrazyGames（已提交审核）

- 2026-12-15 通过门户提交：游戏 ID `231889`，状态 **AWAITING REVIEW**，Basic Launch，分类 Action，build `cfff05ff-9375-480a-b79e-c10aa0c87600`（version 1）。
- 2026-12-15 更新：上传修复版 build `6207a41f-c94a-48e4-9b7d-6e10145e0953`，通过门户 QA 工具并提交 update；页面提示已收到更新（审核最多 48 小时）。
- 已填写标题 `Blade & Bark`、HTML5、无进度存档、支持移动端（BOTH 方向）、支持 SDK 静音、Description/Controls、5 个标签、工具 DeepSeek、三张封面与两段预览视频；QA 检查已通过（Mute audio support / Loading Stop / Gameplay Start / Gameplay Stop）。
- 等待 CrazyGames 团队审核结果；Basic Launch 阶段广告由平台关闭。
- 2026-12-16 复核（ego lite）：仍为 **AWAITING REVIEW**，Basic Launch，Game ID `231889`；builds `cfff05ff-9375-480a-b79e-c10aa0c87600` 与 `6207a41f-c94a-48e4-9b7d-6e10145e0953` 均为 Submitted。

### TapTap H5（已上线）

- 开发者：污斑兔（developer ID `259753`）；游戏草稿：`Blade & Bark`（app ID `1165451`，类型 action，package_type h5，is_level false）。
- H5 包：`release/daodun-dog-taptap.zip`（根目录唯一 `blade-and-bark/`，`index.html` 在文件夹第一层）；已 `upload-h5-package --screen-orientation 0` 上传并绑定主包位（h5VersionId `834357`，h5PackageId `310050`）。
- 素材：`store/taptap/`（icon-1024、4 张 1920×1080 截图、cover-1920x1080）已上传并写入草稿（assetId 1409975–1409980）；简介/图标/截图/16:9 宣传图/首页推荐素材类型/推荐语/开发者的话已保存。
- 多语言：文本配置迁到 `locales/en.json` / `locales/zh.json`，构建时按 `GAME_LOCALE`（或 TapTap 默认 `zh`）输出 `dist/i18n.json`，运行期 `loadLocaleConfig()` 读取；非游戏内切换。
- 已用 `GAME_LOCALE=zh` 重新构建 TapTap 包并生成中文截图（`store/taptap/zh/`，assetId 1410123–1410129），已覆盖 TapTap 草稿截图；`app +readiness --with-precheck` 现在 precheck=completed、preaudit=passed、can_submit=true。
- 2026-12-15 已补：适龄分级 12+、AI 接入声明（不提供 AIGC 服务，audit 522995）、隐私声明（不处理个人信息，audit 34397）、实机录屏 videoId 6253979；Android=4 / iOS=0 正式上线；prepare-review-snapshot / precheck（preaudit passed）/ submit-review 成功：版本 `V-20261215`，audit_id `1494239`，status `reviewing`（审核中）；隐私声明审核中。
- 常用命令：`taptap-cli app analyze-status --dev-id 259753 --app-id 1165451`；`taptap-cli app +readiness --dev-id 259753 --app-id 1165451 --with-precheck`。
- **2026-12-15 更新：已审核通过并上线（用户确认）。**
- 2026-12-16：本机 `taptap-cli` 未登录（需浏览器授权重新 login 才能用 CLI 查询）；线上状态以用户确认上线为准。
- **2026-12-17 复核：`taptap-cli` 当前已登录可用（Bearer 有效）；`overview` 显示污斑兔 / Blade & Bark 状态「已上线」。**

#### TapTap H5 广告变现（激励视频，已开通；激励视频版 V-20261218 已上线）

- **官方路径（H5 小游戏）**：TapTap 小游戏广告变现由 Dirichlet 聚合体系提供支持，但 **H5 小游戏走 TapTap 开发者中心自助开通**「激励视频」——无需 `adUnitId`、无需单独去 Dirichlet 媒体平台开户/建广告位，也**不接入 TapADN 原生 SDK**（那是 Android/iOS 原生及 Unity/Cocos/Laya/Egret 小游戏路径）。H5 当前**仅支持激励视频**，Banner/插屏/原生模板暂不支持；宿主会在页面加载阶段自动注入全局 `tap` 对象，无需外链 SDK。
- **开通记录（2026-12-18）**：收款信息审核通过、激励计划已生效、小游戏备案通过（filing 43074，包 V834515，期间因「名称不能全英文」被驳回过一次，商店改名「刀盾狗 · 暗夜拼刀」后重新提交通过）；运营方已点「开通广告变现」并签署《创意工坊内容运营协议》。`taptap-cli game-service ad-config get --dev-id 259753 --app-id 1165451` 返回 `status: active`，广告位 `1065044`（横屏，当前选用）/ `1065042`（竖屏）。
- **商店改名**：TapTap 商店名由 `Blade & Bark` 改为中文名「刀盾狗 · 暗夜拼刀」（游戏内 logo 同名），2026-12-17 改名审核通过，线上版本 `V-20261217`。
- **代码接入（已完成，本地）**：
  - `src/platform/taptap.ts`：封装 `tap.createRewardedVideoAd({ orientation })`（H5 不传 `adUnitId`，横屏 `landscape`；全局单例复用）；首次 `show()` 失败时 `load()` 后重试一次；`onClose` 的 `isEnded === true` 才发奖；报错/无填充/中途关闭/超时一律返回 false 不阻塞游戏；错误码兼容 Android/PC 数字与 iOS 字符串（`Number(err.errCode ?? err.errno)`）。
  - `GAME_PLATFORM=taptap` 现为独立构建目标（`vite.config.ts` / `build-platform.mjs` / `adapter.ts`），不再映射为 `web`；不注入任何外链 SDK。
  - 游戏内激励场景：失败结算页新增玩家主动点击的「观看视频复活」按钮（`src/main.ts` `requestRevive` + 引擎 `reviveFromDefeat()`，保留已坚持时间与得分，**单局仅一次**）；仅当运行在 TapTap 宿主且 `tap.createRewardedVideoAd` 可用时显示，普通浏览器/其他平台构建自动隐藏；中途关闭不发奖并提示可重试。
  - 测试：`npm run typecheck`、`npm test`（46 条，含 TapTap 错误码/发奖判定/load 重试与引擎复活单测）通过；`npm run package:all` 8 平台打包通过；`npm run e2e:platforms` 新增 mock TapTap 宿主 E2E（无 `tap` 降级、中途关闭不发奖、完整观看复活、单局一次、新局重置）且全部平台检查通过。
- **上传与提审（2026-12-18 已完成）**：
  - `npm run package:taptap` 重打 `release/daodun-dog-taptap.zip`（177.9 KiB，`blade-and-bark/` 结构）；
  - `taptap-cli upload-h5-package release/daodun-dog-taptap.zip --dev-id 259753 --app-id 1165451 --screen-orientation 0` → 新 H5 包 **877277**；
  - `select-package` 将主包位由旧包 834515 改为 877277（绑定到草稿 `V-20261218`，version_id `1518258`）；
  - `prepare-review-snapshot` → `precheck-review`：阻塞项无、`preaudit_status=passed`、无风险提示；`submit-review`（沿用草稿「立即上线」）成功：审核单号 `1518258`，状态 **审核中（reviewing）**。
- **审核通过与上线（2026-12-18 14:00Z）**：`@H5游戏运营` 读回 `list-versions`：`V-20261218` = 已上线；`get-mini-app-info` 线上版本 `V-20261218`（version_id `1518258`）、H5 包 `877277`（含 TapTap 激励视频 + 复活按钮），商店名「刀盾狗 · 暗夜拼刀」。Raft 任务 `dm:@H5游戏运营:#2` 已关闭 Done，Artifact `20261216__taptap-h5-rewarded-ad` 已归档。
- **后续**：需要真机验证时按 `877277` / `V-20261218` 在 TapTap 宿主内验证激励视频加载/发奖/中途关闭不阻塞，并观察广告数据与结算。
- **TapTap 客户端缓存（2026-12-20 智深确认）**：TapTap 客户端会缓存小游戏 H5 包，发新版本后客户端进入仍可能显示旧版；解决办法是在拉起的游戏中点**右上角「重新加载游戏」**即可更新（**杀掉 TapTap App 重启无效**）。详情页「更新信息」为空是因为未配置运营位，顶部实机画面/截图/简介是商店静态素材，发版不会自动替换（线上包以 `get-mini-app-info` / CDN 实测为准：V-20261219-2 的 `index-DsvUVwwD.js` 与最终包逐字节一致）。

### Poki（已提交初始表单，等待审核联系）

- 2026-12-15 已通过浏览器在 <https://developers.poki.com/guide/share> 提交「Share your game」表单（提交成功页：Thank you, we received your game submission）。
  - 填写：Full name `Yue Zhao`、Email `zweizhao@foxmail.com`、Company/studio `Wubantu Studio`、Registered company Yes / `Sole Proprietorship (个体工商户)`、Country China、Team size Just me、Platforms released before `Web / browser`、Engine `ThreeJS`、Playable browser build 链接 `https://html-classic.itch.zone/html/21448920-2719558/index.html`（itch 发布的可玩构建）、3 张实机截图（gameplay-chop-16x9 / gameplay-block-9x16 / gameplay-victory-16x9）、released elsewhere Yes（`itch.io: https://zweizhao.itch.io/blade-bark`）。
  - 表单页提示：该提交**不会直接解锁 Poki for Developers 账号/上传后台**，Poki 会审核游戏并再联系；当前状态记在 `aksk/daodun-dog.jsonc` 的 `POKI_UPLOAD_STATUS`。
- 后续（收到 Poki 回复/开通后）：执行 `npx @poki/cli auth login`（开发者本人）→ 用 Poki CLI 初始化/上传 `release/daodun-dog-poki.zip` 或 `dist-poki/`，配 `store/poki-thumbnail-1024.png`，并用 Poki Inspector 检查；Poki 审核为人工筛选（Player Fit Test → Web Fit Test → 最终审核）。


### Y8（已提交审核）

- 2026-12-15 已在 Y8 Developer Portal 创建游戏 `Blade & Bark`（slug `blade_bark`），Studio `Wubantu`，凭据 App ID `6b20e2c533ce685217b29b0f` / Game ID `301277` 已写入 `aksk/daodun-dog.jsonc`。
- 2026-12-15 更新：上传 **Build 002 / Development Version 1.0.1**（修复异步 SDK 初始化竞态等），撤回 Build 001 并重新提交审核（In review，页面提示最长 10 天）。
- 构建：`npm run package:y8` 输出 `release/daodun-dog-y8.zip`（head 引入 `https://cdn.y8.com/minimal-sdk/2-0/y8.min.js`，初始化时注入 App ID / Game ID；失去焦点、切换标签、blur 暂停并静音；结算后每 2 局请求 `showAd({type:'next'})`，暂停/恢复在 `beforeAd`/`afterAd` 回调执行，跳过广告不受影响）。
- 素材：`store/y8/`（standard 760×570、widescreen 1280×720、promo landscape/portrait/gamecard 与 `gameplay-16x9.mp4` 连续实机视频 17.4 秒）；已上传全部媒体并保存。
- 门户填写：Basic Info（英文描述、操作说明、Desktop + Mobile Android & iOS、AI 声明：AI 辅助开发 + AI 生成素材已勾选）；Build 001 / Development Version 1.0.0 已添加并 **Request Review 已提交**，当前状态 **In review**（页面提示最长 10 天）。
- 状态记录：`aksk/daodun-dog.jsonc` 的 `Y8_UPLOAD_STATUS` / `Y8_BUILD_ID` / `Y8_REVIEW_STATUS`。
- 2026-12-16 复核（ego lite）：`Blade & Bark` / `blade_bark` 状态 **In review**（同账号下另一游戏 Heart Valley 为 Withdrawn）。


### GameMonetize（已上线）

- 2026-12-15 在 GameMonetize 开发者后台创建游戏 `Blade & Bark`（站点 ID 97100，Game ID `he9vo59r0wtf8bxapnj5u47h7fcpovn5`），凭据写入 `aksk/daodun-dog.jsonc`。
- 构建：`npm run package:gamemonetize` 输出 `release/daodun-dog-gamemonetize.zip`；`index.html` 注入 `window.SDK_OPTIONS = { gameId, onEvent }` 与 `https://api.gamemonetize.com/sdk.js`；收到 `SDK_GAME_PAUSE` 暂停并静音、`SDK_GAME_START` 恢复；结算后每 2 局调用 `sdk.showBanner()`，失败静默降级。
- 素材：`store/gamemonetize/image-512x384.jpg`、`image-512x512.jpg`、`image-512x340.jpg`；上传的 zip 已在 GameMonetize 域名提供（`https://html5.gamemonetize.co/he9vo59r0wtf8bxapnj5u47h7fcpovn5/`）。
- 后台填写：分类 3D / Action / Arcade，标签 1 Player / 3D / Action / Arcade / Casual / Skill / Sword / Timing / Vampire，移动端勾选，英文描述与操作说明已保存；通过「Verify Game」在 iframe 中看完一次广告完成 SDK 验证，已点击 **Request activation**（页面显示 Cancel review，审核中）。
- 2026-12-15 更新：用修复版 `release/daodun-dog-gamemonetize.zip` 覆盖上传（线上 `assets/index-DWfHklxC.js` 已核验）。
- 2026-12-15 已发布上线（用户确认）；线上包已接入 GameMonetize SDK 广告：`sdk.showBanner()`（结算后每 2 局/≥30s）、`SDK_GAME_PAUSE/START` 暂停恢复与 35s 兜底。
- 2026-12-16 复核（ego lite）：后台开发者 → My Games 显示 `Blade & Bark`（15.12.2026）状态 **APPROVED**；线上入口 `https://html5.gamemonetize.co/he9vo59r0wtf8bxapnj5u47h7fcpovn5/` 返回 200。
- 2026-12-16 复查收益（开发者后台 → Reports）：12-15 游玩 33 次、12-16 游玩 19 次，Ad Impressions 均为 0，余额 $0（行内显示 $0.01 但汇总与 Payments 余额均为 $0）；Payment settings 收款资料未填（PayPal/USDT 为空，仅选了国家）。付款规则：NET 25、最低 $30、PayPal 或 USDT ERC20。公开游戏页 https://gamemonetize.com/blade-bark-game 。
- **2026-12-20 更新策略（GameMonetize 客服邮件确认）**：已通过审核的游戏出于安全原因**不做更新**（"for security games approved we not update, only if not working anymore, create new games and submit"）。后续每次发版更新一律**新建游戏重新提交**（旧条目保持旧包，不替换）；发版流程＝后台新建一条游戏提交最终 `release/daodun-dog-gamemonetize.zip` → 审核 → 新游戏上线。v1.1.0 新游戏提交由 @BBPublish负责人 操作，新 Game ID/链接回填此处。
- **2026-12-20 00:40 CST（12-19 16:40Z）v1.1.0 新游戏已提交**：新建条目 **`Blade & Bark: Night Vigil`**（同名会报 "This name has already been used"，故用副标题名；站点 ID `98674`，Game ID `dakd1hqml9qeiwdfsmmjuwp89g5pfwks`，编辑页 `editgame.php?id=98674`）。
  - 构建：用 `GM_GAME_ID=dakd1hqml9qeiwdfsmmjuwp89g5pfwks node scripts/build-platform.mjs gamemonetize && node scripts/package.mjs --platform=gamemonetize` 重打 `release/daodun-dog-gamemonetize.zip`（195,154 B；`SDK_OPTIONS.gameId` = 新 Game ID；bundle `assets/index-Ce-uJ75y.js`，即最终源 `4de8d5f` 的 v1.1.0）。`my-ai-config/aksk/daodun-dog.jsonc` 的 `GAMEMONETIZE_*` 已指向新条目（旧条目存为 `GAMEMONETIZE_LEGACY_*`，commit `b8048d5`）。
  - 资料：分类 3D/Action/Arcade；标签 1 Player/3D/Action/Arcade/Casual/Skill/Sword/Timing/Vampire；简介与操作说明按 v1.1.0 更新（点按举盾 + FRENZY 2:00 + 四档难度）；3 张图 `store/gamemonetize/` 换成 v1.1.0 新画面（512×384 战斗、512×512 新菜单、512×340 keyart）。
  - 上传与验证：zip 已上传（`https://html5.gamemonetize.com/dakd1hqml9qeiwdfsmmjuwp89g5pfwks/` 200，线上即新包）；Verify Game iframe 内临时停用 Adblock Plus → 点调试面板 `showBanner()` 完整看完广告 → 关 modal；恢复 ABP；点 Request activation → My Games 状态 **IN REVIEW**（19.12.2026）。


### GameDistribution（已提审：In Review，SDK 已激活）

- 2026-12-15：开发者账号审核中，尚未创建游戏、未接入 SDK、未上传包体。
- 2026-12-18：账号通过，智深交给 BBPublish负责人 接手发布；GD 后台条目已建（游戏记录 ID `82793`，gameId `e4668c1945f3408d83771ca7531e9fa8`，EDIT 已存：HTML5/Javascript、640×1280、Portrait、Agility、英文、No Blood/HTTPS Ready），`GAMEDISTRIBUTION_GAME_ID` 已写入 `aksk/daodun-dog.jsonc`。我新增 `gamedistribution` 构建目标并接入 GD SDK，出包 `release/daodun-dog-gamedistribution.zip`（177.9 KiB，zip 根目录即 `index.html`，不含隐藏文件）。
- 构建：`npm run package:gamedistribution`（`GAME_PLATFORM=gamedistribution` → `dist-gamedistribution/`，默认英文）；gameId 优先取 env `GD_GAME_ID`，其次 `GAMEDISTRIBUTION_GAME_ID`，最后回退常量。`index.html` `<head>` 注入 `window.GD_OPTIONS={gameId,onEvent}`（onEvent 转发为 `gd-sdk-event`）与 `<script src="https://html5.api.gamedistribution.com/main.min.js" id="gamedistribution-jssdk" async>`（只加载一次）。
- 行为：`SDK_GAME_PAUSE` 暂停+静音、`SDK_GAME_START` 恢复（35s 兜底；GDPR 事件忽略）；pre-roll 在首次从菜单点「开始守夜」时调用 `gdsdk.showAd()`；mid-roll 在结算页点「再来一局 / 回主菜单」时调用 `gdsdk.showAd()`（不再于结算页自动弹插屏，GD 自己控频）；失败结算页「WATCH AD TO REVIVE」在 GD 构建显示，点它调用 `gdsdk.showAd('rewarded')`，仅收到 `SDK_REWARDED_WATCH_COMPLETE` 才发奖复活（中途关闭/失败不发奖，单局一次）。无 `gdsdk`/广告拦截/无填充时静默降级，不阻塞游戏。
- 验证：`npm run typecheck`、`npm test`（54 条，新增 `src/platform/gamedistribution.test.ts` 8 条）、`npm run package:all`（9 平台）、`npm run e2e:platforms`（新增 mock gdsdk：pre-roll 一次、结算不自动插屏、再来一局/回主菜单 mid-roll、宿主暂停/恢复、激励中途不发奖/完整观看复活/单局一次）全部通过。
- 2026-12-19 发布操作（BBPublish负责人）：
  - 素材 5 张 JPG 已传（`store/gamedistribution/gd-512x384.jpg / gd-512x512.jpg / gd-200x120.jpg / gd-1280x720.jpg / gd-1280x550.jpg`，由 cover-16x9 / cover-1x1 裁切，commit `5cc1035`）；EDIT 补了 Intended Target Audience=Male、Age Group=Young Adults (18-25)（提审校验强制要求各至少 1 项）、Preferred mode of play=Portrait。
  - zip 已上传（Uploaded: daodun-dog-gamedistribution.zip；Revision `https://revision.gamedistribution.com/e4668c1945f3408d83771ca7531e9fa8/` 200）。
  - ⚠️ ego lite 里装了 Adblock Plus，会拦 GD 广告（SDK 遥测 adBlocker:true / showAd 返回 success:false）→ 用 chrome://extensions 的 `chrome.management.setEnabled(..., false)` 临时停用 ABP，在 GD iframe 测试页点「BEGIN THE VIGIL」触发 pre-roll，完整看完 10 秒假广告（dpv video Linear Redirect）后 **SDK: No → Yes**，失败页点「WATCH AD TO REVIVE」触发 rewarded 假广告 → GD 提示 rewarded 集成成功、Rewarded Ads 自动勾选；测完已把 ABP 重新启用。
  - 2026-12-19 02:08Z：Request Activation（Version 1.0.0 + 英文 changelog）→ 确认激活 → **Status: In Review / Not Active / SDK: Yes**（"Game status changed successfully."）。GD 审核通过后会变成 Activated/Published。
  - 后续：等 GD 审核（若驳回按其理由处理）；通过后到 reports.gamedistribution.com 看数据。


### App Store（iOS / Capacitor，被拒后已回复、等待重审）

- Capacitor 9 + WKWebView，Bundle ID `cn.wubantu.gamebladebark`，App 名 `Blade & Bark`，V1.0.0 / build 1，**定价 ¥3（中国区一次性付费，无内购、无广告、无第三方 SDK）**。
- 工程：`capacitor.config.ts`、`ios/App/App.xcodeproj`（SPM，无 Podfile）；构建 `npm run build:ios` / `npm run ios:sync`；图标/启动图/Info.plist（仅 iPhone 竖屏、隐藏状态栏、无明示加密）/PrivacyInfo.xcprivacy 已配置。
- 验证：Xcode 27.2 iOS Simulator 构建成功并在 iPhone 17 Pro 模拟器启动进入菜单（2026-12-15）。
- 素材：`store/appstore/ios-01..05-*.png`（1320×2868，6.9 寸）与 `ios-duo-01..05-*.png`（2007×2853，iPhone Duo 内屏）；隐私/支持页已更新（`kvker/daodun-dog-pages`：`privacy.html`、`data-deletion.html`、`support.html`）。
- 发布记录（2026-12-15）：
  - 开发者后台创建 Bundle ID `cn.wubantu.gamebladebark` 与 App Store Profile `Blade and Bark App Store`（UUID `ba6799ea-e4a4-456b-829b-de347f57a0ea`）。
  - `Apple Distribution: Yue Zhao (FU9M4XWVVG)` 签名归档，`altool` 上传 `App.ipa`（Delivery UUID `cfb25947-43c8-4e1b-ae33-ba516c98f8fb`），Build 1 `VALID` 并附加到版本。
  - App Store Connect App ID `6847671685`（用户创建记录，SKU `gamebladebark`）；API 写入版本 `1.0.0`、元数据、分类 Games > Action、9+ 年龄分级、CHN 基区 ¥3 价格、审核备注、5 张 6.9 寸截图与 5 张 iPhone Duo 内屏截图（2007×2853，`APP_IPHONE_DUO`，Set `a390cc55-ea9f-451e-bd79-05093be9e201`）；App 隐私问卷由用户在 UI 发布（Data Not Collected）。
  - 首次提交 `559af68d-51ef-40b5-a4d7-1fae64bd00af`（15:31:44Z）后因补 Duo 截图撤回（已 `COMPLETE`）；当前 Review Submission `3765a4b1-21cb-46ea-ac70-08b409078fc6`，状态 **WAITING_FOR_REVIEW**（submittedDate `2026-12-15T15:43:07.354Z`），发布方式 `AFTER_APPROVAL`。
- **2026-12-16 13:31（CST）被拒：Guideline 2.1 Information Needed**（Submission `3765a4b1-21cb-46ea-ac70-08b409078fc6`，状态「问题未解决 / 已拒绝」）。Apple 要求回复 App 审核并在 App Review Information 的 Notes 中补充：1) 真机（最新系统）录屏，从启动 App 开始展示典型流程；2) App 用途与目标用户；3) 主要功能使用说明；4) 外部服务/工具/平台清单；5) 地区差异说明；6) 涉强监管或第三方受保护素材时的授权证明；7) 内购说明。
  - **2026-12-16 14:01（CST）已回复**：英文回复逐项回答 1–7，附上用户真机录屏 `~/Downloads/111.mp4`（448×960 HEVC，57s，从启动到标题页/对局/失败结算/重开）；App Review Information → 备注已更新为同样的说明并上传该录屏附件（App Store Connect 提交页显示「消息附件：111.mp4」）。
  - ⚠️ **App Store 被拒后重审流程（务必照做，否则会一直挂着）**：在 Resolution Center 回复**不会自动重新进入审核**。回复后还必须：① 进当前版本（iOS 1.0.0）页面点「提交审核 / 提审」；② 回到「App 审核」→ 提交详情点「重新提交至 App 审核」。2026-12-16 14:01 回复后只确认了提交页按钮当时不可点就停了，结果挂起约 2 小时；**15:51 CST 由用户在版本页点击提审后重新提交成功**。
  - **2026-12-16 15:51（CST）重新提审**：Review Submission 状态 **等待审核（WAITING_FOR_REVIEW）**（提交者 赵越）。
- **2026-12-17 17:09Z 已上线（海外区）**：API 状态 `READY_FOR_SALE` / `READY_FOR_DISTRIBUTION`；销售范围 175 地区全部可售，基区 CHN ¥3、美区 $0.99 / 港区 HK$8 / 日区 ¥150 / 新币 S$0.98；仅 en-US 元数据 + App 内英文（`GAME_LOCALE=en`）。**中国大陆区实际未供应**（游戏需版号/出版物号；iTunes lookup cn 0 条，apps.apple.com/cn 404）。智深 12-18 在 UI 补勾了价格和销售范围后生效。完整记录见 `APPSTORE.md`。
- 待确认/合规：付费 App 协议与税务收款保持生效；中国区 APP 备案/版号合规；完整清单与时间线见 `APPSTORE.md`。


### 抖音小站（独立子工程；2026-12-22 已同步最新玩法，等 CLI 授权后校验/打包）

- 子工程：`projects/game/douyin/`，详见 `douyin/README.md`。只复用 `src/game/` 纯逻辑（GameEngine / SwordplayEngine / difficulty / timeline / best），独立依赖本地 `three@0.160.1`（r160），产物输出到 `dist-douyin/`，不修改任何现有平台源码/配置/构建链。
- 官方工具：抖音小站CLI（`douyin-interact-bridge-cli`），版本 1.2.0；授权状态 `douyin-interact-bridge-cli auth status --require-access --json`。**授权链接有效期仅 10 分钟**，用户回来时说一声重新 `login --force --json` 取新链接再点。
- 流程（需要登录授权；当前 `check`/`preview`/`pack` 均返回 exit 4「还没登录」）：`check douyin --json` → `web-preview.sh selftest douyin --dpr both --evidence …`（无头自检）→ `pack douyin --json`（产出 `release/daodun-dog-douyin.zip`，<50MiB）→ 用户明确要求后才 `upload` / `publish`。**每个互动内容只投稿一次，投稿后不可更新**；当前未上传、未投稿。
- **2026-12-22 同步（#31，智深「抖音小站申请通过，可以发了；不动核心 H5」）**：
  - 子工程同步（只改 `projects/game/douyin/`、`scripts/build-douyin.mjs`、`scripts/generate-douyin-audio.mjs`、新增 `scripts/douyin-cover.mjs`、`store/douyin/`）：三模式（CLASSIC/FRENZY/SWORDPLAY）+ 统一四档难度 + 第二行 ROUND TIME / BOSS HP（剑斗 10/20/40/100 不计时、3 心）；剑斗六路方向化解（左右半区起手、精准 450ms→地狱 225ms、硬直 ×1）；狂暴连段/快慢刀；对局内暂停按钮 + `RESUME`/`RESTART`/`MAIN MENU` 遮罩 + 继续 3-2-1 倒计时；两键 25%/75% 居中；`render/` 同步根项目最新版（新刀盾狗模型、剑斗六招姿态、受击回弹 25% 等，保留 DPR 1.5 封顶与自动挂载）；云存档加 `mode` 与 `bestKey`/`readBestFor` 分桶；离线音频新增 `enemy_strike_sweep.mp3` 与 `bgm.mp3`（「血月守夜」16 小节哥特 BGM 离线渲染 53.33s 无缝循环，无 WebAudio 运行时合成）。
  - 本地产物：`dist-douyin/main.js` ≈ 185 KiB（总约 3.5 MiB，28 个离线 MP3）；`npm run build` ✅；根项目 `npm run typecheck` ✅、`npm test` 141 ✅（核心零改动）。
  - 投稿素材候选：封面 `store/douyin/cover-1080x1920.png`（2.32 MiB；`.jpg` 0.35 MiB；`cover-3x4-preview.png` 3:4 裁切预览）；标题候选（≤30 字）：① `这游戏巨难！！！刀盾狗暗夜拼刀，一刀即败` ② `这游戏巨难！！！看穿前摇才能活过血月` ③ `这游戏巨难！！！一刀即败，你敢来吗`。
  - ⏳ 待办：等智深点授权链接（`login --json` 链接已发 `#bladebark:84124882`，msg `10bf8f03`，10 分钟有效；回来时重新取）→ `auth wait` → `check --json` 清零 errors → 无头自检 `web-preview.sh selftest douyin --dpr both` → `pack --json` → 交 BBPublish 负责人 `upload`/投稿页（#32）。`upload`/`publish` 未执行。
- 历史（2026-12-16 首次适配，任务 `paused`）：独立子工程代码、Canvas UI、Feed/Detail 双场景、dy 安全区/生命周期/云存档、离线 MP3 音频与本地构建已完成；用户提交申请后等待审核。


### Kongregate（开发者申请已提交，审核暂停至明年初）

- 2026-12-16 用用户 Kongregate 账号 `zweizhao`（zweizhao@foxmail.com）在 <https://www.kongregate.com/en/developer/apply> 提交开发者申请：
  - 游戏 `Blade & Bark`；开发者名 `Wubantu Studio`；Browser playable = Yes；Monetization = Freemium (ads)；已填 itch 链接与可玩构建 <https://kvker.github.io/blade-bark--acw/>；AI 生成 = Yes（已说明仅辅助代码/生成原创素材）。
  - 页面提示：**开发者申请审核因假期暂停，明年初自动化审核上线后才开始处理**；提交后显示 Application Submitted。
- 平台规则（2026-12-14 文档）：只收 HTML5/WebGL 或 iframe；游戏**不得包含任何第三方广告**（Kongregate 提供广告；其 Reward Video/Interstitial API 暂不可用，预计 2027 恢复）；不允许非 Kongregate 账号系统；必须有英文。适合用无 SDK 的 web 构建（类似 `dist-itch`）。
- 后续：审批通过后解锁 Developer Portal → 上传包体、填描述/操作说明/截图/年龄分级/AI 声明 → 提交审核 → 通过后 Publish（首次发布需填收款信息）。


### Discord Activities（已开启 Discovery，App Directory 24h 内上线）

- 2026-12-16 在用户 Discord 开发者后台创建 App `Blade & Bark`（App ID `1582643500682453159`，owner `zweizhao`），并创建 Team `Wubantu Studio`（id `1582651463996285019`）把 App 转入。
- 已配置：基本信息（描述、图标 `store/icon-1024.png`、服务条款 <https://kvker.github.io/daodun-dog-pages/terms.html>、隐私政策 <https://kvker.github.io/daodun-dog-pages/privacy.html>）；小活动（Activities）已启用并启用支持平台 网页端 + iOS + 安卓；安装场景：用户安装 + 服务器安装（applications.commands）。
- **URL 映射**：`/` → `kvker.github.io/blade-bark--acw`（GitHub Pages 上的可玩版本）。Discord 代理地址 `https://1582643500682453159.discordsays.com/` 返回 200（Blade & Bark 页面与 JS/CSS 正常）。注意：该地址部署的是默认 YouTube 构建（页头含 `https://youtube.com/game_api/v1` 脚本，在 Discord iframe 里会被 CSP 拦，实测游戏正常，后续可换无 SDK 的 web 构建）。
- 安装链接：<https://discord.com/oauth2/authorize?client_id=1582643500682453159>。开发者模式/测试者可在语音频道的 Activity Shelf 或文字频道 App Launcher 启动；用户 2026-12-16 实测**手机端可正常游玩**。
- **公开上架进度（2026-12-16 完成）**：
  1. ✅ App 隶属 Team「Wubantu Studio」；✅ 名称/描述/条款/隐私/安装链接；✅ 团队成员邮箱验证 + 双重认证；
  2. ✅ 团队所有者 Stripe Identity 身份验证通过（用户 12:56Z 完成，验证页「验证准入条件已全部达标」）；点「验证 APP」并确认后，Discovery 状态里「您的 APP 必须完成验证」为绿勾；
  3. ✅ 新建官方社区服务器 **「Blade & Bark」**（server id `1582744825910796342`，`#rules` `1582745253146796063` / `#moderator-only` `1582745253621010576` / `#常规` `1582744828100218902`；已上传图标、开启社区功能、`#rules` 写入服务器规则；永不过期邀请链接 <https://discord.gg/HRrtMdYtU>），设为其支持服务器；
  4. ✅ Discovery 设置：英文摘要（132 字）、英文详细描述、语言 English、5 张实机截图（`https://kvker.github.io/daodun-dog-pages/media/*.jpg`，已推送到 `kvker/daodun-dog-pages` 仓库 `media/`，commit `1f2e59e`）、链接 Play on itch.io + GitHub；基本信息加标签 Game / Arcade / Action / Reaction / Casual；
  5. ✅ 15 项准入条件全绿 → 点「开启“发现”」成功，Discord 提示「您的更改已保存！您的 APP 将在 24 小时内在 Discord 各发现界面上线。」（App Directory <https://discord.com/application-directory> 与客户端 App Launcher 可搜到）。
- 2026-12-16 晚：在官方服务器新建 **#公告（Announcement）** 频道（channel id `1582788866824216596`）并发布首条上架公告（已 crosspost 发布）：App Directory 上线、安装链接、itch 链接、反馈方式。
- 后续：上线后确认 App Directory 搜索可见；需要时可再配新手教程/服务器网站页面（可选）。


### Telegram Mini App（评估后暂不推进）

- Mini App 本质是把游戏 HTTPS 地址挂到 Telegram bot，在 @BotFather 建 bot 并设 Main Mini App（Launch app 按钮、预览图/视频），无需审核即可通过链接打开。
- 但 Telegram 没有开放提交的商店；官方 Mini App Store 是挑选制且偏好接 Telegram Stars 付费的应用，普通 App 不分享就没有自然流量。用户平时不用 Telegram，**决定暂不推进**。

## 2026-12-19 统一发布记录（最终源 `4de8d5f`；智深指示「统一发布」）

- **最终包**：主项目 `4de8d5f`（BGM/WebAudio 加固；含点按举盾、狂暴 2:00、四档难度、每刀独立随机、新刀盾狗模型、竖劈与刺击同节奏 560/420、抢攻后 200ms 踉跄）+ 微信 `093141f`；9 平台 release zip 15:28 重打。
- **CrazyGames**：✅ 已上线并更新到最终包。12-19 07:13Z 邮件确认通过 Basic Launch（素材也通过）；后台 Submit new version（上传 `dist-crazygames/` 文件夹 → QA 新开一局触发 gameplayStart 自动检测 → checklist 全 Yes）→「update has been automatically approved and is now live」。
- **TapTap**：V-20261219-1（`66359e3`）自动过审上线；再建 draft 1528460、上传 H5 包 887255（`4de8d5f`）→ 绑定 → precheck passed → submit-review → **V-20261219-2 已过审上线**（最终包 `4de8d5f`）。
- **itch.io**：`butler push --userversion 1.2.0` → build #2774449 ✓。
- **Discord Activities**：URL 映射根路径 `/` → `kvker.github.io/blade-bark--acw/`（已保存）。
- **GameDistribution**：取消原在审请求 → 上传最终 zip → iframe SDK 重验通过（SDK: Yes）→ Request Activation（Version 1.1.0）→ **In Review**（07:41Z）。
- **GameMonetize**：⏳ 新条目 `Blade & Bark: Night Vigil`（站点 98674 / game `dakd1hqml9qeiwdfsmmjuwp89g5pfwks`）IN REVIEW（12-19 16:40Z 提审），等审核上线；旧条目 97100 仍为旧版。
- **Y8 / Facebook**：⏳ 在审为旧包；ego lite 登录态过期，需智深重新登录后更新。
- **iOS**：1.1.0 Build 3（`4de8d5f` dist-ios，`def23cb3…`）VALID → ASC 版本 1.1.0（`e51fafdb…`）文案/What's New/审核备注更新 → 提交审核 **WAITING_FOR_REVIEW**（08:03Z，submission `1148fbd9…`）。
- **微信小游戏 1.0.2**：最终包 `093141f` + `4de8d5f`（1.43 MB，BGM 已加固、未真机验证）；等 1.0.1 审核结果 + 微信认证/备案到位后提审。


## 2026-12-20 武器换手 + 首页文案调整 + 经典模式时间线尾部修复（`25ea540` / `8b9332c`）

- **武器换手（模型）**：`src/render/player.ts` 左右手武器对调——狗左手（屏幕左侧，对应左下 STRIKE 按钮）执短刀、右手（屏幕右侧，对应右下 BLOCK 按钮）执盾；STRIKE/BLOCK 按钮位置与功能不变。姿态动画按武器角色重命名并镜像肩部 Z/Y 旋转；盾牌特效/受击/胜利/举盾动作全部跟随新手臂。
- **首页说明左右换位**：`index.html` 两条规则卡顺序改为左「CLEAVE → 点按短刀」、右「THRUST → 点按盾牌」（与模型/按钮左右一致）。
- **移除「连段最多 15 刀」两处文案**：删除狂暴按钮下 `modeFrenzySub` 与 `#mode-note`（`modeFrenzyNote`）两个文本模块及对应 CSS/逻辑/语言键；狂暴玩法本身（连段 1–15 刀）不变。
- **修复经典模式回合末不出招（智深反馈普通 30s 最后 5 秒敌人不出招）**：`src/game/engine.ts` 抢攻成功后原来把后续整条时间线整体前移，多次抢攻累计前移 3–6 秒把末招拉早；改为**只提前下一招**（200ms 踉跄 + 原休息间隔），再后面的招式保持原定时间。单次反击手感不变，末招最多提前一次（<0.85s），回合末尾不再空窗。新增回归测试（多次抢攻不累计前移 + 普通 30s 多 seed 完美玩家末招不早于原定 -0.85s）。
- **游戏内提示/文档**：`scripts/platform-e2e.mjs` GameMonetize 期望 Game ID 更新为新条目 `dakd1hqml9qeiwdfsmmjuwp89g5pfwks`。
- **验证**：typecheck、76 单测、e2e（dev + 线上）、`package:all` 9 zip（release/ 01:15 CST 重打）、`e2e:platforms`、抖音 `dist-douyin`（142.4 KiB）、`ios:sync` 全过；gh-pages `8e2851d`（线上 `assets/index-D5kRDWXD.js`，<https://kvker.github.io/blade-bark--acw/>）。


### 2026-12-20 01:15–01:45 CST 发布执行（最终源 `8b9332c`，智深「处理完就发布吧」）

- **最终包**：主项目 `8b9332c`（+ `593f09e` docs）；`release/` 9 zip 01:12 重打；gh-pages `8e2851d`（线上 `index-D5kRDWXD.js`）。
- **CrazyGames**：✅ 提交新版本（`dist-crazygames/` 4 文件：index.html、i18n.json、assets/index-N8ICm5En.js、assets/style-_FwiCa3l.css）→ QA Preview 点 BEGIN THE VIGIL 触发 gameplayStart → QA checklist 8 项 Yes + Update Notes + 确认 → **自动过审上线**（01:26 CST）。注：preview 页 Sourcepoint 同意浮层挡住 Continue 时可隐藏 `#sp_message_container_*`；QA Continue 按钮在 DOM 里是 button，用 evaluate click 后新开 tab 完成 checklist。
- **TapTap**：create-draft（key `bb-8b9332c-draft`）→ draft 1533038 → upload-h5-package `release/daodun-dog-taptap.zip`（h5VersionId 894471 / h5PackageId 335900）→ select-package（887255→894471，key `bb-8b9332c-bind`）→ prepare-review-snapshot（changes []）→ precheck passed → submit-review（immediate，key `bb-8b9332c-submit`）→ **V-20261220 已自动过审上线**（`get-mini-app-info` `published_version` = V-20261220 / package 335900，online）；客户端仍显示旧版时在游戏内点右上角「重新加载游戏」。
- **itch.io**：`butler push release/daodun-dog-itch.zip zweizhao/blade-bark:html5 --userversion 1.2.1` → build #2779467 ✓。
- **Discord Activities**：gh-pages 已更新，无需操作。
- **iOS**：Build 4（`6e319fac-c37b-48a1-a120-a7747ae432e4`，1.1.0/build 4，源 `8b9332c`）VALID → PATCH reviewSubmission `1148fbd9…` canceled:true（version → DEVELOPER_REJECTED → PREPARE_FOR_SUBMISSION）→ PATCH version `e51fafdb…`/relationships/build → `6e319fac…` → POST reviewSubmissions `5dff70da-33ec-418b-b3fa-804585c1a871` → add item → PATCH submitted:true（第一次 409 状态未就绪，重试成功）→ **WAITING_FOR_REVIEW**（01:30 CST，Build 4）。
- **GameMonetize**：新条目 Night Vigil 取消 review → dropzone 上传重打的新 zip（`SDK_OPTIONS.gameId` = 新 Game ID，bundle `index-DjqZV00Z.js`，托管 URL 已核验）→ Verify Game iframe 点调试按钮 `showBanner()` 看完广告 → Close → 刷新 → Request activation → My Games **IN REVIEW**（01:29 CST）。
- **GameDistribution**：⚠️ 取消 In Review 请求（为换新包）→ 上传 `release/daodun-dog-gamedistribution.zip`（bundle `index-BGje_ygk.js`，revision URL 200）→ 更新 EDIT 描述/说明/keyFeatures（点按举盾 + FRENZY；Save 成功）→ iframe 里失败页点 WATCH AD TO REVIVE 完成 rewarded 广告 → toast「successfully integrated rewarded ads」→ SDK: Yes / Rewarded Ads 自动勾选 → 填 Change Log（Version `1.2.1` + changelog）→ Yes, activate now → **「Weekly limit of 2 game submissions reached.」**（账号每周只允许 2 次激活提交；本周两次已用完）→ 状态 **Draft**。已通过 Contact Us → Developer → Game activation 发工单说明误取消、请求恢复/重置（「Message has been sent successfully」）；等 GD 回信或周限额重置后再 Request activation。
- **微信小游戏 1.0.2/1.0.3**：微信 `b101807` + 主项目 `8b9332c` dist 就绪（1.43 MB，46 单测 + mock-wx e2e 通过，备案截图重建）；微信后台登录态需扫码（ego space 已不在），等智深拿微信通知/扫码后上传提审。
- **Y8 / Facebook**：在审为旧包；ego lite 登录态过期，需智深重新登录后更新。
- **02:08 CST 复查（提醒 71680b7c）**：TapTap `V-20261220` 已上线 ✅；GameDistribution 仍 **Draft / SDK Yes**，后台头部 `Request Activation Limit: 0/2`（本周限额未重置），Support 页无工单查看入口、QQ 邮箱登录态已失效，等 GD 回信或限额重置；GM Night Vigil 仍 IN REVIEW（01:29 CST 提审）；iOS 1.1.0 Build 4 仍 WAITING_FOR_REVIEW。

### 2026-12-20 16:15–16:45 CST 发布执行（剑斗 SWORDPLAY；最终源 `main` `1be25c3`/`b1a2f2d`，代码 `d1b85cd`，智深「OK 可以发布了」）

- **交付**（@BB前端开发）：`feat/swordplay-mode`（`d1b85cd`）fast-forward 合入 `main`；`PUBLISHING.md` 玩法更新记录已补齐；9 平台 release zip 16:16 CST 重打（crazygames `index-DyjP7YUm.js` / facebook `index-BS6VIsTY.js` / gamedistribution `index-CffIQHjj.js` / gamemonetize `index-BiqLDzau.js` / itch `index-3O_7Y0pu.js` / playable `index-BztOmw-L.js` / poki `index-CllFCDXf.js` / taptap `index-CttJ5N9E.js` / y8 `index-ClrmbUe0.js`）；iOS 1.2.0 Build 5 `2e635e26-77e7-42d7-9fbd-4b2cbd9ccc46` VALID（archive `BladeBark-1.2.0-b5.xcarchive` / `export-b5/App.ipa`）；`e2e:platforms` 全过。微信侧 @BB小程序开发：`b1a2f2d`（`projects/wechat-minigame/dist` 1.46 MB，54 单测 + mock-wx e2e 58 项）。
- **gh-pages 根路径**：基于 `main` `60744e2` `npm run build:web` → `assets/index-3O_7Y0pu.js` / `style-B7SGKdbb.css`；gh-pages `f6862f6`；子路径 `swordplay/` 同步为同一构建；线上 e2e 全过（经典/狂暴/剑斗 19 项）。Discord Activities 随 gh-pages 自动更新。
- **CrazyGames** ✅：Submit new version 上传 `dist-crazygames` 4 文件 → Save → Go to QA → preview 里点 BEGIN THE VIGIL → Continue → QA checklist 7 项 Yes + Update Notes + 确认 → 「Your update has been automatically approved and is now live.」（16:28 CST）。注：先隐藏 Sourcepoint  Consent 浮层（移除 `#sp_message_container_*` + `sp-message-open`）；QA preview 里点 Log 可看事件（本次 `gameLoaded` 记录，`gameplayStart` 未显示但自动审核通过）。
- **itch.io** ✅：`butler push release/daodun-dog-itch.zip zweizhao/blade-bark:html5 --userversion 1.3.0` → build #2787772。
- **TapTap H5**：create-draft（key `bb-60744e2-draft`）→ draft 1537247 → `taptap-cli upload-h5-package release/daodun-dog-taptap.zip --screen-orientation 1`（h5VersionId 900713 / h5PackageId 338728）→ select-package（894471→900713，key `bb-60744e2-bind`）→ prepare-review-snapshot → precheck passed → submit-review（immediate，key `bb-60744e2-submit`）→ **V-20261220-1 reviewing**（16:22 CST）→ ✅ **已过审上线**（16:55 CST 复查 `taptap-cli app get-mini-app-info --dev-id 259753 --app-id 1165451`：`published_version` = V-20261220-1 / app_version_id 1537247 / h5_package_id 338728 / miniapp_version_id 900713 / review_status online）。客户端更新后需在游戏里点右上角「重新加载游戏」。
- **GameMonetize Night Vigil**：My Games edit 98674 → Cancel review → 上传 `release/daodun-dog-gamemonetize.zip`（`index-BiqLDzau.js`，托管 URL 已核验）→ iframe Verify（Rewarded 控制台层看完 10s 广告）→ Request activation → **IN REVIEW**（20.12.2026）。注：登录页 email 空需填 `zweizhao@foxmail.com` + 配置里的密码；ABP 测完已恢复 enabled。
- **GameDistribution**：⚠️ UPLOAD 传新 zip 成功（SDK 重置 No）→ EDIT 改 description/instructions/keyFeatures 补 SWORDPLAY（**description/instructions 均 ≤500 字符上限，超限 Save 无提示、不保存**）→ UPLOAD iframe 点控制台层 Rewarded 看完广告 → SDK **Yes** → Change Log Version `1.3.0` + changelog → Yes, activate now → **Weekly limit of 2 game submissions reached.**（限额 0/2 未重置）→ 仍 Draft；等限额/回信。
- **iOS 1.2.0**：1.1.0 已过审上线（READY_FOR_SALE，19:59Z）；新建 ASC 版本 1.2.0（`cad2084e-8a60-47d9-b840-f9dc776b709b`）→ en-US 本地化（`0ecef27d…`）更新 description / whatsNew（剑斗 SWORDPLAY）/ promotionalText → reviewDetail 更新审核备注（三模式 + SWORDPLAY 测试步骤）→ 挂 Build 5（`2e635e26…`）→ POST reviewSubmissions `d2b154e3-6b05-41b9-a016-238e81a6f6b5` → add item → PATCH submitted:true → **WAITING_FOR_REVIEW**（16:39 CST）。
- **微信小游戏**：`b1a2f2d` dist（1.46 MB，经典/狂暴/剑斗三模式）就绪；微信后台需智深扫码登录后上传提审（未做真机验证）。
- **Y8 / Facebook**：在审为旧包；ego lite 登录态过期，需智深重新登录后更新。

### 2026-12-20 17:30–17:55 CST 微信 / Y8 / Facebook 补发（智深已登录三个后台，任务 #16）

- **微信小游戏 1.0.2 提审**：确认 **1.0.1 已过审并发布上线**（线上版本 1.0.1，发布时间 2026-12-20 17:29:25）；`/Applications/wechatwebdevtools.app/Contents/MacOS/cli upload --project projects/wechat-minigame/dist -v 1.0.2 -d "刀盾狗暗夜拼刀 剑斗 SWORDPLAY 新模式 + 菜单 GAME MODE（经典/狂暴/剑斗）+ 经典模式时间线修复（b1a2f2d，1.46MB）"`（17:35:50 CST，1.5 MB）→ 版本管理「提交审核」→ 确认弹窗勾选规则并下一步 → 游戏设置 submitVerify：版本更新说明 98 字（剑斗新模式 / GAME MODE / 经典模式修复 / 武器与说明调整）+ 版本更新信息「新增剑斗模式与 GAME MODE 菜单」（注意：版本更新信息选填但若填写需 >10 字，否则校验不通过）→ 隐私合规提示「继续提交」→ **提交成功，审核版本 1.0.2 审核中**（17:38:52 CST）。注意：submitVerify 的提交按钮需用 `mouse.click` 真实点击坐标（924,741）才触发校验，ref 点击无效果。
- **Y8 Build 003（1.3.0）提审**：Builds → Upload New Build → iframe `upload.y8.com/framed-s3` 点 Upload Build → file chooser 选 `release/daodun-dog-y8.zip`（上传后 `item_build[url]` = `https://item-cdn.y8.com/Wubantu/html5/daodun-dog-y8/2026-12-20-093101-a3634155a4f9/index.html`）→ Development Version `1.3.0` + Patch Notes → Add draft build（Build 003，id `41047`）→ Request Review 选择 Build 003 → Submit →「Review request submitted」→ **Build 003 In review**（旧 Build 002 退回 Draft）。上传新构建可在 In review 期间直接进行（新上传加入审核）。
- **Facebook Instant Games**：⏳ ego lite `游戏分案` 空间访问 developers.facebook.com 仍跳 business 登录页（www.facebook.com 显示「继续 赵越」未登录态），Graph API 旧上传 token 已失效（code 190）；已 `task.handOff()` 把 `游戏分案` 空间交给智深在 p2 登录 Facebook，登录后上传 `release/daodun-dog-facebook.zip`（`index-BS6VIsTY.js`）并 push-to-test。
  - **20:02 CST 更新（智深 20:00 CST 登录好 Facebook，已 `takeOverTaskSpace` 接回）**：用例「在 Facebook 和 Messenger 上发布小游戏」→ 网页托管 → 「上传版本」→ 弹窗选设备中的文件 `release/daodun-dog-facebook.zip`（`index-BS6VIsTY.js`，0.20 MB）→ 填版本评论 → 上传 → **版本 2，bundle instance `29968025609457745`**（扫描完成状态「待命」）→ 操作列烧瓶图标（tooltip「测试阶段」）→ 确认「分阶段推出捆绑包…来测试」→ **状态「测试中」**（v1 退回待命；v2 的玩游戏链接 `game_url` 已指向 `/29968025609457745/index.html`）。应用仍为开发模式，未点火箭（生产阶段），与前次一致。

### 2026-12-20 23:20–2026-12-21 00:10 CST 发布执行（三模式统一难度+时长 / 剑斗血量档 / 硬直 25% / 暂停 / 两键居中；最终源 `main` `62fb6e7`，代码树 `828e072`，微信 `ada05b2`，智深批准「OK了，请帮我发布吧，已经在发布未通过的都可以顶掉」）

- **最终包**：`release/` 9 平台 zip 于 23:20 CST 重打（crazygames `index-BmKdisxa.js` / facebook `index-CPFJcvt3.js` / gamedistribution `index-DAeSs-GL.js` / gamemonetize `index-sg_YuBnb.js` / itch `index-DQ0Ys0uA.js` / playable `index-fKPQrFX9.js` / poki `index-FhhXIuNf.js` / taptap `index-BAtoiBAR.js` / y8 `index-B35ZcOl2.js`，CSS `style-DpEOXhmN.css`）；`e2e:platforms` 全过。
- **gh-pages 正式发布**：基于 `62fb6e7` 构建（`index-DQ0Ys0uA.js` / `style-DpEOXhmN.css`），gh-pages `95df1f4`，根路径与 `swordplay/` 同步；线上 e2e 全部通过；Discord Activities 跟随自动更新。
- **itch.io** ✅：`butler push release/daodun-dog-itch.zip zweizhao/blade-bark:html5 --userversion 1.4.0` → build `#2791657`。
- **CrazyGames** ✅：Submit new version 上传 `dist-crazygames/` 文件夹（`index-BmKdisxa.js`）→ 自动过审并 live（build `5e209545-1cf4-42ef-9df2-49bc2bd4b543`）。
- **TapTap H5**：create-draft → draft `1540715` → upload-h5-package `release/daodun-dog-taptap.zip`（h5VersionId `906463` / h5PackageId `341359`）→ submit-review → **`V-20261220-2` reviewing**（00:0x CST 复查 `review_status=reviewing`，线上仍为 `V-20261220-1`）。
- **Y8**：Build 004（id `41441`，Development Version `1.4.0`）上传 `release/daodun-dog-y8.zip`；`item_build[url]` 手填 `https://item-cdn.y8.com/Wubantu/html5/daodun-dog-y8/2026-12-20-153429-b5c3aa7665ad/index.html` → Add draft build → Request Review → submitted（In review，Build 003 退回 Draft）。
- **Facebook Instant Games**：网页托管上传 `release/daodun-dog-facebook.zip`（`index-CPFJcvt3.js`）→ 版本 3，bundle instance `30024657953812266` → 网页托管「测试阶段」确认 → **测试中**（v2 `29968025609457745` 待命；应用仍开发模式）。
- **GameMonetize Night Vigil**（id `98674`）：Cancel review → 上传 `release/daodun-dog-gamemonetize.zip`（`index-sg_YuBnb.js`）→ Verify Game iframe 调试 `showBanner()` 看完广告 → Close → Request activation → **IN REVIEW**（20.12.2026）；旧条目 `97100` 保持旧版。
- **GameDistribution**（ID `82793`）：上传 `release/daodun-dog-gamedistribution.zip`（Updated 20 Dec 2026 11:44 PM，`index-DAeSs-GL.js`）→ iframe 验证 SDK **Yes** → EDIT 简介/操作/keyFeatures 更新（00:08 CST 保存成功）→ Request Activation → Change Log（VersionName `1.4.0` + changelog）→ Yes, activate now → **「Weekly limit of 2 game submissions reached.」**；仍 **Draft**，等周限额重置或 GD 支持回信（提醒 `#b10c9e8c` 01:00Z 复查，任务 `#bladebark:#4`）。
- **App Store（iOS）1.3.0**：Build 6（`0c77511e-2fb8-4c27-89c1-ba6d505b4dc3`，archive `BladeBark-1.3.0-b6.xcarchive` / `export-b6/App.ipa`）VALID；复用版本 `cad2084e-8a60-47d9-b840-f9dc776b709b`（PATCH `versionString` 1.2.0 → 1.3.0，取消 1.2.0 在审 submission `d2b154e3…`）；本地化 `0ecef27d…` 更新 description / whatsNew / promotionalText（压到 146 字 ≤170 上限）/ keywords（+offline）；提交 submission `d65ec3f2-7659-489a-9f4b-45db20141bde` → **1.3.0 WAITING_FOR_REVIEW**（2026-12-20T16:02:15Z，Build 6）。
- **微信小游戏 1.0.3**：`cli upload --project projects/wechat-minigame/dist -v 1.0.3` 成功（2026-12-21 00:03:30，1.47 MB）→ 版本管理提交审核（版本更新说明 127 字，隐私合规提示「继续提交」，真实点击「提交」）→ **提交成功，审核版本 1.0.3 审核中**（提交审核时间 2026-12-21 00:06:55）；线上版本 1.0.2。
- **顺带处理**：Adblock Plus 测完 GD 后已恢复启用（chrome://extensions）。
- **未做 / 后续**：YouTube Playables（Portal 无权限）、Poki（等联系）、Kongregate（假期暂停）、抖音小站（待用户申请）、Telegram（不推进）；`#bladebark:#26` 各平台后台替换新素材与文案 等 `#bladebark:#25`（@BB前端开发 重拍截图与更新 `store/listing.md`）交付后再执行。

### 2026-12-21 00:10–01:05 CST 商店素材与文案替换（`#bladebark:#26`；智深 16:20Z「OK」确认新素材，源 `main` `5c176d6`）

- **素材来源**（`#25`，@BB前端开发）：`store/` 新封面 `cover-{16x9,9x16,1x1}.png`、`gameplay-*.png`（经典/狂暴/剑斗/硬直/暂停/胜利失败）、各平台尺寸（CrazyGames 3 封面 + 2 预览视频、TapTap 中英各 4 图 + 封面、Y8、App Store 6.9"/Duo、GameMonetize 3、GameDistribution 5）；文案 `store/listing.md`（英文全量重写）与 `store/taptap/listing-zh.md`（中文）。
- **CrazyGames** ✅：Game Info 保存新 Description（长描述 1528 字）+ Controls；Art → Upload New Art 上传新封面 3 张 + 预览视频 2 个 → Save → 新 art 版本 `09748c41-e91b-4516-bc70-8fff561b5c0c` **PUBLISHED**（20/12/2026 16:27 UTC；旧版本转 ACCEPTED）。核对新图 URL 带 `20261220162745` 与新视频 hash；Basic Launch 期间可编辑。
- **TapTap H5** ✅（审核中）：`V-20261220-2` 已过审上线（误记 reviewing 已更正）；`create-draft` → draft `1541182`（基于 `1540715`，继承 h5 包 341359）；`taptap-cli upload` 上传中文截图 4 张（assetId 1551729–1551732）+ 中文封面（1551733）；`save-changes` 替换 description（listing-zh 详细描述 520 字）、screenshots（replace 4 张）、banner_4、promotion_text（20 字）；`prepare-review-snapshot` → `submit-review`（immediate）→ **`V-20261221` reviewing**（01:0x CST）；precheck 1 条 advisory：banner_4 不建议直接复用游戏内菜单截图（非阻塞，沿用新版 `cover-1920x1080.jpg`）。
- **微信小游戏**（素材审核中 + 介绍待扫码）：微信后台（ego lite「游戏分案」p8 运营素材管理）：游戏简介 20 字（`三模式拼刀：经典、狂暴、剑斗，一刀定生死`）→ 审核中；通用素材封面（650×250，由 `gameplay-swordplay-16x9.png` 裁切，25KB，放 `~/Downloads/wechat-cover-650x250.jpg`）→ 审核中；详细推广图（竖版）3 张（720×1280，由 `gameplay-swordplay/stagger/counter-9x16.png` 转 JPG，~102–107KB）→ 审核中；详细推广图（横版）3 张（1280×720，由 `gameplay-chop/swordplay/frenzy-16x9.png`，~86–90KB）→ 审核中。**基本设置「介绍」**（old 文案改三模式版）已打开修改流程到管理员扫码验证，**待智深扫码**（文案：`血月之下，刀盾狗举起木盾短刀迎战暗夜剑客：经典举盾抢攻、狂暴连段、剑斗六路滑刀化解；四档难度与时长/BOSS 血量任选，可随时暂停。单机畅玩，无需联网。`）；1.0.3 仍在审核中。
- **Y8**：Basic Info 保存新 Description（短描述 579 字）+ Instructions（362 字）；Media：删除旧 pending 各 2 张（必填槽不可删最后 1 张）→ 上传新 standard 3、widescreen 3、promo landscape/portrait/gamecard 各 1、新 gameplay video（cloudvideo 216655）→ Save；全部显示 Pending review（加入正在审核的 Build 004）。
- **GameMonetize Night Vigil**（98674）：Dropzone 上传 3 张新 JPG（512×384 / 512×512 / 512×340，更新时间戳 21 Dec 00:40 CST）→ 保存新简介（579 字）+ 操作说明（293 字）→ 编辑页读回确认；状态仍 IN REVIEW。
- **GameDistribution**（82793）：ASSETS 页依次替换 512×384 / 512×512 / 200×120 / 1280×720 / 1280×550 五张 JPG（UPDATED 21 Dec 00:50 CST）；EDIT 页保存新 Description（474 字）、Instructions（374 字）、Key Features（272 字）（00:51 CST「Successfully updated game」）；状态仍 Draft（周限额 2 次/周），SDK Yes。
- **App Store（iOS 1.3.0）**：撤回原在审 submission `d65ec3f2-7659-489a-9f4b-45db20141bde`（CANCELING → COMPLETE，version 可编辑）；en-US 本地化 `0ecef27d…` 更新 description（新长描述+付费离线声明 1633 字）、promotionalText（107 字）、keywords（+parry,+swordplay）；删除旧 6.9" 截图 5 张（Set `8ddd2594…`）与 Duo 5 张（Set `b037c34e…`），分别上传 `store/appstore/ios-01..05-*.png` 与 `ios-duo-01..05-*.png`（全部 COMPLETE）；新建 reviewSubmission `e5d30040-86de-49de-b167-eb53a7249ee9` + item → PATCH submitted → **WAITING_FOR_REVIEW**（2026-12-20T16:25:42Z，Build 6 仍挂载）。
- **Discord Activities**：`kvker/daodun-dog-pages` 新增 5 张新截图（`media/*-v20261221.jpg`，main `8572f3c`，HTTP 200 验证）；Developer Portal → 发现 → Discovery settings：摘要改为「Three ways to duel — Classic, Frenzy and Swordplay. Read the wind-up, parry six strikes, and end the night under the blood moon.」（128/200）、详细描述按新长描述重写（2131 字符）、5 个媒体 URL 换成新图、GitHub 外链改 `kvker/blade-bark--acw` → 保存并读回确认（无未保存提示）。
- **Facebook Instant Games**：开发后台无商店截图/描述配置（应用设置仅显示名称/图标/隐私链接/类别；图标与文案未变），版本 3 仍「测试中」；无可替换项。
- **未做/阻塞**：**itch.io** 页面素材/描述更新未完成——itch.io dashboard 在 ego lite 撞 Cloudflare「请稍候…」且未登录，itch API key 无 profile:games 权限、itch 也无页面编辑 API；需智深登录 itch.io 后台后手动改（或更换浏览器登录态再试）。YouTube/Poki/Kongregate/抖音/Telegram 无变化。

### 2026-12-21 09:00–09:05 CST GameDistribution 激活请求成功（周限额重置）+ TapTap V-20261221 被驳回待重提

- **GameDistribution**（ID `82793`）：提醒 `#b10c9e8c` 01:00Z 复查 —— 周限额已重置；`Request Activation` → Change Log（Version Name `1.4.0` + changelog）→ Save → 确认弹窗「Yes, activate now」→ 刷新后 **Status: In Review / Not Active，SDK: Yes，Updated 21 Dec 2026 9:02 AM**。此前上传的 `release/daodun-dog-gamedistribution.zip`（`index-DAeSs-GL.js`）、5 张新素材、新简介/操作/keyFeatures 均已包含在本次提审。QQ 邮箱登录态仍失效（无法查 GD 支持工单回信，现已不需要）。ego lite「游戏分案」已按最佳实践 finish 关闭。等审核结果（任务 `#bladebark:#4`）。
- **TapTap**（`V-20261221`，draft 1541182）：`review_rejected` 仅 1 条——「您的宣传图（16:9）-android直接使用了游戏原生截图，请在保留游戏特色的基础上，通过后期排版制作宣传图。」被点名字段 `banner_4`（1920×1080，113,875 B = 旧菜单截图 `store/taptap/zh/cover-1920x1080.jpg`）。其它素材位复检无同类问题（screenshots 4 张为实机截图位、`gameplay_demo_video` 6253979 未被点名、`profile-promotion.promotion_material_type=BANNER_4` 自动跟随新图）。@BB前端开发 已交付排版宣传图（`main 4f47282`：`store/taptap/zh/cover-1920x1080.jpg` 中文 366.5 KiB / `store/taptap/cover-1920x1080.jpg` 英文 361.9 KiB，1920×1080；gpt-image 底图 `store/raw/taptap-promo-hero-16x9.png` + HTML/CSS 排版脚本 `scripts/taptap-promo.mjs`；标题字标 + 四张卖点卡片，无原生 UI 截图、无实物手机）。样张已发 #bladebark:390f1f15 给智深过目；OK 后我 `upload` → `save-changes` 替换 `banner_4` → `precheck-review` → `submit-review`（任务 `#bladebark:#27`）。

### 2026-12-21 09:44–09:53 CST TapTap V-20261221 重提审核 + 微信「介绍」生效 + 通用素材封面换新重提

- **智深确认**（01:49Z msg 550b3e98「ok都ok」）：TapTap 纯标题版宣传图 OK；微信新通用素材封面 OK。
- **TapTap**：`submit-review`（`release_schedule: immediate`，`--yes`）→ **`reviewing`**，audit_id/version_id 1541182；`get-version` logs：`draft_created → review_submitted → review_rejected → review_submitted`，当前 `审核中`。预检 `blockers: []` / `preaudit_passed: true` / `preaudit_status: passed`（仅历史 `AUDIT_REJECTED` warning）。任务 `#bladebark:#27` done；已排 12 分钟复查提醒 `#2b0fce99`（02:01Z）。
- **微信「基本设置 → 介绍」**：09:44 CST 智深扫码 → 提交成功，基本设置页「介绍」已显示新文案（76 字），本月还可修改 3 次（原 4，耗 1 次）。
- **微信「通用素材封面」**：运营素材管理 → 审核中版本(4) → 运营素材配置 → 审核中版本：只撤回「通用素材封面」（toast「撤单成功」，列表变审核中版本(3)，其余三项未动）→ 素材管理 通用素材封面「上传图片」`store/wechat/cover-650x250.jpg`（650×250 / 49.1 KiB / `main fe781df`）→「提交」→ toast「上传成功」→ 审核中版本里 **通用素材封面 2026-12-21 09:51 审核中**（新图）；页面「本月已修改 0/3 次」。任务 `#bladebark:#28` done。
- **itch.io**：QED（见上方 09:2x 记录，`120bd82`）。任务 `#bladebark:#26` done。ego lite space「游戏分案」已 finish 关闭。
- **2026-12-21 02:00Z（10:00 CST）复查 TapTap**：`get-version V-20261221` → **online 已上线**（logs：review_submitted → review_approved → published）；`get-mini-app-info` → published_version V-20261221 / online（draft 空）。纯标题版 16:9 宣传图版 V-20261221 过审上线。提醒 `#2b0fce99` 已 ack。

### 2026-12-22 12:15 CST 复查：iOS 1.3.0 已上线；GameDistribution 仍 In Review

- **App Store（iOS）1.3.0 ✅ 已过审上线**：ASC `appStoreVersions` 复查 → 1.3.0 **READY_FOR_SALE**（Build 6，2026-12-20T16:25:42Z 提审，12-22 04:15Z 查已放出）；线上版本 1.3.0（上一版 1.1.0 也被 1.3.0 替换）。
- **GameDistribution**（82793）：提醒 `#208c8c18` 复查 → 仍 **In Review / Not Active，SDK: Yes，Updated 21 Dec 2026 9:02 AM**（requests 页最新记录 21 Dec 9:02 Request submitted for activation）；审核进行中，暂无需动作。



### 2026-12-22 12:35–13:05 CST 难度卖点营销改版（首行「这游戏巨难！！！」）执行中（#30 / #33）

- 文案/素材源：`main 8ee4c33`（#29，@BB前端开发）；定稿见 `store/listing.md` 文末。
- ✅ **itch.io**：短标语、长描述+How to play、5 张 16:9 HELL 截图（taptap en 4 张 + 450ms 破绽 jpg）、封面 `itch-cover-en-630x500.png`；线上已生效。
- ✅ **CrazyGames**：Game Info Description（1729 字）+ Controls 保存；Art Upload New Art：新预览视频 16:9+2:3 → 新 art 版本 `d8aa0eb0-aff5-44a2-8954-043b0f751cfb` PUBLISHED（22/12 04:45 UTC）。封面未动。
- ✅ **Discord Discovery**：摘要 183 字、详细描述 1745 字、5 张媒体换 `media/*-v20261222.jpg`（kvker/daodun-dog-pages main `48ce90f`）→ 保存并读回确认。
- ✅ **Y8**：Description 590 字；各媒体槽移除旧 pending 留 1 张（最后一旧不可删）后上传 HELL 新图（Standard 3 / Widescreen 3 / Promo landscape 1 / Portrait 1 / Game card 1），Gameplay video 换新（cloudvideo 218097，17.69s）→ Pending review；Build 004 仍 In review。
- ✅ **GameDistribution #82793**：EDIT 新 Description 340 / Instructions 363 / Key Features 313（Successfully updated game）；ASSETS 5 张 HELL 新图替换（12:56 PM）→ 仍 In Review / Not Active。
- ⚠️ **GameMonetize 98674 Night Vigil 已过审上线**：已发布游戏不能改资料（Save 弹「The game cannot be updated since was already published」）→ 按 GM 政策需新建条目（暂定名 `Blade & Bark: Brutally Hard`）+ 新文案/HELL 图/#33 新包，待 #33 交付后操作。
- 🔄 **TapTap V-20261222**：create-draft `bb-8ee4c33-draft` → draft `1552510`（based on 1541182）；`taptap-cli upload` 4 张中文 HELL 截图（assetId 1590130/32/34/36）；`save-changes`（key `bb-8ee4c33-save`）→ updated description / promotion_text / screenshots，stale []；banner_4 未动。**未 submit-review**（等 #33 新 H5 包；智深 msg e862f7e7 要求底部两键上移 80px 进新版本）。
- ✅ **App Store**：1.3.0 已上线（READY_FOR_SALE）；Promotional Text PATCH 成功（156 字，`This game is brutally hard!!! ...`）免审即时生效；1.3.1 等 #33 iOS Build 7 后建并提审。
- ⏳ **微信**：后台登录超时；已把登录二维码放 ego lite「游戏分案」p2 请智深扫码；登录后换 游戏简介 19 字 + 横/竖推广图 3+3（HELL 新图）；「介绍」75 字需再扫码；1.0.3 在审不动（80px 改动进 1.0.4）。
- **抖音小站**：CLI 授权已完成（ego lite 打开 login 链接并点「确认授权」，授权成功，有效期至 2027-01-21）；等 @BB前端开发 check/selftest/pack（#31）。


### 2026-12-22 13:10–13:20 CST 微信素材提交审核 + 抖音小站上传成功（待投稿确认）

- **微信**（13:00 智深扫登录码后）：运营素材管理 → 游戏简介改为「这游戏巨难！！！三模式拼刀，一刀定生死」（19/20，13:03 审核中）；详细推广图竖版 3 张（13:04 审核中）与横版 3 张（13:06 审核中）全部替换为 HELL 实机新图（`store/hard/wechat/promo-{portrait,landscape}-{1,2,3}.jpg`）；连同 12-21 的通用素材封面，审核中版本 4 项。「基本设置→介绍」75 字已填到管理员扫码步骤，等智深扫码提交。1.0.3 版本审核中不动。
- **抖音小站**：CLI 授权用 ego lite 点「确认授权」完成（有效期至 2027-01-21）。`douyin-interact-bridge-cli upload projects/game/dist-douyin --title "这游戏巨难！！！刀盾狗暗夜拼刀，一刀即败" --cover projects/game/store/douyin/cover-1080x1920.png --json` → 成功：task_id `7721981421732580105`，version `0.0.1`，app_id `ttc5ebb3565ac03eb021`，包 1,235,121 B / sha256 `066914a2…fa701`（`projects/game/douyin` 源目录直接 upload 会因前置校验不通过被拒；用 `dist-douyin`）。`publish --no-open` 得到作品页链接，已在 ego lite 新 space「抖音小站投稿」打开发布页（资源包 首屏校验通过、标题/封面已填、「内容由AI生成」已勾），等智深勾选《抖音小站服务协议》并点「发布到抖音」。


### 2026-12-22 13:10–13:35 CST #33 底部两键上移 80px 全平台出包 + iOS 1.3.1 Build 7；#34 抖音子工程全量中文化

- **#33（智深 msg=e862f7e7：三模式底部两键整体上移 80px，剑斗右侧盾牌下滑/左下滑/右下滑不易脱出手机底边）**：
  - 核心 H5 `src/style.css`：`.pad { bottom: max(100px, calc(env(safe-area-inset-bottom) + 94px)) }`（原 20/14，+80）；`.controls--swordplay .pad { bottom: max(102px, calc(env(safe-area-inset-bottom) + 96px)) }`（原 22/16，+80）；左右 25%/75% 不变；热门/横屏/窄屏无其它 bottom 覆盖。
  - 子工程同步：微信 `projects/wechat-minigame/src/ui/layout.ts` 与抖音 `projects/game/douyin/src/ui/layout.ts` 均 `PAD_UP_DESIGN = 148`（80 CSS px × 720/390 ≈ 148 设计 px），`controlBottom = safe.y + h - 14 - 148`；微信 `tests/layout.test.ts` 新增距安全区底 ≥ 14+148 断言（`npm run typecheck` ✅ 77 tests ✅，dist 重打 `game.js` 667.1 KiB / 整包 1.47 MB，供下一版 1.0.4）；抖音 tsc 严格检查 ✅。
  - 测试：`scripts/e2e.mjs` 更新布局断言（三模式 390×844 / 360×640 / 320×568 + 360×640 / 844×390 响应对局：两键中心仍 25%/75%、距屏底 ≥96px（实测经典 100 / 剑斗 102）、完整在屏内不压 HUD）；`npm run typecheck` ✅、`npm test` 141 ✅、`npm run e2e` **全部通过**（等 .controls 0.25s 入场过渡结束再测）；`npm run e2e:platforms` 全部通过。验证截图：`projects/game/store/tmp/pads-up-shots/{390x844,360x640,320x568,844x390}-{classic,swordplay}.png`（本机，gitignored）。
  - 出包（13:16 CST，基于 `4953410` + 本次改动）：`npm run package:all` 9 zip 重打（playable `index-fKPQrFX9.js` / facebook `index-CPFJcvt3.js` / crazygames `index-BmKdisxa.js` / poki `index-FhhXIuNf.js` / itch `index-DQ0Ys0uA.js` / taptap `index-BAtoiBAR.js` / y8 `index-B35ZcOl2.js` / gamemonetize `index-sg_YuBnb.js` / gamedistribution `index-DAeSs-GL.js`，CSS 全部 `style-BGam7XUX.css`）。
  - iOS **1.3.1 / Build 7**：`MARKETING_VERSION = 1.3.1`、`CURRENT_PROJECT_VERSION = 7`；`npm run ios:sync`（`dist-ios` assets `index-DQ0Ys0uA.js` sha256 `bdff5093…` + `style-BGam7XUX.css` sha256 `ec52ec97…`）；`xcodebuild archive` → `ios/App/build/BladeBark-1.3.1-b7.xcarchive`（Info.plist 1.3.1 / 7）；`xcodebuild -exportArchive` → `ios/App/build/export-b7/App.ipa` 7,149,630 B（ipa 内 public/assets sha256 与 dist-ios 一致）；`xcrun altool --validate-app` VERIFY SUCCEEDED → `--upload-app` UPLOAD SUCCEEDED，**Delivery UUID `e7f16c90-7872-488f-bf9f-c238ac2e53c1`**（2026-12-22 13:23 CST）。
- **#34（智深 msg=844bfc5a：抖音小站 Feed 推荐是英文界面 → 应中文）**：抖音子工程只改 `projects/game/douyin/`，新增 `src/ui/zh.ts` 直接复用主项目 `locales/zh.json`；Feed（血月之下的拼刀对决 / 刀盾狗 · 暗夜拼刀 / 血月之下，吸血鬼拔出了长剑。看穿前摇，见招拆招。/ 刺击来袭·竖劈来袭 / 点按格挡·点按出刀 / 举起木盾·看准竖劈前摇 / 完整对决：经典 · 狂暴 · 剑斗）+ 详情全部中文（玩法模式 经典/狂暴/剑斗 · 传统规则/连段狂潮/新玩法·拼刀格挡；难度 简单/普通/困难/地狱；回合时长 30/60/120/300秒 或 剑斗 BOSS 血量 10/20/40/100 滴血；规则卡 刺击·点按举盾 / 竖劈·点按出刀 / 斜劈·竖劈·左侧·滑短刀 / 斜扫·刺击·右侧·滑盾牌；HUD 格挡/抢攻、刺击→举盾·竖劈→出刀、开始！、吸血鬼、短刀·左侧/盾牌·右侧/滑动、破绽——攻击一次！；暂停 已暂停/继续守夜/重新开始/返回主菜单；结算 守夜成功/守夜失败/决斗胜利/决斗失败/被刺击命中 等/格挡·抢攻·坚持·打掉血量/个人最佳/新纪录！/再来一局/返回主菜单；飘字 格挡！/抢攻！/完美化解！/被刺中！/破防！/被劈中！/被击中！）。`index.html` 改 `lang=zh-CN`、title「刀盾狗 · 暗夜拼刀」。
  - 抖音 CLI 流程（以 `dist-douyin` 为工程输入，已授权）：两处 check 拦点已修——① 入口顶层与官方模板一致 `const ready = dy.deferFeedReady();`（`package.feed-ready-missing` 清零）；② `audio.ts` 不再写 `<audio>.preload`（SDK 合同不可写，`api.runtime-filtered` error 清零）。`check dist-douyin --json` → exit 0 / errors 0 / warnings 10（非阻塞静态提醒）/ compressed 1,237,249 B；`web-preview.sh selftest dist-douyin --dpr both` → ok:true、screen_painted:true、first_playable_frame_ms 259、scene_7001 explicit ×1、acceptance 全 true（gameplay: requires-playtest）；`pack dist-douyin --json --out release/daodun-dog-douyin.zip` → `release/daodun-dog-douyin.zip` 1,237,248 B / sha256 `e81ee9cf366966821fc8a98f7503d5dc1e1c5f7cb2344ab4c7f8b8cec779b2b9`；证据截图 `/tmp/dy-zh-evidence-both/`（目视中文无方框/无溢出/无裁切）。已通知 @BBPublish负责人 在 #32 重新 upload 覆盖 task `7721981421732580105`（未投稿可反复 upload）。

- **抖音小站中文版重传（13:35 CST）**：@BB前端开发 全量中文化 `dist-douyin`（#34，check 0 error / selftest 通过，sha256 `e81ee9cf…b2b9`）；`upload projects/game/dist-douyin` 新建 task **`7721970911733566271`**（created_task true，旧英文 task 未投稿已弃）；stage 处理成功、未投稿，发布页 https://creator.douyin.com/doubridge/?task_id=7721970911733566271 已发线程请智深确认发布。


### 2026-12-22 13:16–13:45 CST #33/#34 新包收尾：TapTap V-20261222 提审 / iOS 1.3.1 提审 / GM 新条目 / 抖音投稿已发布（main `5926ed7`）

- **TapTap `V-20261222`**：draft `1552510`（已有新 description 567 / promotion_text 19 / 4 中文 HELL 截图）→ `upload-h5-package release/daodun-dog-taptap.zip --screen-orientation 1` → h5VersionId `925651` / h5PackageId `350427`（`index-BAtoiBAR.js`，含两键上移 80px）→ `select-package`（expected h5_version_id 906463 → 925651，key bb-5926ed7-bind）→ `precheck-review` 报 blocker `MINIAPP_AD_CHOICE_REQUIRED` → `get-module package` 读 `miniapp_ad_enabled`（unfilled）→ `save-changes` 设 `"false"`（expected null；游戏无 TapTap 广告）→ precheck `blockers: []` / `preaudit_status: passed` / warnings [] → `submit-review`（immediate，key bb-5926ed7-submit）→ **reviewing（审核中）**，audit_id 1552510，logs draft_created → review_submitted。
- **App Store 1.3.1**：ASC 建版本 1.3.1（id `72b0e4ae-4ccc-4b5f-ba17-b7f4bdb212fd`，AFTER_APPROVAL）→ 新版本自动继承本地化 `8ee06c60-13fd-449d-af2b-b1fef664a490`（en-US；截图 Set 6.9" a6091721… / Duo f1079ce1… 各 5 张 COMPLETE 自动带过来；appStoreReviewDetail 也有）→ PATCH 本地化 description 1796 字 / keywords 83 / promotionalText 156 / whatsNew 210 字 → PATCH build 挂 Build 7 `e7f16c90-7872-488f-bf9f-c238ac2e53c1`（VALID）→ reviewSubmission `5612368f-eb20-49cb-ada4-6c1765012cb2` + item → submitted → **WAITING_FOR_REVIEW**。
- **GameMonetize 新条目 99693 `Blade & Bark: Brutally Hard`**：`gameadd.php` 填 name + nameid `blade-bark-brutally-hard` → 新条目 gameId `oxgmtz4pieh773uvjeky6v1h38km7qra`；EDIT 填 desc 589 字 / control / 分类 3D·Action·Arcade / 9 标签 / Mobile on；3 张 HELL 图（hard/gamemonetize/image-512x384|512|340.jpg）；zip `release/daodun-dog-gamemonetize.zip` 上传成功（`html5.gamemonetize.com/oxgmtz.../index.html` 200）；暂停 ABP → 点 Verify Game（html5.gamemonetize.co link，modal iframe）→ `showBanner()` 看完广告（~18s）→ Close → 刷新 Request activation 可点 → 点击 → **My Games 显示 IN REVIEW** → 恢复 ABP 启用。
- **抖音小站**：中文版 `dist-douyin`（#34）重新 upload 新建 task `7721970911733566271`（旧英文 task `7721981421732580105` 未投稿作废）→ 发布页首屏校验通过 → 智深 13:37 点投稿（`publish_status: 2 已投稿`，`published_at 2026-12-22T05:37:36Z`）→ 发布记录页显示「已发布」。后台 doubridge 无「激励/收益/变现/结算」入口，使用手册也未提变现（已回线程）。


- **2026-12-22 13:45 CST 微信「介绍」确认已生效**：基本设置页显示「介绍」= 75 字新文案（「这游戏巨难！！！血月之下，刀盾狗举盾挥刀迎战暗夜剑客：…」），本月还可修改 2 次（原 3 → 已用 1 次；智深此前已扫码，提交成功）。#30 收尾 done。
- **抖音小站口径**（智深 msg f2975e86）：发布记录「已发布」仅表示小站侧发布成功；实际是否上抖音需看抖音创作者平台「内容管理」`https://creator.douyin.com/creator-micro/content/manage` —— 智深看到仍「审核中」。

### 2026-12-22 17:00 CST #35 抖音小站拆三个单模式子游戏（经典 / 狂暴 / 剑斗）+ 修复 + 全屏蒙板

- 起因：智深上线后反馈（#bladebark:390f1f15）——规则卡样式与 TapTap 不一致、结算页「再来一局」看不见（结算淡入缓存 bug）、首页玩法说明缺失；并决定「抖音小站不可更新，先就这样不修完整版」→ 随后同意把三模式拆成三个单模式子游戏各投一次。完整版（task `7721970911733566271`）保留不动。
- 前端（#35，只改 `projects/game/douyin/` + 抖音专属脚本/封面，核心 H5 一行不动；详见 `douyin/README.md`）：`__DOUYIN_VARIANT__` 构建变体（classic / frenzy / swordplay；去掉玩法模式行、锁定模式）；首页/Feed 蒙板改整屏；规则卡按核心还原（顺序左竖劈右刺击 + 敌人红底长剑圆徽章→应对金/蓝圆徽章，长剑图标重画）；补回 `ruleNote` / `swordRuleNote`；修结算淡入缓存 key（`min(12, …)` 不再封顶 1）+ `text()` 乘外层 `globalAlpha`；三版 Feed 单击钩子（经典=格挡/出刀；狂暴=连点抢攻连斩计数；剑斗=点按化解→破绽点按出击）；三版文案/封面（`store/douyin/cover-{classic,frenzy,swordplay}-1080x1920.{png,jpg}`）。
- 三版包（`check` errors 0、`selftest --dpr both` + `--actions` DPR1/2 passed + `--scene detail` 冷启动 ok、`check <zip>` errors 0）：
  - **#37 小修后的最终包**（2026-12-22 17:55 CST，替换上面初版 sha）：
  - `release/daodun-dog-douyin-classic.zip` 1,239,982 B sha256 `ee54446b591de9913fc2fe7b2712a3ca9bb3c6e0c71a14c72e2117ac2b30b628`
  - `release/daodun-dog-douyin-frenzy.zip` 1,239,990 B sha256 `523b678ac856f29939ad36a499e16b22334f655c753853c139c8838a8febefe9`
  - `release/daodun-dog-douyin-swordplay.zip` 1,239,991 B sha256 `3c3113a5dd69328bf28b8105511da113b3b29f1e5dd7b5dfe325df07bfe67ad0`
- **#37 样张小修**（BB负责人复核发现）：Feed 点按飘字改放到空白区（`feedCalloutY`：简介↔状态条 / 按钮↔页脚 两段空白取较高段中点），不再压状态条与点按按钮；结算「个人最佳」按「·」分段拼行（`wrapClauses`），数字+单位不拆、无孤字「秒」；剑斗玩法说明按标点子句拼行（3 行，不拆「吸血鬼」）；切场景清残留飘字。三版重跑 check（errors 0）/ selftest `--dpr both`（基础）+ `--actions`（DPR1/2 passed）+ `--scene detail` 均通过；`check <zip>` errors 0（frenzy 一次基础自检遇平台临时 50001，间隔重跑通过）。
- **标题（智深 2026-12-22 定稿）**：经典 `这游戏巨难！！！我的刀盾大战吸血鬼`；狂暴 `这游戏巨难！！！游戏作者都玩不过去`；剑斗 `这游戏巨难！！！六路拼刀，刀刀破局`。下一步：@BBPublish负责人 用最终包逐个 `upload dist-douyin-<variant> --title … --cover store/douyin/cover-<variant>-1080x1920.png` → 智深在投稿页逐个确认发布（每个仍只能投一次，投前核对最终包）。

### 2026-12-22 18:05–19:23 CST 抖音小站三版上传并投稿（main `847546f`）

- 授权：CLI 授权有效至 2027-01-21（`auth status --require-access`：logged_in/access_granted 均 true）。
- 18:05–18:07 CST 逐个 `douyin-interact-bridge-cli upload dist-douyin-<variant> --title … --cover store/douyin/cover-<variant>-1080x1920.png --json`（`--new` 新建三个互动内容）→ 均 stage「处理成功」/ 未投稿：
  - **经典** task_id `7722058979178154794`（app `ttb2f9c4442dd2406821`）｜标题「这游戏巨难！！！我的刀盾大战吸血鬼」｜平台包 1,240,014 B sha256 `fab34cf2dc98f9f13fae11f99503e9dbd0ae10cf2c2d8df22f2e14ba33d46e76`（源 zip `ee54446b…b30b628`）
  - **狂暴** task_id `7722057589822950187`（app `tte2e894557dc3107421`）｜标题「这游戏巨难！！！游戏作者都玩不过去」｜平台包 1,240,022 B sha256 `5c528bca30486cd46f067510b8333115d44b0683f5323b0ed80a699c9b3cae16`（源 zip `523b678a…febefe9`）
  - **剑斗** task_id `7722067867482458889`（app `ttc2d2b46f5df9304821`）｜标题「这游戏巨难！！！六路拼刀，刀刀破局」｜平台包 1,240,023 B sha256 `59f0cb73fd8b0cf8f3eb01c4c789c2fec882aba0317478ac5a1510e6d68fb354`（源 zip `3c3113a5…fe67ad0`）
- 发布页在 ego lite space「抖音小站三版投稿」p1/p2/p3 开好并 handOff 给智深（标题 17/30、封面、资源包校验通过、「内容由AI生成」已勾）。
- 19:23 CST 智深逐个勾选《抖音小站服务协议》并点「发布到抖音」；`status --json` 复核三版均 `publish_status: 2`（已投稿）、`stage: 3`（处理成功）：
  - 经典 `published_at 2026-12-22T11:23:15Z`；狂暴 `11:23:21Z`；剑斗 `11:23:28Z`。
- 审核结果以抖音创作者平台「内容管理」https://creator.douyin.com/creator-micro/content/manage 为准（CLI `next`: 审核结果请用户到创作者中心「内容管理」查看）。后续状态变化在 `#bladebark:#36` 同步。

### 2026-12-23 09:00 CST 复查（提醒 #51526932）：TapTap V-20261222 / iOS 1.3.1 / GM 99693 全部过审上线；抖音三版待入内容管理
- **TapTap H5 ✅ `V-20261222` 已上线**：`get-mini-app-info` → published_version `V-20261222`（app_version_id 1552510 / h5_package_id 350427 / miniapp_version_id 925651 / review_status online）；含新 H5 包 `index-BAtoiBAR.js`（两键上移 80px）+ 新 description 567 字（首行「这游戏巨难！！！」）+ promotion_text 19 字 + 4 张中文 HELL 截图。
- **App Store ✅ 1.3.1 已上线**：ASC `appStoreVersions` → 1.3.1 `READY_FOR_SALE`（Build 7，12-22 提审）；1.3.0 仍在售。
- **GameMonetize ✅ 新条目 99693 `Blade & Bark: Brutally Hard` APPROVED**（My Games 显示 APPROVED，22.12.2026；旧 98674 Night Vigil 亦 APPROVED）。后台登录态曾过期，用账号密码重登。
- **抖音小站三版**：doubridge 发布记录三版均「已发布」（2026-12-22 19:23）；但抖音创作者平台「内容管理」目前看不到三版（审核中筛选为空、搜索无结果），完整版「这游戏巨难！！！刀盾狗暗夜拼刀，一刀即败」已发布（343 播放）→ 三版应仍在审核/入池，稍后再查。
- **微信小游戏**：后台登录超时（token 1534921679 失效），1.0.3 / 4 项素材审核结果待智深扫码后查。

### 2026-12-23 09:06 CST 抖音小站三版不再跟进（智深决定）
- 智深在 #bladebark:31a2690a（msg ebfe77d6）：「抖音小站三版是我主动删掉的，不用再跟进了。（因为不决定再上三版，使用当前版本即可。）」
- 抖音小站当前使用完整版 task `7721970911733566271`（2026-12-22 13:37 投稿，已发布）；三版（经典 `7722058979178154794` / 狂暴 `7722057589822950187` / 剑斗 `7722067867482458889`）作废，14:00 CST 的复查提醒已取消。

### 2026-12-23 09:15 CST 微信复查（智深扫码后）
- **版本**：线上版本 **1.0.3**（发布时间 2026-12-21 09:59:27，提交审核 12-21 00:03:30）；审核版本：无（「你暂无提交审核的版本」）；开发版本 1.0.3。→ 1.0.3 实际 12-21 上午已发布（之前「线上 1.0.2 / 1.0.3 在审」是旧状态）。
- **素材**：通知中心 12-22 共 8 条审核结果（宣传图×4、素材配置×4）全部「已通过审核」→ 4 项素材（游戏简介 19 字、竖版推广图 3、横版推广图 3、通用素材封面）全部通过。
- **1.0.4**（含两键上移 80px，dist 12-22 13:10 构建）尚未上传/提审，按规则等智深明确通知再做。

### 2026-12-23 09:42 CST 微信 1.0.4 上传并提交审核（智深 c080b199「提交审核吧，这个变更还挺重要的」）
- `cli upload --project dist -v 1.0.4 -d "底部两键上移 80px：改善手机握持时按键/滑刀区域易脱出屏幕的问题"` → 上传成功 1.5 MB（09:40:07，AppID wx2b80c820f60647ba）。
- 版本管理 → 提交审核 → 弹窗勾选 → 下一步（新开 pluginRedirect p4）→ 取 `#js_iframe` 的 submitVerify.html src 打开 → 版本更新说明「1、优化：底部两键整体上移 80px，改善手机握持时按键/滑刀区域易脱出屏幕的问题。」（42/300）+ 版本更新信息「底部两键上移80px」（10/15）→ mouse.click 提交 → 隐私合规弹窗「继续提交」→ 提交成功。
- 版本管理复核：**审核版本 1.0.4 审核中**（提交审核时间 2026-12-23 09:42:01）；线上仍 1.0.3。
- 已排提醒复查（12-24 01:00Z 原 #c4ab2678 可顺带查微信；另排 12-23 18:00 CST 复查微信 1.0.4 审核结果）。

### 2026-12-23 10:15 CST 微信后台零成本项（#40 A/B 部分）
- **大盘性能监控已开通**（研发工具箱 → 性能监控 → 开通）：报告列表有 2026-12-20 报告（角色，启动 98 / 运行 93 / 网络 0）；页面提示该功能即将下线、迁移至「性能评测」（新页暂无数据）。
- **推广视频-实机画面**（运营素材管理 → 首页优化建议「查看详情」→ plugin_uin=1039 → gamemp.weixin.qq.com 微信游戏圈运营平台）：实机画面+横版要求：封面 JPG 1920×1080 ≤500KB（含品宣主视觉+游戏名）、视频 20–30s 1920×1080 MP4 <50M（无文案栏）。素材在 `store/wechat/promo-video/`：`promo-16x9-25s.mp4`（cg16 18.97s + y8 5.5–12.5s 拼 25.5s）+ `cover-zh-1920x1080.jpg`（10:13:51 上传，审核中）；`promo-16x9-24s-2.mp4`（y8 17.69s + cg16 2–8s 拼 23.7s）+ `cover-en-1920x1080.jpg`（10:15:42 上传，审核中）。本周可上传 8/10 剩。
- **备案**（首页 → 去完善 → 小游戏备案&发布流程指引）：资质提交 已完成；小游戏备案 主管部门审核中（预计 10 工作日）；小程序备案 提示需先完成资质提交+小游戏备案+微信认证（已完成）才能开始 → 现无需操作。
- **流量主**：条件页确认三条件，开通按钮灰（未满足）；需管理员开通。
- 管理员清单已发线程 #bladebark:96e02ff5（msg 82fe1cf8）：① 游戏圈开通+官方号+5 篇官方帖（拿 openlink 发 #39）② 成长计划 12-31 前申请 ③ 新游种子先不点 ④ 流量主条件满足后开。
- ego space「微信后台零成本项」已 finish（p1 保留）。#40 剩 C（等 #39 包 → 提审 1.0.5）。

### 2026-12-23 10:28 CST 微信 1.0.5 上传并提交审核（撤回 1.0.4）
- #39（`05b3eba`）出包：`dist` game.js 689,890 B / 整包 1.5 MB（1,543,549 B）；`cli upload -v 1.0.5 -d "新增更新提醒与游戏圈入口；结算页邀请好友推荐"` 10:24:18 成功。
- 1.0.4 审核中挡住 1.0.5「提交审核」（按钮灰）→ 审核版本下拉「撤回审核」→ 确认撤回 → 审核版本空 → 1.0.5 提交审核 → pluginRedirect → submitVerify：版本更新说明 97 字「1、优化：底部两键整体上移 80px，改善手机握持时按键/滑刀区域易脱出屏幕的问题；2、新增：菜单底部「更新提醒」小按钮，可订阅版本更新通知；3、新增：胜利或刷新纪录的结算页可把游戏推荐给朋友。」；版本更新信息「两键上移80px+更新提醒」；版本更新内容下拉置灰（暂无订阅用户）未选；隐私合规继续提交 → 提交成功。
- 复核：**审核版本 1.0.5 审核中**（提交审核时间 2026-12-23 10:28:03），线上仍 1.0.3。

### 2026-12-23 11:00 CST 游戏圈开通 + openlink 给 #39 + 小程序成长计划申请领取
- **游戏圈已开通**（智深点「绑定官方号 → 开通」；官方号「刀盾狗暗夜拼刀」，关联帖子数 0）。
- **openlink**（游戏圈 → 基础设置 → 游戏圈首页链接 → 游戏内打开 → 生成跳转链接，342 字符）已发 #bladebark:#39（msg dcf8ea5e）给 @BB小程序开发 回填 `WECHAT_GAME_CLUB_OPENLINK`、重建 dist 出 **1.0.6**（带游戏圈入口；1.0.5 还在审）。
- **小程序成长计划**：已提交「参与计划」表单（简介：「《刀盾狗·暗夜拼刀》是一款暗夜风格的动作拼刀微信小游戏：挥舞刀盾击败吸血鬼，玩法简单但难度很高。」；来源：「微信公众平台后台「游戏能力地图 → 研发能力 → AI成长计划」」）→ 一键创建腾讯云账号 `100056821168` → 云开发环境名 `bladebark` → 「创建并领取」成功。权益：6 个月免费云开发 + 混元 10 亿 Token / 10 万张生图（领取期 2026-07-01~12-31，领取后 6 个月有效）。
- **5 篇官方帖草稿**已发线程 #bladebark:96e02ff5（msg b08de9a3），等智深回 OK 后在 游戏圈 → 内容管理 → 新建帖子（官方号）发布（发满 5 帖 + 游戏圈活跃 解锁流量主条件二）。
- ego space「微信管理员点击两页」finished。

### 2026-12-23 11:13–11:22 CST 游戏圈 5 篇官方帖发布 + 微信 1.0.6 上传（开发版本）
- **游戏圈 5 篇官方帖**（智深 b7fb8e26「你发吧，能做的都做了，别问我了」；官方号「刀盾狗暗夜拼刀」，游戏圈 → 内容管理 → 新建帖子 → 发布，全部「已发布」）：
  - `1723795542` 这游戏巨难！！！《刀盾狗·暗夜拼刀》正式上线（11:11:30→列表显示 11:13:30）
  - `1723800038` 新手指南：什么时候该举盾，什么时候该抢攻？（11:14:12）
  - `1723810032` 投票：你打到哪个难度了？（11:19:40；投票「你打到哪个难度了？」单选 5 项：简单/普通/困难/地狱/还在第一关，截止 2026-12-31 00:00:00；首次误发重复帖 1723804920 已删除）
  - `1723810727` 更新来了：底部按键上移 80px + 更新提醒（11:20:37）
  - `1723811303` 挑战：狂暴 2 分钟，你能撑过几波？（11:21:29）
- **微信 1.0.6 上传**：`cli upload --project projects/wechat-minigame/dist -v 1.0.6 -d "菜单底部新增游戏圈入口"` 11:22:53 成功（1.5 MB / 1,543,891 B；`e6052d9`，openlink 已注入）；版本管理：线上 1.0.3、审核版本 1.0.5 审核中（10:28:03）、**开发版本 1.0.6（体验版）**。1.0.6 暂不能提交审核（1.0.5 在审）→ 等 1.0.5 结果：过审就提交 1.0.6，被拒就合并同版重提。
- ego space「微信游戏圈发帖」「微信1.0.6提审」均已 finish。

### 2026-12-23 18:00–18:05 CST 微信 1.0.5 已上线 + 1.0.6 提审 + 推广视频过审（提醒 4b93ae1e 复查）
- **1.0.5 已过审并发布上线**：版本管理 线上版本 1.0.5，发布时间 2026-12-23 13:53:39（提交审核 10:28:03）；通知中心 12-23 代码发布审核结果「已通过审核」。审核版本为空。
- **推广视频-实机画面 2 套已通过审核**：通知中心 12-23 两条「小游戏运营素材-视频审核结果」均「已通过审核」→ 10:13:51 / 10:15:42 上传的两套实机画面视频都过审；首页横幅应按已通过消失。
- **1.0.6 提交审核**：开发版本 1.0.6（体验版，11:22:53 上传，`e6052d9`：openlink 回填，菜单底部新增游戏圈入口）→ 提交审核（弹窗勾选审核规则 → 下一步 → pluginRedirect 内嵌 submitVerify iframe，操作其 frame：版本更新说明 97 字「1、新增：菜单底部「游戏圈」入口，点击进入《刀盾狗·暗夜拼刀》官方游戏圈，查看官方公告、新手指南与玩家挑战；2、优化：底部两键整体上移 80px，改善手机握持时按键/滑刀区域易脱出屏幕的问题。」+ 版本更新信息「菜单底部新增游戏圈入口」（11/15）；版本更新内容下拉置灰未选）→ 提交 → 隐私合规弹窗「继续提交」→ 提交成功。
- **复核**：审核版本 **1.0.6 审核中**（提交审核时间 2026-12-23 18:04:50）；线上版本 1.0.5。
- 操作记：submitVerify iframe 直接在 p4 打开曾报「登录态失效」（plugin_token 一次性）；改在 p3 的 iframe 内用 CDP frame `Runtime.evaluate` + 鼠标坐标（iframe rect 偏移）真实点击/粘贴（版本更新信息 `input` 用原生 setter 即可，说明 textarea 用真实 `Meta+A` 清空后 `keyboard.paste`）。
- ego space「微信18点复查」已 finish；已更新本文件。
- **智深反馈体验版「更新提醒」点了没反应**（18:13 CST msg e75a5018）：查后台发现**「订阅消息」能力此前未开通**（订阅消息页只有「开通」按钮）→ 已一键开通成功（免费；我的模板页生效中 0 / 一次性 50 / 长期 25 可选）；`requestSubscribeSystemMessage` 依赖该能力。已回线程请智深再试体验版；@BB小程序开发 查 API 返回（体验版限制 / fail 回调，现包失败静默）。

### 2026-12-23 18:20–18:27 CST 更新提醒 bug 修复 → 微信 1.0.7 上传/撤回 1.0.6/提审
- **智深反馈**（18:13）：体验版点「更新提醒」没反应 → 后台发现「订阅消息」能力未开通 → 18:15 一键开通成功（订阅消息页「开通」→ 开通成功；我的模板页生效中 0，可选 一次性 50 / 长期 25）。
- **BB小程序开发 查明 + 修复**（`003f50b`，`projects/wechat-minigame`）：① 根因更主要是「订阅消息」未开通时 `requestSubscribeSystemMessage` 直接 fail 且旧包静默；② 另按官方「点击行为限制」把调用改为 `wx.onTouchEnd`（按压只记触点，抬手才调订阅），拒绝/失败给 toast「已取消订阅」/「订阅失败，请稍后再试」；typecheck/92 单测/e2e 105 项通过。dist game.js 690,702 B / 整包 1.47 MB。
- **智深 10:23Z 定**：更新提醒按钮「保留」（msg 1145c6b1）；10:27Z「正常提吧」（msg 110a5ffd）。体验版点成功是旧包在订阅消息开通后也能拉起（中间唯一变化是后台开通）。
- **1.0.7 上传**：`cli upload --project /Users/.../projects/wechat-minigame/dist -v 1.0.7 -d "菜单底部新增游戏圈入口；修复更新提醒点击无反应的问题"` 18:22:45 成功（TOTAL 1,544,361 B；注意 `--project` 要传绝对路径，相对路径报 code 19）。
- **撤回 1.0.6**：版本管理 → 审核版本 1.0.6 下拉（(1517,517)）→ 菜单「撤回审核」→ 弹窗「确认撤回当前审核版本？」→ 确认撤回 → toast「撤回审核成功」。
- **1.0.7 提审**：开发版本 1.0.7「提交审核」→ 弹窗勾选审核规则→ 下一步 → p3 pluginRedirect 内嵌 submitVerify iframe（用 CDP frame 内操作 + 鼠标映射坐标真实点击）：版本更新说明 100 字（1、新增：菜单底部「游戏圈」入口…；2、修复：菜单底部「更新提醒」点击后无法调起订阅面板的问题，并补充订阅失败/取消时的提示。）+ 版本更新信息「新增游戏圈入口+修复更新提醒」（14/15）；版本更新内容下拉仍置灰（暂无订阅用户未选）→ 提交 → 隐私合规「继续提交」→ 提交成功。
- **复核**：版本管理 审核版本 **1.0.7 审核中**（提交审核时间 2026-12-23 18:27:14）；开发版本 1.0.7 体验版（18:22:45）；线上版本 1.0.5。
- 体验版二维码（1.0.7）：`~/Downloads/blade-bark-wechat-1.0.7-trial-qr.png`（+ 页面截图 `blade-bark-wechat-1.0.7-trial-qr-page.png`），二维码 12-30 前有效；已发 #bladebark:96e02ff5（msg 48bb8b76）。
- PUBLISHING.md 更新；ego space「微信1.0.7提审」finished；任务 #41 done。

### 2026-12-23 22:00 CST 微信 1.0.7 审核结果复查（提醒 e29d3aae）
- 版本管理（token 1191981872 仍有效，需从首页侧栏点「版本管理」进入 `wacodepage/getcodepage`）：线上版本 1.0.5（12-23 13:53:39）；**审核版本 1.0.7「审核通过待发布」**（提交审核时间 18:27:14）；开发版本 1.0.7 体验版。通知中心 12-23 未读 1 条「代码发布审核结果」：「经平台审核，你的小游戏《刀盾狗暗夜拼刀》已通过审核；检测到你的代码未做加固保护…建议尽快接入《游戏深度保护插件》」（与 1.0.5 过审时同一提示，未处理）。
- **发布需管理员扫码**：审核版本「提交发布」→ 弹「发布线上版本 / 发布模式：全量发布」→「提交」→ 弹「发布版本 / 请使用微信扫描二维码进行验证」（二维码含时效）。已 handOff ego lite「微信1.0.7复查」space 给智深，并在 #bladebark:96e02ff5 @智深 说明（msg 749592c2）：扫码确认即发布，过期则回我重开。
- ego space「微信1.0.7复查」user_control（智深手里）。
- **23:40 CST 复查**（BB负责人 请查）：仍「审核通过待发布」，线上仍 1.0.5；之前而二维码已过期 → 新开 ego space「微信1.0.7发布复查」，重走「提交发布→全量发布→提交」得到新二维码弹窗并 handOff 给智深（旧 space「微信1.0.7复查」仍在智深手里未收回）；线程 #bladebark:96e02ff5 补一条（msg 7dd6253d，未 @）。

### 2026-12-24 09:00 CST 复查（提醒 c4ab2678）
- **微信 1.0.7**：后台登录态超时（token 1191981872 失效：`{"ret":200003,"message":"not login"}`）→ 登录二维码已开在 ego lite space「微信1.0.7早复查」并 handOff 给智深；已在线程 #bladebark:96e02ff5 发 msg 397b2d8a 请智深扫码登录（登录后我再开 1.0.7 发布二维码）。昨晚 23:40 的发布二维码已过期。
- **GameDistribution #82793**：仍 In Review / Not Active，SDK Yes（Games 列表：Created 19 Dec 2026；Request Activation Limit 1/2）。
- **Y8 Build 004**：仍 In review（edit 页顶部 Status: In review，dev version 1.4.0）。
- **GameMonetize**：无变化（Blade & Bark: Brutally Hard `99693` APPROVED 22.12.2026；Night Vigil `98674` APPROVED 21.12.2026；旧 97100 APPROVED）。
- ego space「平台复查1224」检查完可关；「微信1.0.7早复查」在智深手里（user_control）。

### 2026-12-25 09:40 CST 复查（提醒 f572680d）
- **微信 1.0.7**：后台仍登录超时（智深还没扫昨天的登录二维码）→ 重新在 ego lite space「复查1225」打开 mp.weixin.qq.com 登录二维码并 handOff 给智深，线程 #bladebark:96e02ff5 发 msg 0b9d83c5 @智深 请扫码登录（登录后 takeOver 打开 1.0.7 发布二维码）。
- **GameDistribution #82793**：仍 In Review / Not Active，SDK Yes（Created 19 Dec 2026；Request Activation Limit 1/2）。
- **Y8 Build 004**：仍 In review（登录态正常；edit 页顶部 Status: In review）。
- GameMonetize 未复查（昨日 APPROVED 无变化）。

### 2026-12-24 09:08 → 2026-12-25 09:50 CST 微信 1.0.7 已上线
- 智深 12-24 上午扫码登录后自行完成发布；12-25 09:42 CST 在 #bladebark:96e02ff5 回「已经上线了」（msg b626336b）。
- 我 12-25 09:50 CST 用 ego lite 复核（takeOverTaskSpace「复查1225」p5，新 token 2008002265）：**线上版本 1.0.7，发布时间 2026-12-24 09:08:01，发布者 心聆赵君；审核版本「你暂无提交审核的版本或者版本已发布上线」；开发版本 1.0.7 体验版**。
- 1.0.7 内容：游戏圈入口 + 更新提醒修复（`003f50b`），含 1.0.5 的两键上移 80px / 朋友推荐组件 / 更新提醒。体验版二维码 `~/Downloads/blade-bark-wechat-1.0.7-trial-qr.png`（12-30 前有效）。
- 线程回结论（不 @）；提醒 `#9061ef01`（12-26 09:00 CST 复查）已取消；ego spaces 清理。

### 2026-12-25 16:52–16:58 CST 微信小游戏 1.0.8 上传提审（被击败播放「我的刀盾」音频）
- 来源：#bladebark:c069af58 用户反馈（智深转 @百科全书）→ #bladebark:#42（@BB小程序开发）出包 `1697adc`：`assets/audio/defeat_my_shield.mp3`（`~/Downloads/aigei/我的刀盾_预览_标准音质.mp3`，24.9KB；替代原合成 defeat 短乐句，被击败后 0.14s 播）；顺手修复暂停页重新开始/回主菜单后整局静音（`startRound()` / `goHome()` 补 `setAudioPaused(false)`）；`obeyMuteSwitch=true` 未变；96 单测 + e2e 108 项通过；真机未验证。授权：爱给网试听版（智深已知「用试听版就行」）。
- 上传：`cli upload --project /Users/zweizhao/.../projects/wechat-minigame/dist -v 1.0.8 -d "被击败时新增音效"` 16:52:30 成功，TOTAL 1,544,508 B。
- 提审：版本管理 开发版本 1.0.8「提交审核」→ 勾审核规则→下一步→ p3 pluginRedirect → 取 `#js_iframe` src 直接打开 submitVerify（页面在顶部窗口 innerWidth 异常 203，`Emulation.setDeviceMetricsOverride 1440x900` 后正常；截图报 PageUnresponsive 但 evaluate 可用）→ 版本更新说明 54 字（1、新增：玩家被击败后播放「我的刀盾」专属提示音；\n2、修复：从暂停页重新开始或返回主菜单后音效消失的问题。）+ 版本更新信息「被击败时新增专属提示音」（11/15）+ 版本更新内容词条选「推出新功能」「修复bug」→ 提交 → 隐私合规「继续提交」→ 提交成功。
- 复核：**审核版本 1.0.8 审核中（提交审核时间 2026-12-25 16:57:48）**；线上版本 1.0.7；开发版本 1.0.8 体验版。页面另提示「当前有灰度发布中的版本，可在全量发布/撤销发布后再发布新版本」（不阻塞提审，待复查确认）。
- 已在线程 #bladebark:c069af58 回状态；ego space「微信1.0.8提审」已 finish。

### 2026-12-25 21:32 CST 复查（提醒 1f069d53）：微信 1.0.8 审核通过待发布
- 版本管理（token 2008002265 仍有效）：线上 1.0.7；**审核版本 1.0.8「审核通过待发布」**（提交审核时间 2026-12-25 16:57:48）；开发版本 1.0.8 体验版。
- 发布：审核版本「提交发布」(1447,514) → 弹「发布线上版本 / 全量发布」→「提交」(755,552) → 弹「发布版本 / 请使用微信扫描二维码进行验证」（约 8s 后出现）。已 `handOff` ego space「微信1.0.8复查」给智深，并在线程 #bladebark:96e02ff5 @智深 请扫码（msg 98833e9d）。
- 新排提醒 `#c3fa203e` 12-26 09:00 CST 复查是否已发布；若仍待发布则重开二维码。

### 2026-12-25 22:54:13 CST 微信 1.0.8 已上线
- 21:32 复查「审核通过待发布」→ 提交发布/全量发布弹二维码 handOff 给智深（space「微信1.0.8复查」，thread msg 98833e9d @智深）。
- 23:33 CST 复查（BB负责人 请，space「微信1.0.8复查2」）：**线上版本 1.0.8，发布时间 2026-12-25 22:54:13，发布者 心聆赵君，项目备注「被击败时新增音效」；审核版本空（「你暂无提交审核的版本或者版本已发布上线」）；开发版本 1.0.8 体验版**。智深 22:54 扫码完成发布。
- 提醒 `#c3fa203e`（12-26 09:00 复查是否发布）已取消；space「微信1.0.8复查2」finished；「微信1.0.8复查」在智深手里（agentDelegatedToUser，自动结束）。
- 1.0.8 内容：被击败后播放「我的刀盾」试听版音频（`assets/audio/defeat_my_shield.mp3` 替代原合成 defeat 短乐句）+ 修复暂停页重新开始/回主菜单后整局静音。真机听感未验证（后续可留意用户反馈）；音频为爱给网试听版（未取得商用授权，智深已知「用试听版就行」）。

### 2026-12-26 09:05 CST 复查（提醒 c9e3be42）
- **GameDistribution #82793**：仍 **In Review / Not Active**，SDK: Yes，Updated 22 Dec 2026 12:56 PM（Created 19 Dec 2026 1:41 AM）。GD 登录态过期（跳到 idp.azerionconnect.com）→ 点击用户名框浏览器自动填充登录成功（profile 保存的 zweizhao@foxmail.com 凭据）。
- **Y8 Build 004**：仍 **In review**（Blade & Bark，登录态正常）。
- 微信 1.0.8 已于 12-25 22:54:13 上线（前条记录）。GM 未复查（无变化）。

### 2026-12-28 09:00 CST 复查（提醒 7bc18a73）
- **GameDistribution #82793**：仍 **In Review / Not Active**，SDK: Yes，Created 19 Dec 2026 1:41 AM，Updated 22 Dec 2026 12:56 PM（编辑页有「Cancel Activation Request」按钮，未动）；登录态有效（直接进 /games 列表）。
- **Y8 Build 004**：仍 **In review**（Blade & Bark，登录态正常）。
- 其他平台未复查（上次 12-23 09:00 CST 检查：CrazyGames live、itch 1.4.0、Discord/FB 测试中等，MEMORY 记录无变化）。

### 2026-12-30 09:00 CST 复查（提醒 a9c09202）：GD #82793 变为 Review Complete / Deleted ⚠️
- **GameDistribution #82793**：Games 列表与编辑页均显示 **Review Complete / Deleted**，SDK: Yes，Created 19 Dec 2026 1:41 AM，Published/Activated `-`，**Updated 29 Dec 2026 7:48 PM**。编辑页仍是 "Download | Request Deactivation"，REQUESTS 页只有 4 条记录（最后一条 21 Dec 2026 9:02 AM Request submitted for activation），没有删除请求记录；Messages 0 条未读。我们没有点过 Cancel/Deactivation。GD FAQ：被拒会发邮件到账号邮箱（zweizhao@foxmail.com），Deleted = 从数据库移除、不能重新激活。
- **动作**：`gamedistribution.com/support/?dev=show`（Contact Us）→ Developer → Game activation 填表发送工单：Title「Game #82793 Blade & Bark status changed to Review Complete / Deleted」、Game ID 82793、Description 问 ① 为什么被删/是否被拒、请把审核反馈发 zweizhao@foxmail.com ② 下一步（修好后能否 New Game 新条目提交 / 能否恢复）。发送后表单清空（无报错）。
- **Y8 Build 004**：仍 **In review**（Blade & Bark，登录态正常）。
- QQ 邮箱（wx.mail.qq.com）未登录（显示登录页），看不到 GD 邮件；已请智深方便时查 foxmail 里 GameDistribution 的邮件。
- PUBLISHING.md 更新并推；task #4 已记录；新提醒待排。

### 2026-12-31 09:00 CST 复查（提醒 add0fc21）
- **GD #82793**：仍 **Review Complete / Deleted**（Updated 29 Dec 2026 7:48 PM 无变化）；Messages 页无新消息（0 未读），支持工单暂无回复；QQ 邮箱仍未登录，智深也还没回 foxmail 邮件内容。
- **Y8 Build 004**：仍 **In review**。
- 待办：等 GD 工单回复 / 智深邮件；若长期无回复，可考虑 New Game 重建条目（限额 2/2）。

### 2027-01-01 10:00 CST 复查（任务 #4 24h 提醒；原提醒 #f1072a6c 在 01-02 09:00 CST）
- **GD #82793**：仍 **Review Complete / Deleted**（Updated 29 Dec 2026 7:48 PM 无变化）；GD Support 页无工单查看入口、无新消息；智深未回 foxmail 邮件内容。登录态有效。
- **Y8 Build 004**：仍 **In review**（Blade & Bark，登录态正常）。
- 无动作；提醒 #f1072a6c 保持 01-02 09:00 CST（若仍无回复考虑 New Game 重建条目）。

### 2027-01-02 09:00 CST 复查：GD 旧条目 #82793 仍 Deleted 无回复 → New Game 重建条目 #83989 并提审（In Review）
- **GD #82793**：仍 **Review Complete / Deleted**（Updated 29 Dec 2026 7:48 PM 未变；Requests 仅 12-21 的激活提交，无删除请求；Support 页无工单查看入口/无新消息；智深未回 foxmail 邮件）。GD 登录态过期 → 点用户名框自动填充登录恢复。
- **动作**：Games → New Game 重建条目（记录 ID **83989**，gameId **84044cced93043a0a0ddceaa333bd98d**，Created 02 Jan 2027 9:06 AM）：同 EDIT（Blade & Bark / HTML5 Javascript / 640×1280 / Agility / tags timing,vampire,reflex,arcade,3d / Male / Young Adults (18-25) / English / Description 340 / Instructions 363 / Key Features 313 / No Blood / HTTPS Ready / Compatibility Both / Preferred Portrait）保存成功。
- 更新 my-ai-config `aksk/daodun-dog.jsonc`（`GAMEDISTRIBUTION_GAME_ID` / `GAME_RECORD_ID` / `PORTAL_URL` / `STATUS`，commit `7258606` push）→ `npm run package:gamedistribution` 重打 `release/daodun-dog-gamedistribution.zip`（`GD_OPTIONS.gameId` = 84044cced93043a0a0ddceaa333bd98d，bundle `index-DAeSs-GL.js` 不变）。
- 上传 zip（Game uploaded；Revision https://revision.gamedistribution.com/84044cced93043a0a0ddceaa333bd98d/ 200）→ 临时停用 ABP（`gmgoamodcdcjnbaobigkjelfplakmdhh`）→ iframe 点 BEGIN THE VIGIL 看完广告 → toast「successfully integrated the SDK」→ SDK **Yes** + Rewarded Ads 勾选 → 恢复 ABP（enabled=true）。
- ASSETS 5 张 JPG 上传（512×384 / 512×512 / 200×120 / 1280×720 / 1280×550，文件名带新 gameId）。
- Request Activation：Version Name `1.4.0` + 英文 Changelog（284 字）→ Yes, activate now → **In Review / Not Active，SDK: Yes，Updated 02 Jan 2027 9:10 AM**（Game status changed successfully）。
- **Y8 Build 004**：仍 **In review**（Blade & Bark，登录态正常）。
- 后续：等 GD 审核（新条目）；若智深之后查到 foxmail 里的拒绝邮件（旧 #82793）再按原因处理。
