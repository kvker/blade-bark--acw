# 执行记录 — 剑斗改版：时长 = BOSS 血量档 + 不计时至死方休

## 分支与改动范围

- 分支：`feat/modes-difficulty-duration`，基于 `791da68`（前序 `#17` 与微信侧同步提交），仅修改 `projects/game/**`，未改动 `projects/wechat-minigame/**`、未合并 main、未动平台包与 gh-pages 根路径。
- 代码 commit：`bc5e36c` feat(swordplay): 时长=BOSS 血量档（10/20/40/100 血）+ 不计时、不显示倒计时、至死方休。
- 本记录 commit：`895ca86` docs(artifact): 新建 20261220__swordplay-hp-duration-no-timer（in_progress）（execution 内补记 commit 号的改动随 review 提交）。
- 改动文件（12 个，全部在 `projects/game`）：`index.html`、`locales/en.json`、`locales/zh.json`、`scripts/e2e.mjs`、`src/game/difficulty.test.ts`、`src/game/difficulty.ts`、`src/game/swordplay.test.ts`、`src/game/swordplay.ts`、`src/game/timeline.ts`、`src/main.ts`、`src/style.css`、`README.md`；新增 artifact 文档 4 个。

## 实际产出

1. **档位映射**（`src/game/difficulty.ts`）：`SWORDPLAY_HP_TIERS = { 30: 10, 60: 20, 120: 40, 300: 100 }`、`swordplayEnemyHpFor()`；`applyRoundOptions` 剑斗写入 `swordplay.enemyHp`（默认 30s 档 = 10 = `DEFAULT_CONFIG.swordplay.enemyHp`）；经典/狂暴保持 10；`maxHearts` 恒 3、`strikeDamage` 恒 1、难度缩放表不变。
2. **引擎**（`src/game/swordplay.ts`）：删除 `tick()` 超时判定与 `finishTimeout()`；`finishRound(outcome, reason: HitReason | null)` 败北一律 `player_hit + defeat`（受击原因），无 `timeout`；`startRound(timeline, extend?)` + `timelineExtender`，招式池用尽时调用 `extend(this.timeline)` 续接；快照 `duration = 0`、`remaining = 0`。
3. **时间线**（`src/game/timeline.ts`）：`generateSwordplayTimeline` 不再用 `roundDurationMs` / `endMarginMs` 截断，生成完整 `attackCount`（200）招；新增 `extendSwordplayTimeline(config, rng, prev, count=50)`（从 prev 尾招 `endAt + gap` 续接，index 顺延）。
4. **菜单**（`src/main.ts` + locales）：`syncDurationUi()` 剑斗下第二行标签 `BOSS HP` / `BOSS 血量`，选项 `10 / 20 / 40 / 100` + `HP` / `滴血`；经典/狂暴恢复 `ROUND TIME` 与 `30s…300s` + `0:30…5:00`；`syncMenuRule()` 用 `roundRuleSwordplay` 替换 `{hp}`。
5. **HUD**：`index.html` 删 `#sword-timer`；`main.ts` 删 `swordTimer*` / `updateSwordTimerDom` / 倒计时初始化 / aria；`style.css` 删 `.sword-timer*`、心形 `top +78px → +48px`、血条 `::after` 10 等分刻度；`resetSwordHudDom`/`updateSwordHud` 数字 `当前 / 最大` 与 `aria-valuemax/now` 按档位。
6. **结算**：移除 `swordplayTimeout` / `timeoutSub`；第三格剑斗为 `BLOOD DEALT` / `打掉血量`（值 `damageDealt`，`small` `/最大`）+ `.stat--blood`；最佳行剑斗显示 `10 HP` / `10 滴血`（由 `SWORDPLAY_HP_TIERS[durationAtResult]` 推出），分桶键仍 `swordplay-难度-时长s`，旧键 `swordplay-难度` 回退；未破纪录第二行剑斗显示 `PERFECT PARRY n · STRIKES m`。
7. **locales**：en/zh 各 109 键、集合一致（新增 `durationLabelSwordplay` / `hpUnit` / `resultBloodDealt`，改 `roundRuleSwordplay`，删 `swordTimeoutEyebrow` / `swordTimeoutSub`）。
8. **测试与文档**：`swordplay.test.ts`（移除 2 个超时用例 + 快照旧断言，新增不计时 45s 不判负、3 心耗尽负非 timeout、四档血量档、extend 续接 8 招池 + 100 血胜利、100 血 20 种子自动对局等）、`difficulty.test.ts`（血量档映射/仅剑斗生效/难度×档位独立）、`e2e.mjs`（见下）、`README.md` 全面同步。

