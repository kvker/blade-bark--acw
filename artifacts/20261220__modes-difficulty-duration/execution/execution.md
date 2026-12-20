# 执行摘要 — 三模式统一难度 + 时长

## 分支与提交

- 分支：`feat/modes-difficulty-duration`（基于 main `606b5cc`，未合并 main、未推 gh-pages 根路径、未打平台包）。
- 代码提交：`ef652a0`（feat(game): 三模式统一难度+时长选择）。
- 最终提交（含 execution / review 记录）：见任务 `#bladebark:#17` 回复与交付消息（`git log feat/modes-difficulty-duration` 最新一条）。
- artifact：`artifacts/20261220__modes-difficulty-duration`（L2）。

## 改动清单

| 文件 | 改动 |
| --- | --- |
| `src/game/difficulty.ts` | `applyRoundOptions` 三种模式都写 `roundDurationMs = durationSec*1000`；移除 `FRENZY_DURATION_SEC`；新增 `SWORDPLAY_TIMING_SCALE` / `SWORDPLAY_WINDOW_SCALE`，`applyDifficulty` 缩放剑斗 windup/recovery/postBlock/postHit/stagger/gap/perfect/block/grace（普通 = 基准） |
| `src/game/best.ts`（新） | `bestKey`（经典 `难度-时长s`、狂暴 `frenzy-难度-时长s`、剑斗 `swordplay-难度-时长s`）、`legacyBestKeys`（剑斗旧键 `swordplay-难度`）、`readBestFor`、`isBetterBest`、`parseBestRecord` |
| `src/game/timeline.ts` | 剑斗时间线按 `roundDurationMs − endMarginMs` 截断（命中不得晚于回合结束前）；狂暴注释更新（按所选时长铺排） |
| `src/game/swordplay.ts` | `tick` 末尾倒计时到点 → `finishTimeout()`（`defeat` + `lossReason='timeout'`，不产生 `player_hit`）；快照返回真实 `duration` / `remaining`；受击原因类型收紧为 `HitReason` |
| `src/game/types.ts` | 新增 `HitReason`，`LossReason = HitReason | 'timeout'`；`player_hit` / `sword_damage` 用 `HitReason` |
| `src/game/engine.ts` | 只发 `HitReason` 的 `player_hit`（timeout 不会出现） |
| `src/config.ts` | 狂暴/剑斗参数注释更新（时长按所选、剑斗随难度缩放、attackCount 为上限） |
| `src/main.ts` | 三种模式菜单都显示并生效难度/时长（`syncModeUi` 不再隐藏时长行）；`applyRuntimeConfig` 同步 `swordplay` 配置；最佳记录读写改用 `best.ts`；结算最佳行三模式都带 难度+时长；剑斗超时结算（`swordTimeoutEyebrow` / `swordTimeoutSub` 模板填充）；经典/剑斗共用 `renderTimerInto` 倒计时渲染；调试入口新增 `getDuration` / `selectDuration` |
| `src/vite-env.d.ts` | `__daodun` 调试类型补 `getDuration` / `selectDuration` |
| `index.html` | FRENZY 副标题 `COMBO RUSH`；剑斗 HUD 新增 `#sword-timer`（月牙 + 秒数 + 进度条） |
| `src/style.css` | 剑斗模式不再隐藏难度/时长行；`.sword-timer` 样式（最后 5 秒 `is-urgent`）；心形下移到倒计时下方；≤350px 压缩剑斗规则卡与说明，320×568 整页菜单回到视口内 |
| `locales/en.json` / `zh.json`（108 键，键集一致） | `modeFrenzy` FRENZY/狂暴、`modeFrenzySub` COMBO RUSH/连段狂潮、`roundRuleSwordplay` 改为含倒计时规则、`swordRuleNote` 精简；新增 `swordTimeoutEyebrow` / `swordTimeoutSub` / `defeatTimeout` |
| `src/game/best.test.ts`（新）、`difficulty.test.ts`、`frenzy.test.ts`、`swordplay.test.ts` | 见下「验证」 |
| `scripts/e2e.mjs` | 狂暴/剑斗菜单与流程断言更新 + 新增用例，见下 |
| `README.md` | 模式/剑斗/难度/时长章节同步新规则与数值表；单测数 117 |

