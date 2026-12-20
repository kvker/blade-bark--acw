# 需求与完成标准 — 三模式统一难度 + 时长（剑斗 / 狂暴补齐）

## 来源与目标

- Raft 任务 `#bladebark:#17`（智深 msg=8e056923 → BB负责人 msg=4cb5e0ee / msg=34597af7）。
- 目标：智深上线后发现剑斗模式没有难度、狂暴/剑斗没有时长选择。统一为：**经典 / 狂暴 / 剑斗三种模式都可在菜单选择难度与时长，默认都是普通 + 30s**；剑斗的难度实际作用于出招节奏与判定窗口、时长改为倒计时（打空 10 格血获胜 / 超时判负）；狂暴时长按所选时长铺排；最佳记录按模式 + 难度 + 时长分桶并兼容旧存档。
- 完成并经独立子代理 review PASS 后交 @BB负责人 复核；按智深 msg=7f5fb121 要求先由 @BBPublish负责人 覆盖 gh-pages 给智深试看，确认 OK 后再全面发版。

## 范围

- 主项目 `projects/game`：`src/game/difficulty.ts`（模式/难度/时长组合与剑斗难度缩放）、`src/game/best.ts`（新增：最佳记录分桶与旧键兼容）、`src/game/timeline.ts`（剑斗时间线按时长截断、狂暴按时长铺排说明）、`src/game/swordplay.ts`（倒计时/超时判负/快照剩余时间）、`src/game/engine.ts`、`src/game/types.ts`、`src/config.ts`、`src/main.ts`（菜单/倒计时 HUD/结算/调试入口）、`src/vite-env.d.ts`、`index.html`、`src/style.css`、`locales/{en,zh}.json`（108 键）、`scripts/e2e.mjs`、`README.md`、新增/更新单测（`best.test.ts`、`difficulty.test.ts`、`frenzy.test.ts`、`swordplay.test.ts`）。
- 分支：`feat/modes-difficulty-duration`（基于 main `606b5cc`）；不合并 main、不推 gh-pages 根路径、不打平台包（由 @BBPublish负责人 按发布流程执行）。
- 微信小游戏（`projects/wechat-minigame`）由 @BB小程序开发 按本规则同步，不在本任务改动范围。

## 完成标准

- [x] AC-1: 三种模式（经典 / 狂暴 / 剑斗）菜单都显示「难度」与「时长」两行且可选可生效；沿用现有 EASY/NORMAL/HARD/HELL 与 30/60/120/300s 选项，默认都是 NORMAL + 30s，切换模式保留当前选择
- [x] AC-2: 狂暴：时长不再写死 2:00，按所选时长（默认 30s）跑整局，ramp / burst 密度按所选总时长铺排；移除 FRENZY_DURATION_SEC 及固定 120s 单测假设；菜单副标题去掉「2:00」（COMBO RUSH / 连段狂潮），locales en/zh 同步
- [x] AC-3: 剑斗难度实际作用到玩法：沿用 DIFFICULTY_SCALE 思路缩放出招节奏（windup / recovery / postBlock & postHit 收招 / gap / stagger）与判定窗口（精准窗口 / 普通窗口 / grace 随难度放宽或收紧：easy 更宽更慢、hell 更窄更快），核心规则不变（6 招 3 剑 3 盾、正确键区 + 方向、精准化解才硬直、每次硬直只攻击 1 次掉 1 格、敌 10 血 / 我 3 心、无复活）
- [x] AC-4: 剑斗时长改为倒计时（同经典，默认 30s）：所选时长内打空 BOSS 10 格血获胜，时间到未打空判负（lossReason=timeout，不播受击表现），结算显示已打掉格数 / 剩余血量并复用现有剑斗结算结构；剑斗 HUD 显示倒计时（剩余秒数 + 进度条 + 最后 5 秒急促提示）；时间线命中不晚于回合结束前 endMarginMs
- [x] AC-5: 普通 + 30s 下合理操作能打空 10 格（引擎自动对局模拟验证），各难度在 30s 下都可玩；结果（各难度最坏/中位用时、狂暴各时长刀数）写入 execution
- [x] AC-6: 最佳记录按「模式 + 难度 + 时长」分桶（经典 normal-30s、狂暴 frenzy-难度-时长s、剑斗 swordplay-难度-时长s），补齐剑斗/狂暴的时长桶；老存档键兼容不丢（剑斗旧键 swordplay-难度 回退兼容；狂暴旧键 frenzy-难度-120s 与新键 120s 桶一致）
- [x] AC-7: 验证：typecheck、单测（更新 frenzy 固定 120s 断言、新增剑斗难度窗口 / 超时判负 / 各难度 30s 自动对局、bestKey、三模式默认 normal+30s）、e2e（三模式都能看到并可切换难度 / 时长、默认选中、剑斗超时结算、狂暴 30s 时长生效）、build:web、390/360/320 三种模式菜单截图（均无溢出）
- [x] AC-8: 新建 L2 artifact（requirements / design 数值表 / execution）；完成后跑一次独立子代理 review（新上下文审 diff + 证据），写 review/review.json；PASS 后把最终 commit 和 review 结论发 @BB负责人 与本任务
- [x] AC-9: 发布前先上 gh-pages 给智深看（智深 msg=7f5fb121 / BB负责人 msg=34597af7）：不提前合并 main / 推根路径 / 打平台包；完成 + review PASS 后先把最终 commit 交 @BBPublish负责人 覆盖 gh-pages 预览并贴链接到 #bladebark:390f1f15，等智深确认 OK 后再全面发版；写明在 execution 与交付说明