## 验证证据

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型检查 | `npm run typecheck` | ✅ 0 error |
| 单元测试 | `npm test` | ✅ 10 文件 **128 项** 全过（原 117 → +11） |
| 构建 | `npm run build:web` | ✅ `dist-web/assets/index-D51t1cIv.js` 725.40 kB（gzip 189.55）/ `style-DtCoazHe.css` 36.41 kB（gzip 9.08）/ `i18n.json` 4.54 kB |
| 端到端 | `node scripts/e2e.mjs http://127.0.0.1:5174/`（dev `bb-swordplay-dev`） | ✅ **128 项 ✓ / 0 失败**，退出码 0 |
| locales | 键集合对比 | ✅ en 109 / zh 109 / 差集为空 |
| 截屏 | `tmp/sword-hp-shots.mjs` → `tmp/sword-hp-shots/` | ✅ 10 张（5 菜单 + 3 HUD + 2 结算），见下 |

### 单测要点（128 项）

- `difficulty.test.ts`：`SWORDPLAY_HP_TIERS` 等值；四档时长 × 四档难度 → 剑斗 `enemyHp = 10/20/40/100`、`maxHearts = 3`、`strikeDamage = 1`、`bladeChance = 0.5`；经典/狂暴恒 10；地狱 300s = 100 血 + 前摇 280 / 精准窗 90；简单 60s = 20 血 + 前摇 700 / 普通窗 840；基础配置对象不被修改。
- `swordplay.test.ts`：
  - 不计时：30s 档配置改 `roundDurationMs = 2000`，`startPlaying` 后只被刺中 1 次，再空跑 45s → `phase=playing`、`outcome=null`、`lossReason=null`、`duration=0`、`remaining=0`、`elapsed>45`、无 `defeat`/`victory`/`player_hit`。
  - 至死方休：120s 档（40 血）三招不接掉光 3 心 → `outcome=defeat`、`lossReason` 非 `timeout`、`player_hit` 存在、`swordplay { enemyHp: 40, enemyMaxHp: 40, hearts: 0, maxHearts: 3 }`、`reviveFromDefeat()=false`。
  - 四档血量档：`applyRoundOptions(..., sec, 'swordplay')` 引擎快照 `enemyMaxHp/enemyHp = 10/20/40/100`、`maxHearts=hearts=3`、`duration=remaining=0`；开局后打掉 1 滴 → `hp-1`。
  - extend 续接：`attackCount=8` + 100 血（300s 档），`extendSwordplayTimeline(..., 10)` 续接，`extendCalls >= 9`、时间线 >100 招、index 连续、`strikes=100`、`damageDealt=100`、`outcome=victory`、`survivedMs > 60000`、`lossReason=null`。
  - 自动对局 50 种子 × 4 难度 × 4 血量档（1/240s 步长，`extendSwordplayTimeline` 续接）全部获胜 0 失败；最坏用时表：

| 血量档 | 简单 | 普通 | 困难 | 地狱 |
| --- | --- | --- | --- | --- |
| 30s 档（10 血） | 21.52s | 19.26s | 14.68s | 10.13s |
| 60s 档（20 血） | 42.63s | 38.03s | 28.60s | 19.25s |
| 120s 档（40 血） | 85.10s | 75.80s | 56.68s | 37.80s |
| 300s 档（100 血） | 212.75s | 189.36s | 141.21s | 93.49s |

  （单测内置 20 种子断言：四档难度 10 血 & 100 血全部 victory；50 种子数值来自 `_tmp_measure.test.ts` 一次性测量，已删除该临时文件。）