## 数值与可行性校验（AC-5）

新增单测 `swordplay.test.ts`「难度 %s：默认 30s 内合理操作可打空 10 格血获胜」：自动玩家在每招命中前 ~0.05s（≤ 精准窗口一半）从正确一侧按正确方向滑动，硬直内立即点左键 1 次；四档难度各 20 个种子全部 `victory`（enemyHp 0、hearts 3、strikes 10、damageDealt 10、blocks 0 普通化解次数 0），且最坏种子用时 < 28s。

扩展模拟（200 种子/难度，同样策略，仅用于评估余量，未写入单测时长断言）：

| 剑斗难度（30s） | 获胜 | 最快 | 中位 | 最慢 |
| --- | --- | --- | --- | --- |
| 简单 | 200/200 | 18.82s | 20.48s | 21.85s |
| 普通 | 200/200 | 16.57s | 18.22s | 19.60s |
| 困难 | 200/200 | 12.55s | 13.86s | 14.94s |
| 地狱 | 200/200 | 8.58s | 9.52s | 10.32s |

- 普通 + 30s 一次「精准化解→立即攻击→下一招命中」周期 = postBlockRecovery 380ms + 原间隔 gap 650–1250ms + 前摇 560ms = 1.59–2.19s；首招命中 1.46–1.96s；10 次合计 ≈ 15.8–21.7s（含人类反应余量也明显 < 30s）。
- 简单若沿用节奏 ×2 会需要 31.5–43.3s（打不完），因此简单节奏取 ×1.25 且招式间隔不拉长（设计依据见 design.md §2）。

狂暴时间线平均刀数（50 种子均值，普通难度）：30s = 26.5 刀、60s = 54.8 刀、120s = 110.3 刀、300s = 277.2 刀；经典对照 30s = 15.2 招、300s = 157.0 招。

## 验证

- `npm run typecheck` ✅（0 error）。
- `npm test` ✅：10 文件 **117 项**全过。新增/更新：
  - `best.test.ts`（新）：经典/狂暴/剑斗 `bestKey`、狂暴旧 120s 键重合、剑斗旧键 `swordplay-难度` 回退与迁移、按难度隔离、`isBetterBest`、`parseBestRecord`。
  - `difficulty.test.ts`：剑斗四档数值表（windup 700/560/420/280、精准窗 360/180/135/90、普通窗 840/420/315/210、grace 120/60/45/30、gap、stagger）、核心规则数值不随难度变化、三模式都使用所选时长、默认 normal+30s。
  - `frenzy.test.ts`：移除 `FRENZY_DURATION_SEC=120` 断言，改为三模式沿用所选时长（默认 30s）；新增 30/60/120/300s 各自时间线约束与刀数；四档难度自动玩家在 120s 与默认 30s 局均可获胜。
  - `swordplay.test.ts`：出招分布/招式池改用 300s 长局配置；新增 30s 时间线截断（10–25 招、命中 ≤ 29.8s）；难度实际生效（easy 命中前 0.25s 仍精准 / normal 为普通化解 / hell 太早空挥；easy 0.5s 仍普通化解、normal 太早；hell 0.10s 仅普通化解、normal 精准）；超时判负（timeout、无 player_hit、无 victory、`reviveFromDefeat=false`、快照 remaining 0）；超时结算数据（打 1 格后超时 damageDealt 1 / enemyHp 9）；快照 duration/remaining；四档难度 30s 自动对局 20 种子全胜。
