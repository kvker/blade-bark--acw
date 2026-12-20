# 独立 Review 报告 — 剑斗改版：时长 = BOSS 血量档 + 不计时至死方休

- 审阅对象：仓库 `/Users/zweizhao/project/self/blade-bark--acw`，分支 `feat/modes-difficulty-duration`，代码提交 `bc5e36c`（基线 `791da68`），artifact 文档提交 `895ca86`；工作区仅有实现者对 `artifacts/.../execution/execution.md` 的一处未提交 commit 号补记（非代码）。
- 审阅方式：全新上下文独立子代理，未参与实现。重读 `requirements/requirements.md`（AC-1..AC-7）、`design/design.md`、`execution/execution.md`，逐文件审阅 `git diff 791da68..bc5e36c`（12 文件 +526/-288，全部位于 `projects/game`），亲自复跑全部验证命令，并用独立脚本/独立 Playwright 用例复核关键数值与布局。
- 结论：**PASS**（AC-1..AC-7 全部 PASS；门禁 `review-task.mjs` 退出码 0，Archive gate PASS）
- Review digest：`b052df6d14daf341df7c1784688fe712ac7f5f535a0b0d9c6d74ca00271afcc4`
- 机器记录：`review/review.json`（以此为准）；`reviewedAt = 2026-12-20T13:53:30Z`

## 一、审阅范围

`git diff --name-only 791da68..bc5e36c` 仅以下 12 个文件（全部 `projects/game/**`）：

- 源码：`src/game/difficulty.ts`、`src/game/swordplay.ts`、`src/game/timeline.ts`、`src/main.ts`、`src/style.css`、`index.html`
- 文案：`locales/en.json`、`locales/zh.json`、`README.md`
- 测试/脚本：`src/game/difficulty.test.ts`、`src/game/swordplay.test.ts`、`scripts/e2e.mjs`

未改动：`projects/wechat-minigame/**`、`artifacts/_archived/20261220__modes-difficulty-duration/**`、平台包 / dist 产物、`main` 分支（仍为 `606b5cc`，`bc5e36c` 不是 `main` 祖先）。

## 二、亲自复跑的命令与结果

| 命令（在 `projects/game`） | 结果 |
| --- | --- |
| `npm run typecheck` | **exit 0**，`tsc --noEmit` 0 error |
| `npm test` | **10 文件 / 128 项全部通过**（vitest run，约 0.6s） |
| `node scripts/e2e.mjs http://127.0.0.1:5174/`（dev server 5174 在线，未另起/未杀进程） | **exit 0，128 项 ✓、0 失败**（全量日志 `/tmp/e2e-sword-review.log`） |
| `npm run build:web` | **exit 0**：`dist-web/i18n.json` 4.54 kB、`dist-web/index.html` 20.21 kB、`dist-web/assets/style-DtCoazHe.css` 36.41 kB（gzip 9.08 kB）、`dist-web/assets/index-D51t1cIv.js` 725.40 kB（gzip 189.55 kB） |
| locales 键集合（node 统计 `en.text` / `zh.text`） | en **109** / zh **109**，onlyEn=[]、onlyZh=[]；无空值；新增 `durationLabelSwordplay`/`hpUnit`/`resultBloodDealt` 与修改 `roundRuleSwordplay` 在 en/zh 均一致，`swordTimeout*` 已删除，`defeatTimeout` 保留（经典/狂暴） |
| `node .agents/skills/an-review/scripts/review-task.mjs artifacts/20261220__swordplay-hp-duration-no-timer` | **exit 0**，Archive gate **PASS**，Completion criteria 7 / Review rows 7 / Pending 0 / Unresolved 0 / Blockers None |

## 三、独立复核数值（不依赖实现者测试）

用项目自带 `rolldown` 把临时脚本 `/tmp/review-verify.ts` 打包后运行（脚本在系统临时目录，未改动仓库）：