### e2e 要点（128 项 ✓）

- 剑斗菜单：`#duration-label = BOSS HP`、四个 `.time-opt` 文本 `10 HP / 20 HP / 40 HP / 100 HP`、规则 `No clock — drain all 10 blood to win; lose your 3 hearts and it's over.`；四档点击后 `config.swordplay.enemyHp = 10/20/40/100`、`maxHearts=3`、规则文案含对应 `N blood`；地狱 + 20 HP 档配置 `windup 280 / perfect 90 / block 210 / grace 30 / stagger 900 / enemyHp 20 / hearts 3`。
- 390×844 / 360×640 / 320×568 剑斗菜单：难度与 BOSS 血量两行均在屏内、四档文字在按钮内不溢出、整页菜单含配乐按钮在视口内（修复前 360×640 `[-6,644]`，缩短规则文案后 `[3,635]`）。
- 剑斗开局（普通 · 10 HP 档）：时间线 200 招、`lastHitAt > 300`、`duration=0`、`remaining=0`、`hpText = 10 / 10`、`#sword-timer` 不存在、`#sword-hud` 子元素无 `timer`、心形在血条下、快照 `duration/remaining=0`。
- 剑斗 100 HP 档（300s 档）开局：HUD `100 / 100`、`aria-valuemax=100`、数字与血条在 390 宽内不溢出、时间线 200 招、6 招均出现、剑/盾约五五开。
- 不计时 / 无倒计时 / 久等不超时：60s 档（20 HP）`roundDurationMs=2600` 空跑 4.5s → 仍 `playing`（`elapsed>4.5`、`outcome/lossReason=null`）、`duration=remaining=0`、无 `#sword-timer`、HUD `20 / 20` + 3 心。
- 心耗尽负：60s 档（20 HP）三招不接 → `outcome=defeat`、`lossReason=sliced`（非 timeout）、标题 `DEFEATED`、副标题 `Your guard was broken.`、三格 `0 / 0 / 0 /20 BLOOD DEALT`、无复活按钮；最佳桶 `swordplay-normal-60s` 写入（`victory=false`）、最佳行含 `20 HP`。
- 胜利结算（2 血局）：三格 `2 PERFECT PARRY / 2 STRIKES / 2 /2 BLOOD DEALT`、最佳行 `PERSONAL BEST · SWORDPLAY · NORMAL · 10 HP` + `NEW BEST!`；写桶 `swordplay-normal-30s`、不写 `swordplay-normal`。
- 切回经典：第二行恢复 `ROUND TIME`（`30s,60s,120s,300s`）、经典 HUD 显示、剑斗 HUD 隐藏、`duration=30`、`remaining ≤ 30`、`#timer-value = 30`。
- 刷新后偏好：仍剑斗 + 困难 + 60s 档（`enemyHp=20`、`windup=420`、第二行 `BOSS HP 10,20,40,100`）。
- 既有经典 / 狂暴 / 剑斗判定 / 硬直 / 缓存与广告等 100+ 项全部保持通过。

### 截图（`~/ .raft/agents/5d542650-7996-4f80-a393-8cac4e69f4cb/tmp/sword-hp-shots/`，2x DPR）