- `npm run build:web` ✅（dist-web：`index-Bhdg_qQU.js` 725.09 kB / `style-DFvDWKkT.css`）。
- `node scripts/e2e.mjs http://127.0.0.1:5174/`（dev server `bb-swordplay-dev`，英文）✅ 全部通过，其中新增/更新：
  - 狂暴：默认 30s；切狂暴后难度/时长仍可见并保留普通+30s；地狱前摇 280 且回合仍 30s；30s 局时间线 12+ 刀、命中 ≤ 29.8s、含快慢刀、连段内无间隙、波间休息；120s 局 >40 刀；1s 速胜结算分桶 `frenzy-normal-30s`（不污染 `normal-30s`）；刷新后保留狂暴 + 30s；方向键切回经典保留 30s。
  - 剑斗：难度/时长可见且默认普通+30s；切地狱 + 60s → windup 280 / perfect 90 / block 210 / grace 30 / stagger 900 / round 60000（10 血 3 心不变），切回普通+30s 恢复基准；390/360/320 三档 GAME MODE 上下结构 + 难度/时长两行可见且在屏内 + 整页菜单（含开始/配乐按钮）不越界；30s 开局 10–25 招且命中 ≤ 29.8s、HUD 倒计时显示 30 且 `aria-valuemax=30`、倒计时与心形不重叠；300s 开局 >100 招且 6 招齐全；2 格血胜利用例分桶 `swordplay-normal-30s`（不再写旧键 `swordplay-normal`）；倒计时 2.6s 用例 HUD 显示 3、剩余 ≤ 2.6；超时判负：`lossReason=timeout`、eyebrow `TIME'S UP`、title `DEFEATED`、sub `you took 0 of 10 blood; 10 left.`、无复活按钮、最佳记录入 `swordplay-normal-60s`；刷新后保留剑斗 + 困难 + 60s（windup 420 / round 60000，时长行可见）。
- 菜单截图（脚本 `~/ .raft/.../tmp/mode-shots.mjs` → `tmp/mode-shots/`）：`{390x844,360x640,320x568}-{classic,frenzy,swordplay}-menu.png` 与 `844x390-{frenzy,swordplay}-menu.png`。修复前剑斗 360×640 菜单 [-6,644] / 320×568 [-41,607] 越界；缩短文案 + ≤350px 压缩后：390 [51,791]、360 [3,635]、320 [2,564]、844×390 [7,381] 全部在视口内，`overX=0`；目视核对 390/320 截图排版正常、无截断。
- 剑斗 HUD 截图：`tmp/mode-shots/sword-hud-{390,320}.png`（60s 局：敌人血条 → 倒计时 60 / 进度条 → 心形；320 宽也在屏内）。
- 未做：真机（iOS/Android）与微信开发者工具实机验证；微信小游戏由 @BB小程序开发 按本规则同步。

## 偏离 / 补充决策

- `FRENZY_DURATION_SEC` 直接移除（而非保留为废弃常量），以免再被误用；相关单测改写。
- 剑斗简单难度节奏倍率取 ×1.25（不是经典的 ×2），且招式间隔不拉长：基于 30s 可完成的可行性计算（见 design.md §2）。
- 剑斗旧存档键 `swordplay-难度` 做「读取回退」而不做写入迁移：不修改玩家已有 localStorage。
- 剑斗超时在 `LossReason` 增加 `'timeout'`，同时拆出 `HitReason`，保证超时不会触发 `player_hit` 的受击表现。
- 英文文案精简了 `swordRuleNote`（原文案 4–5 行导致 320 窄屏菜单越界），规则含义不变；`roundRuleSwordplay` 显式写明倒计时内打空 10 格血。

## 交付与后续（AC-8 / AC-9）

1. 独立子代理 review 完成后把结果写入 `review/review.json`，跑 `node .agents/skills/an-review/scripts/review-task.mjs artifacts/20261220__modes-difficulty-duration` 门禁。
2. PASS 后把最终 commit 与 review 结论发 `#bladebark:#17` 并 @BB负责人 复核。
3. 按智深 msg=7f5fb121「发布前记得 gh pages 让我看一下」与 BB负责人 msg=34597af7：**不提前合并 main / 推根路径 / 打平台包**；由 @BB负责人 复核后把最终 commit 交 @BBPublish负责人 先覆盖 gh-pages 预览并贴链接到 `#bladebark:390f1f15`，智深确认 OK 后再走全面发版（各平台包、iOS、微信提审等）。
4. 主项目落地 commit（`ef652a0` + 本 artifact 提交）出来后 @BB小程序开发 按同一规则同步微信侧（菜单/引擎/存档/结算/规则卡 → 重建 dist）。