1. **`applyRoundOptions` 全矩阵**（4 时长 × 4 难度 × 3 模式）：
   - 剑斗 `enemyHp` = 30s→10 / 60s→20 / 120s→40 / 300s→100；`maxHearts=3`、`strikeDamage=1`、`bladeChance=0.5`、`roundDurationMs=sec*1000`；
   - 经典 / 狂暴在所有难度与时长下 `enemyHp` 恒 10；`DEFAULT_CONFIG.swordplay.enemyHp` 未被修改；
   - 难度缩放不变：地狱+300s 剑斗 windup 280 / perfect 90 / block 210 / grace 30 / stagger 900；简单+60s 剑斗 windup 700 / block 840。全部断言通过。
2. **时间线与续接**：30/60/120/300s 四档 `generateSwordplayTimeline` 均生成长度 **200**、`lastHitAt > 300s`、index 连续、相邻 gap ∈ [0.65, 1.25]s；`extendSwordplayTimeline(..., 50)` 续接 50 招、首 index=200、gap 约束保持；空 `prev` 起手等待 ∈ [0.9, 1.4]s。全部通过。
3. **不计时**：30s 档配置把 `roundDurationMs` 改为 2000ms，开局后运行 45s（含 0.8s 倒计时，`elapsed=44.32s`）→ `phase=playing`、`hearts=2`、`duration=0`、`remaining=0`，无 `defeat`/`victory`/`timeout` 事件。
4. **3 心耗尽**：120s 档（40 血）3 招不接 → `outcome=defeat`、`lossReason=sliced`（非 timeout）、`enemyMaxHp=40`、`hearts=0`、`reviveFromDefeat()=false`。
5. **50 种子 × 4 难度 × 4 血量档自动对局**（1/240s 步长，精准窗内正确滑动 + 硬直即攻击，带 `extendSwordplayTimeline` 续接）：**全部 50/50 获胜、0 失败、0 未结算**。最坏用时与 `execution.md` 表逐项完全一致：

| 血量档 | 简单 | 普通 | 困难 | 地狱 |
| --- | --- | --- | --- | --- |
| 30s 档（10 血） | 21.52s | 19.26s | 14.68s | 10.13s |
| 60s 档（20 血） | 42.63s | 38.03s | 28.60s | 19.25s |
| 120s 档（40 血） | 85.10s | 75.80s | 56.68s | 37.80s |
| 300s 档（100 血） | 212.75s | 189.36s | 141.21s | 93.49s |

   全程自动对局 `extendCalls` 最小值为 0（200 招池足够完美打法用 ≤100 招）。
6. **小池子续接**：`attackCount=8` + 100 血（300s 档），`extend` 每次续 10 招 → initial 8 招，`outcome=victory`、`strikes=100`、`damageDealt=100`、`extendCalls=10`、时间线 108 招 index 连续、用时 185.35s（无超时判负）。
7. **bestKey / 回退**：`swordplay-normal-30s`、`swordplay-hell-300s`、`frenzy-normal-60s`、`normal-30s` 键正确；旧键 `swordplay-normal` 在精确桶缺失时回退读取、精确桶存在时优先。

## 四、独立 Playwright 补测

脚本 `/tmp/review-ui.mjs`、`/tmp/review-landscape.mjs`（连接 5174 dev server，仅读/操作独立浏览器上下文，不改仓库）：