- 剑斗菜单（BOSS 血量行）：`en-390x844-swordplay-menu.png`、`zh-390x844-swordplay-menu.png`、`en-360x640-swordplay-menu.png`、`en-320x568-swordplay-menu.png`、`zh-320x568-swordplay-menu.png`；几何：en 390 `[51,791]`、zh 390 `[62,780]`、en 360 `[3,635]`、en 320 `[11,555]`、zh 320 `[19,547]`，均 `overX=0`；目视：标签「BOSS HP / BOSS 血量」+ 10/20/40/100（HP / 滴血）、规则两行不越界。
- 100 HP HUD：`en-390x844-sword-hud-100hp.png`、`zh-390x844-sword-hud-100hp.png`、`en-320x568-sword-hud-100hp.png`；血条 10 等分刻度 + `100 / 100` + 3 心，无倒计时；320 宽 enemy `[70,14,250,47]`、心形 `[14,62,104,88]`。
- 100 HP 结算：`en-390x844-result-victory-100hp.png`（DUEL WON，`1 PERFECT PARRY / 1 STRIKES / 1 /100 BLOOD DEALT`，最佳 `SWORDPLAY · NORMAL · 100 HP`）、`en-320x568-result-defeat-100hp.png`（DEFEATED，`0 /100 BLOOD DEALT`，卡片 `[18.6, 70, 301.4, 498.8]` 在 320×568 视口内，三格 `left/right` 均未越界）。

## 独立子代理 Review

- 新上下文独立 review（session `ses_d6c4adeefffeho4Khk0s7dN64K`，未参与实现）：审阅 `791da68..bc5e36c -- projects/game` 全部 12 个文件 diff，亲自复跑 typecheck / 128 单测 / e2e 128 项 / build:web、独立脚本复核 4×4×3 矩阵与 50 种子×4 难度×4 血量档自动对局、独立 Playwright 补测 320/844×390 en/zh、locale 109/109。
- 结论 **PASS**：AC-1..AC-7 全部 PASS，`unresolved: []`；`review/review.json`（reviewedAt 见文件）+ `review/review-report.md`。
- 门禁：review 时（`in_progress`）`node .agents/skills/an-review/scripts/review-task.mjs artifacts/20261220__swordplay-hp-duration-no-timer` → exit 0，Archive gate PASS；置 `completed` 后加 `--archive` 复核 → exit 0，Archive gate PASS。Review digest `b052df6d14daf341df7c1784688fe712ac7f5f535a0b0d9c6d74ca00271afcc4`。
- 非阻塞观察（review-report §七，留待后续顺手清理，不在本次改动范围）：`src/config.ts` / `src/game/types.ts` / `main.ts renderTimerInto` 有陈旧注释仍提剑斗超时；`main.ts` 剑斗最佳行血量档按 `currentDurationSec` 推导（正常 UI 与 `enemyMaxHp` 一致，仅调试局中改配置可能不同）；失败 0 分首次也显示 `NEW BEST!` 是既有 `isBetterBest(null)=true` 行为。

## 偏离设计 / 补充决策

- 将 `roundRuleSwordplay` 英文文案缩短为 `No clock — drain all {hp} blood to win; lose your 3 hearts and it's over.`：初版 `No clock — fight to the death: drain all {hp} blood to win. Lose your 3 hearts and the vigil ends.` 在 360×640 英文菜单使整页高度超出 4px（`top -5.94 / bottom 643.94`），缩短后恢复 `[3,635]`。
- 结算第三格数值呈「大数字 `damageDealt` + 小字 `/最大`」而不是 `100/100` 同行：避免 320 宽第三列过挤（实测 `0 /100`、`1 /100` 均在列内）。
- `defeatKey('timeout') → defeatTimeout` 保留（`LossReason` 类型仍含 `timeout` 供经典/狂暴使用），仅删除剑斗不用的 `swordTimeoutEyebrow` / `swordTimeoutSub`。
- 剑斗 `roundDurationMs` 仍随档位写入（30/60/120/300s × 1000）但引擎不读取；快照 `duration/remaining` 固定 0。
- **不归档直到复核/预览**：按 @BB负责人 指示，artifact 完成后保持活跃（review 后 `completed`），由 @BB负责人 决定是否归档；不合并 main / 不动平台包。

## 追加（#bladebark:#20 / 智深 msg=4cfda48f）：剑斗 BOSS 受击动画砍到 25%