- **320×568 英文 100 HP HUD**：`100 / 100`、`overX=0`、enemy `[70.4,14,249.6,47]`、血条 `[70.4,35,249.6,47]`、心形 `[14,62,104,88]`（在血条下方）、无 `#sword-timer`、`duration/remaining=0`、`enemyHp=enemyMaxHp=100`、`hearts=3` → PASS。
- **320×568 中文 100 HP 菜单 + HUD**：菜单 `overX=0`、menu `[18.7,547.3]` 在 568 视口内、标签「BOSS 血量」、选项 10/20/40/100 滴血、规则「不计时，至死方休——打空 100 滴血获胜；3 滴血耗尽即败。」、选项无溢出；HUD `100 / 100`、数字范围 `[188.6,249.6]` 在 320 内、无倒计时 → PASS。
- **844×390 横屏剑斗菜单（en + zh）**：en menu `[42,7.3,802,380.7]`、zh menu `[42,14.3,802,373.7]`，均在 844×390 视口内、BOSS HP / BOSS 血量四档文字 inside=true、overX=0 → PASS。
- **模式切换恢复**：剑斗选 300s 档（100 HP）后切 classic → 标签 `ROUND TIME`、选项 `30s,60s,120s,300s` + `0:30,1:00,2:00,5:00`、`enemyHp=10`、规则恢复经典；classic 下再选 300s 仍 `enemyHp=10`；切 frenzy 同样恢复 → PASS。
- **100 HP 胜利结算与分桶**：300s 档开局把本局 `enemyHp` 设为 1 后完成一次精准化解 + 攻击 → `DUEL WON`、三格 `PERFECT PARRY / STRIKES / BLOOD DEALT`、第三格 `1` + `/100`、最佳行 `PERSONAL BEST · SWORDPLAY · NORMAL · 100 HP NEW BEST!`，写入 `swordplay-normal-300s` 且不写 `swordplay-normal` → PASS。
- **旧键回退 + 未破纪录第二行**：预置 `swordplay-normal`（score 14）后以 0 分失败（score 0 不破纪录）→ 最佳行 `PERSONAL BEST · SWORDPLAY · NORMAL · 10 HP` + 第二行 `PERFECT PARRY 5 · STRIKES 9`，不含存活时间 / SURVIVED → PASS。

## 五、逐项完成标准结论

- **AC-1（时长 = BOSS 血量档位）— PASS**：`difficulty.ts:107-117,137-152` 实现 30→10 / 60→20 / 120→40 / 300→100，仅剑斗生效，经典/狂暴恒 10；3 心、1 击 1 血、无复活、难度节奏/窗口缩放不变，独立矩阵与单测/e2e 均验证。
- **AC-2（不计时、无倒计时、至死方休）— PASS**：`#sword-timer`、`.sword-timer*`、`swordTimer*`、`updateSwordTimerDom`、`finishTimeout` 全部移除；`grep` 在 `index.html` 与 `src/` 无残留（e2e 与 README 仅保留「断言不存在/说明」文本）；快照 `duration/remaining` 恒 0；超过原档位（2s 配置跑 45s / e2e 2.6s 跑 4.5s）仍 `playing`；3 心耗尽按受击原因判负。
- **AC-3（菜单第二行 BOSS HP / BOSS 血量）— PASS**：`main.ts:421-459` + locales 实现标签与 10/20/40/100（HP / 滴血）+ 含 `{hp}` 与 3 hearts 的规则文案；经典/狂暴恢复 ROUND TIME 30s…300s；390/360/320 与 844×390 横屏 en/zh 菜单实测不溢出、文字不截断。
- **AC-4（时间线不截断 + 续接）— PASS**：`timeline.ts:176-211` 生成完整 200 招（lastHitAt>300s）、`extendSwordplayTimeline` 续接 index/间隔/前摇/收招约束正确；`swordplay.ts:127-130,281-289` 与 `main.ts:595` 用同一 RNG 续接 50 招；8 招小池 + 100 血打出 100 击获胜（续接 10 次）。
- **AC-5（血量显示与结算适配 10/20/40/100）— PASS**：心形上移至血条下 +48px、血条 10 等分刻度、`当前 / 最大` 数字在 390/320 不溢出；结算第三格 `BLOOD DEALT / 打掉血量`（如 `1 /100`、`0 /100`）红色高亮、不再显示存活时间/超时；最佳分桶仍按 模式+难度+时长s（100 血写 300s 桶），界面标注 `10 HP / 100 HP`，旧键回退有效；未破纪录第二行仅显示精准化解/连斩命中。
- **AC-6（验证）— PASS**：typecheck exit 0；单测 10 文件 128 项全过；e2e 128 项 ✓ 0 失败 exit 0；build:web exit 0（产物与 execution 记录一致）；locales 109/109 键一致；README 同步；截图与补充 Playwright 覆盖菜单 / 100 HP HUD / 100 HP 胜负结算。
- **AC-7（artifact + 独立 review + 交付纪律）— PASS**：L2 artifact 文档齐全、artifact.json 与 index.json 契约一致；本次独立 review 写入 `review.json` / `review-report.md`，门禁 exit 0；`791da68..bc5e36c` 仅 `projects/game` 12 文件，微信侧/已归档 artifact 未动、未合并 main、未打平台包。AC-7 中「把最终 commit 与结论发 #bladebark:#19 和 @BB负责人」按流程在 review PASS 后由实现者执行（`execution.md` 已记录）。