- 分支 `feat/modes-difficulty-duration`，基于 `ebcddd4`（其上有微信侧 `b76fd8b`，未触碰微信侧文件）；本追加只改 `projects/game`：新增 `src/render/swordHitReact.ts`、`src/render/swordHitReact.test.ts`，修改 `src/render/enemy.ts`（recover/countered 分支 + `hitReactWeight` 调试字段）、`scripts/e2e.mjs`（+1 项合成快照采样断言）、`README.md`。
- 代码要点：
  - `SWORD_HIT_REACT_ANIM_SCALE = 0.25`；`swordHitReactProgress(elapsed,total,scale)`、`swordHitReactWeight(elapsed,total,scale)`（曲线同原动画，时间轴压到 recover 前 25%）。
  - `enemy.ts`：`w = swordHitReactWeight(elapsed - stateStart, until - stateStart, 0.25)`；`hitReactWeight` 每帧公开（e2e 可读）；`w=0` 即回到中性待机（浮空呼吸 + 披风）；`rigZ = -0.3*w*knock` 等所有姿态幅度/曲线不变。
  - 玩法数值零改动：`DEFAULT_CONFIG.swordplay` 未动（`postBlockRecoveryMs` 380 / stagger 1800 / gap 650–1250 / perfect 180 / block 420 / grace 60 / enemyHp 10 / strikeDamage 1 …），引擎 `swordplay.ts` 未改动。
- 验证：
  - `npm run typecheck` ✅ 0 error。
  - `npm test` ✅ 11 文件 **136 项**（原 128 + `swordHitReact.test.ts` 8 项）；四档难度 recover 仍 475/380/285/190ms，动画分别约 119/95/71/48ms；普通 380ms：0ms 权重 0、16%/40% 处 1、95ms 归 0、120.65/140/266/379ms 全 0（旧动画 266ms 处为 0.5）。
  - `node scripts/e2e.mjs http://127.0.0.1:5174/` ✅ 退出码 0、**129 项 ✓ / 0 失败**（+1 项：合成 recover/countered 快照采样 `hitReactWeight`，验证 25% 归零且 recover 时长仍 0.38s）。
  - `npm run build:web` ✅ `dist-web/assets/index-DSZYtXhd.js` 725.61 kB（gzip 189.65）/ `style-DtCoazHe.css` 36.41 kB。
  - 逐帧截屏（真实对局，`tmp/hit-react-frames.mjs` → `tmp/hit-react-frames/`，390×844@2x）：`0-staggered.png`（硬直姿态）、`1-hit-peak.png`（命中后 50ms：`state=recover, result=countered, attack=null, weight=0.963`，BOSS 明显后仰/被击退 + 金色 `+1`）、`2-hit-anim-end.png`（150ms：`weight=0`，BOSS 已回中性直立待机，仍处于原 380ms recover 内）、`3-recover-end.png`（`state=idle, weight=0`）。目视：被打一下立刻弹回、不拖沓。
- 独立子代理 review（新上下文 session `ses_d6c3b66abffexaSBxZOq81f5Dk`，未参与实现）：审阅 `ebcddd4..3969fa2` 并亲自复跑 typecheck / 136 单测（11 文件）/ e2e 129 项 / build:web，独立数学脚本 20000 点/难度扫描 + 真实对局 45 帧采样（峰值 16.7ms w=1，≥95ms 的 27 帧 w===0，recover 持续到 ~371ms），逐帧截图目视确认。结论 **PASS**（AC-1..AC-8，`unresolved: []`）；`review/review.json` 已整体覆盖为 AC-1..AC-8，报告 `review/review-report.md`。
- 门禁：review 时（`in_progress`）`node .agents/skills/an-review/scripts/review-task.mjs artifacts/20261220__swordplay-hp-duration-no-timer` → exit 0，Archive gate PASS；置 `completed` 后 `--archive` 复核 → exit 0，Archive gate PASS。Review digest `4f080846657841fc119ecc0bcf12c9b563310aeb43ddc573f634ab1038000fe5`。
- 追加代码 commit `8af89e5`、artifact docs `3969fa2`、review/completed commit 见最终交付消息（代码树 = `3969fa2` 的 projects/game 部分 = `8af89e5`）。