## 六、截图核对

`/Users/zweizhao/.raft/agents/5d542650-7996-4f80-a393-8cac4e69f4cb/tmp/sword-hp-shots/` 实有 **10 张** PNG（不是 execution 表格写的 12 张），目视核对：

- 剑斗菜单：`en-390x844`、`zh-390x844`、`en-360x640`、`en-320x568`、`zh-320x568` — 均显示 BOSS HP / BOSS 血量 + 10/20/40/100（HP / 滴血）+ 两行规则，不越界。
- 100 HP HUD：`en-390x844`、`zh-390x844`、`en-320x568` — 血条 10 等分刻度、`100 / 100`、3 心、无倒计时，320 宽不溢出。
- 100 HP 结算：`en-390x844-result-victory-100hp`（DUEL WON，`1 /100 BLOOD DEALT`，最佳 `100 HP` + NEW BEST!）、`en-320x568-result-defeat-100hp`（DEFEATED，`0 /100 BLOOD DEALT`，卡片与三格在视口内）。

## 七、非阻塞观察 / 残留风险

1. **陈旧注释（不影响行为、非本次必改范围）**：`src/config.ts:69` 仍写「倒计时内打空 enemyHp 获胜，时间到未打空判负」、`src/game/types.ts:50-51` 仍注释「LossReason 含剑斗模式倒计时耗尽（timeout）」、`src/main.ts` 的 `renderTimerInto` 注释仍说「经典 HUD 与剑斗 HUD 共用」。这些文件不在本次改动范围，`timeout` 类型保留给经典/狂暴，实际剑斗路径已不产生/不使用。
2. **execution 截图数量笔误**：`execution.md:30` 写「12 张」，目录实际 10 张且正文枚举也是 10 张（5 菜单 + 3 HUD + 2 结算）。仅文档笔误，建议实现者顺手改为 10 张。
3. **结算最佳标签数据源**：`main.ts:1045` 剑斗最佳行血量档取 `SWORDPLAY_HP_TIERS[currentDurationSec]`，而第三格上限取 `result.swordplay.enemyMaxHp`；正常 UI 流程下二者一致（仅调试接口可在局中改 `config.swordplay.enemyHp` 使二者不同），与既有的 `currentMode/currentDifficulty/currentDurationSec` 结算取法一致，低风险。
4. **PASS 后流程**：artifact 仍为 `in_progress`（按 `execution.md` 由 @BB负责人 决定是否归档/先预览）；把最终 commit 与 review 结论发 `#bladebark:#19` 与 `@BB负责人` 属 review PASS 后的实现者动作；未合并 main、未打平台包、微信侧同步由 @BB小程序开发 处理。
5. **不在本次范围**：失败 0 分且无旧记录时也会显示 `NEW BEST!` 并写入 `victory=false` 记录（截图 `en-320x568-result-defeat-100hp.png` 可见），是既有 best 逻辑（`isBetterBest(null)=true`）的行为，非本次改动引入，未纳入本轮判定。
