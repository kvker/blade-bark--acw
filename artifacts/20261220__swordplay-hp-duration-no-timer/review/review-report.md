# 独立 Review 报告 — 剑斗改版 + 追加「BOSS 受击动画压缩到 recover 的 25%」

- Artifact：`artifacts/20261220__swordplay-hp-duration-no-timer`
- 分支：`feat/modes-difficulty-duration`，HEAD `3969fa2`
- 审阅者：全新上下文独立 Review 子代理（未参与实现）
- 审阅时间：`2026-12-20T14:09:15Z`（`review.json.reviewedAt`）
- **结论：PASS**（AC-1..AC-8 全部 PASS，`unresolved: []`，`acceptance: null`）
- Review digest：`4f080846657841fc119ecc0bcf12c9b563310aeb43ddc573f634ab1038000fe5`
- 本轮交付：整体覆盖 `review/review.json`（schemaVersion 1，8 条 criteria，description 由脚本从 `requirements/requirements.md` 解析后逐字符核对一致）与本报告；**未改动 `review/` 之外的任何文件，未 git commit**。

---

## 一、本轮审阅范围（与上一轮的区别）

| 轮次 | 范围 | 审阅对象 | 结论 |
| --- | --- | --- | --- |
| 上一轮（已完成） | `791da68..bc5e36c`（review 时 HEAD `ebcddd4`） | 主项目 `projects/game` 12 个文件：时长=BOSS 血量档、不计时至死方休、BOSS HP 菜单、无倒计时 HUD、打掉血量结算、时间线续接 | PASS（AC-1..AC-7） |
| **本轮（追加 #bladebark:#20，智深 msg=4cfda48f）** | `b76fd8b..3969fa2` | `8af89e5`（代码）+ `3969fa2`（artifact 文档） | **PASS（AC-1..AC-8）** |

- 追加目标：只把剑斗 BOSS 被玩家命中后 `recover && attack === null && result === 'countered'` 分支的受击后仰/击退**视觉动画**压缩到整段 recover 的 25%；玩法数值与节奏零改动。
- **不在本轮范围**：`b76fd8b` 是 @BB小程序开发 的微信侧同步提交（`projects/wechat-minigame/**` 与 `artifacts/20261217__wechat-minigame/execution/screenshots/record/*`），位于 `ebcddd4` 与 `8af89e5` 之间，不参与本轮审阅；`git diff --name-only b76fd8b..3969fa2 -- projects/wechat-minigame artifacts/20261217__wechat-minigame` 为空，确认追加改动未触碰微信侧。
- 本轮代码实际改动（`git show --stat 8af89e5`，全部在 `projects/game`，+161/-5）：
  - 新增 `src/render/swordHitReact.ts`（28 行）
  - 修改 `src/render/enemy.ts`（+12/-2）
  - 新增 `src/render/swordHitReact.test.ts`（95 行，8 项单测）
  - 修改 `scripts/e2e.mjs`（+23，1 项新检查）
  - 修改 `README.md`（+3/-3）
- `3969fa2` 仅更新当前 artifact：`requirements/requirements.md`（+AC-8）、`design/design.md`（+§9）、`execution/execution.md`（+追加段）、`artifact.json`（返工 `in_progress`，新增 3 项 deliverables，共 15 项）、`artifacts/index.json`（status `in_progress` / updatedAt `2026-12-20T14:04:11Z`，与 artifact.json 一致）。

---

## 二、完成标准逐项结论

> `review.json` 中每条 `description` 均由脚本从 `requirements/requirements.md` 的完成标准列表解析生成，并与原文逐字符断言相等（AC-1..AC-8 全部一致）。

- **AC-1 — PASS**：剑斗「时长」= BOSS 血量档位（30s→10、60s→20、120s→40、300s→100），`applyRoundOptions` 仅剑斗写 `enemyHp`，经典/狂暴恒 10；`maxHearts=3`、`strikeDamage=1`、`bladeChance=0.5` 与难度缩放不变；`difficulty.ts` 在本轮区间零 diff，独立脚本重跑 4 难度 × 4 时长 × 3 模式矩阵全部通过，单测/e2e 回归通过。
- **AC-2 — PASS**：剑斗不计时、无倒计时 HUD、无 `timeout` 判负与 `swordTimeout*` 文案，快照 `duration/remaining` 恒 0，3 心耗尽负带受击原因、无复活；相关文件（`swordplay.ts` / `timeline.ts` / `main.ts` / `index.html` / `style.css` / `locales`）在本轮区间零 diff，前轮不计时 45s / e2e 久等 4.5s 与心耗尽判负用例继续通过。
- **AC-3 — PASS**：剑斗菜单第二行 `BOSS HP / BOSS 血量`，四档 10/20/40/100（HP / 滴血），规则文案含 `{hp}` 与 3 hearts；经典/狂暴恢复 `ROUND TIME` 30s..300s；390/360/320 菜单不溢出；文件零 diff，e2e 菜单/切换/布局检查 129 项中继续全部通过。
- **AC-4 — PASS**：`generateSwordplayTimeline` 生成完整 200 招池、不按 `roundDurationMs` 截断；`extendSwordplayTimeline` 续接（index 顺延、间隔/前摇/收招约束保持），8 招小池 + 100 血可打空获胜；`timeline.ts` / `swordplay.ts` 零 diff，单测与 e2e 回归通过。
- **AC-5 — PASS**：HUD 10 等分刻度血条 + `当前 / 最大` 数字、结算第三格 `BLOOD DEALT / 打掉血量`（`/最大`）、最佳记录按模式+难度+时长分桶并标 `10 HP`、旧键回退、未破纪录第二行显示精准化解/连斩命中；相关文件零 diff，前轮 Playwright 与截图结论保持。
- **AC-6 — PASS**：typecheck 0 error；单测 11 文件 136 项全过；e2e 129 项 ✓ / 0 失败退出码 0；`build:web` 成功；截图与 README 同步。**说明**：AC-6 原文的「128 项（10 文件）/ e2e 128 项」是上一轮验收时的计数，本轮按 AC-8 要求新增 `swordHitReact.test.ts` 8 项与 e2e 1 项后为 136 项（11 文件）/ 129 项，属预期增量，前轮全部用例仍通过。
- **AC-7 — PASS**：L2 artifact 结构完整（raw / requirements / design / execution / artifact.json / review），由新上下文独立子代理审 diff + 亲自复跑并 PASS 写入 review；提交链与范围纪律符合：`8af89e5` 仅 5 个 `projects/game` 文件、`3969fa2` 仅当前 artifact + index；未合并 main（`merge-base --is-ancestor 3969fa2 main` 退出码 1）、未动平台包、未动已归档 `artifacts/_archived` 与 `artifacts/20261220__modes-difficulty-duration`、`b76fd8b` 之外无微信改动；工作区干净。发送结论到 Raft 线程与后续置 `completed`/归档由实现者在 review 后执行。
- **AC-8 — PASS**（本轮重点，详见第三节）：
  - `src/render/swordHitReact.ts:9` `SWORD_HIT_REACT_ANIM_SCALE = 0.25`；`:15-18` `swordHitReactProgress = clamp01(elapsed / (total * scale))`（`total`/`scale` 非正返回 1）；`:25-28` `swordHitReactWeight = easeOutCubic(clamp01(p / 0.16)) * (1 - easeInOutCubic(clamp01((p - 0.4) / 0.6)))`，曲线与旧 `enemy.ts` 公式完全一致，只是时间轴缩到 recover 前 25%。
  - `src/render/enemy.ts:642-673` 的 `recover && attack === null && result === 'countered'` 分支改用 `swordHitReactWeight(elapsed - stateStart, Math.max(0.001, until - stateStart), SWORD_HIT_REACT_ANIM_SCALE)`；`knock`（bash 1.18 / slash 1）、`rigZ = -0.3*w*knock`、`rigY += 0.07*w`、`rigRotZ = 0.12*w*knock` 及 body/head/shoulder/forearm/wrist/hand/cape/eye/blade/leg 全部姿态幅度与混合方式未改；新增公开调试字段 `hitReactWeight`（`:398-399`，`reset()` `:380` 与 `update()` 开头 `:402` 均置 0，分支内 `:652` 写入）；`w=0` 时除 `capeRotZ` 被置 0（非阻塞观察 §五-1）外所有姿态量由 `lerp(..., 0)` 回到分支外基础中性待机。
  - 玩法数值零改动：`git diff --name-only ebcddd4..3969fa2 -- projects/game/src/game projects/game/src/config.ts projects/game/index.html projects/game/src/style.css projects/game/locales projects/game/src/main.ts` 输出为空；独立打包脚本核对 `postBlockRecoveryMs 380`（难度 475/380/285/190）、`staggerMs 1800`（2250/1800/1350/900）、gap 650–1250（hard 488–938、hell 325–625）、窗口 180/420/60 与难度缩放、`enemyHp 10`、`strikeDamage 1`、`maxHearts 3`、`roundDurationMs 30000` 等全部未变；顿帧/金色闪光/`+1` 飘字/命中流程在 `main.ts` / `GameRenderer.ts` / `effects.ts` 等零 diff。
  - 单测 `swordHitReact.test.ts` 8 项（常量 + 四难度 recover、四难度 25% 归零 `it.each`、旧动画 70% 处 0.5 对比、单峰 [0,1]、异常兜底）与 e2e 新增 1 项（`scripts/e2e.mjs:1003-1023` 合成快照 10 点采样）均通过；README.md:68,86,245 已同步；artifact 文档（requirements AC-8 / design §9 / execution 追加段 / artifact.json `in_progress` / index）一致。

---

## 三、AC-8 独立复核数据

### 3.1 数学与配置（独立脚本，非项目测试）

脚本：`/tmp/review2/entry.ts`（用 `projects/game/node_modules/rolldown` 打包到 `/tmp/review2/out/check2.mjs`，直接 import 仓库 `swordHitReact.ts` / `easing.ts` / `config.ts` / `difficulty.ts`，未改动仓库），结果 **ALL CHECK PASS，exit 0**。

四难度时长（`applyDifficulty(DEFAULT_CONFIG, d)`，**玩法 recover 不变**，仅动画取 25%）：

| 难度 | recover（玩法） | 动画时长 = 25% × recover | w(16%) | w(40%) | w(动画 70%) | w(25%) | w(recover 70%) | 旧动画 w(70%) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| easy | 475ms | 118.75ms ≈ 119ms | 1 | 1 | 0.5000 | 0 | 0 | 0.5 |
| normal | 380ms | 95.00ms = 95ms | 1 | 1 | 0.5000 | 0 | 0 | 0.5 |
| hard | 285ms | 71.25ms ≈ 71ms | 1 | 1 | 0.5000 | 0 | 0 | 0.5 |
| hell | 190ms | 47.50ms ≈ 48ms | 1 | 1 | 0.5000 | 0 | 0 | 0.5 |

全区间曲线扫描（每难度在 `[0, 1.05 × recover]` 取 20000 点）：
- 起点 `w(0) = 0`，全程有限且 `w ∈ [0, 1]`；
- `p ∈ [0, 0.16]` 单调升至 1；`p ∈ [0.16, 0.4]` 恒等于 1（峰值 1，平台）；`p ∈ [0.4, 1]` 单调降至 0；
- `elapsed >= total × 0.25`（含 25%、30%、50%、75%、99%、100%、200%）**恒为精确 `0`**；`25% - 1e-6` 处约 `1e-14 ~ 1e-13`（连续归零，无跳变/无回弹）；
- 单峰：最大值 1，峰值区间覆盖 `[16%, 40%]` 动画时间。

普通 380ms 关键采样点（与 e2e 10 点一致）：

| x (ms) | 0 | 15.2 | 38 | 53.2 | 76 | 95 | 120.65 | 140 | 266 | 379 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 新动画 w | 0 | 1 | 1 | 0.9241 | 0.1481 | **0** | 0 | 0 | **0** | 0 |
| 旧动画 w（整段 recover） | 0 | 0.5781 | 0.9473 | 0.9980 | 1 | 1 | 1 | 1 | **0.5** | ≈0.0000 |

（旧公式 `easeOutCubic(clamp01(r/0.16)) * (1 - easeInOutCubic(clamp01((r-0.4)/0.6)))` 在 `r=0.7` 精确为 0.5；新公式在 266ms 已精确为 0。）

兜底：`total = 0 / 负 / NaN / 0.001 下限`、`scale = 0 / 负 / Infinity`、负 `elapsed`、`elapsed = Infinity` 均返回 0 或 1（权重 0），无越界；`swordHitReactProgress` 在 `total <= 0 || scale <= 0` 返回 1 → 权重 0。`enemy.ts:647` 已用 `Math.max(0.001, until - stateStart)` 防 0 分母。

配置/矩阵复核（同一独立脚本）：
- `DEFAULT_CONFIG.swordplay`：`postBlockRecoveryMs=380`、`staggerMs=1800`、`gapMinMs=650`、`gapMaxMs=1250`、`perfectWindowMs=180`、`blockWindowMs=420`、`graceMs=60`、`enemyHp=10`、`strikeDamage=1`、`maxHearts=3`、`invulnMs=500`、`swipeCooldownMs=120`、`windupMs=560`、`recoveryMs=420`、`postHitRecoveryMs=420`、`firstAttackMinMs=900`、`firstAttackMaxMs=1400`、`attackCount=200`、`bladeChance=0.5`、`roundDurationMs=30000`。
- 难度：`postBlockRecoveryMs` 475/380/285/190；`staggerMs` 2250/1800/1350/900；gap easy/normal 650–1250、hard 488–938、hell 325–625；perfect/block/grace easy 360/840/120、normal 180/420/60、hard 135/315/45、hell 90/210/30；`SWORDPLAY_TIMING_SCALE` 1.25/1/0.75/0.5；`SWORDPLAY_WINDOW_SCALE` 2/1/0.75/0.5。
- `applyRoundOptions` 4 难度 × 4 时长：剑斗 `enemyHp` 10/20/40/100、`maxHearts=3`、`strikeDamage=1`、`roundDurationMs=sec*1000`；经典/狂暴恒 10；`DEFAULT_CONFIG` 未被修改。

### 3.2 真实对局实时采样（独立 Playwright）

脚本 `/tmp/review2/live-hitreact.mjs`（headless Chrome，dev `http://127.0.0.1:5174/`，`debugPlay([{type:'diagLeft',startAt:0.5}])` 普通难度真实化解→硬直→`swordTap('slash')` 命中，3ms 间隔采样 `renderer.enemy.hitReactWeight` 与快照），结果 **LIVE CHECK PASS，exit 0**：

- `enemy.until - enemy.stateStart` 恒为 **0.38s**（引擎 recover 未变）；
- 45 个命中后采样帧：峰值 `w=1`（x=0.0167s），随后 `x=0.0542s → 0.9087`、`0.0708s → 0.3048`、`0.0875s → 0.0091`；
- `x >= 0.095s` 的 **27 个采样帧 `w` 全部精确为 0**，且 recover 一直持续到 `x ≈ 0.371s` 才转 `idle`（后 75% 无残余受击姿态）；
- 命中后 `hp 10 → 9`、`strikes=1`、`phase=playing`，玩法节奏正常；`staggered` 阶段 `hitReactWeight=0`，`recover/countered` 开始瞬间起势。

### 3.3 逐帧截图目视

`/Users/zweizhao/.raft/agents/5d542650-7996-4f80-a393-8cac4e69f4cb/tmp/hit-react-frames/`（真实对局 390×844@2x）：
- `0-staggered.png`：硬直姿态、STAGGER ×1、血 10/10；
- `1-hit-peak.png`：命中峰值（约 50ms，`weight≈0.963`）BOSS 明显后仰并被击退，金色闪光 + 剑光 + `+1` 飘字，血 9/10；
- `2-hit-anim-end.png`：动画结束（约 150ms，已在 95ms 归零后）BOSS 已回到中性直立待机、仍带残余金色光晕与 `+1`，处于原 380ms recover 内；
- `3-recover-end.png`：recover 结束回到 idle，姿态与中性待机一致。

---

## 四、亲自复跑结果

均在 `projects/game` 下亲自执行（未修改仓库源码；日志位于 `/tmp/sword-review2-*.log`）：

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型检查 | `npm run typecheck` | ✅ exit 0，`tsc --noEmit` 0 error |
| 单元测试 | `npm test` | ✅ **11 文件 136 项全过**（`Test Files 11 passed (11)` / `Tests 136 passed (136)`，约 0.6s） |
| 端到端 | `node scripts/e2e.mjs http://127.0.0.1:5174/` | ✅ **129 项 ✓ / 0 失败，exit 0**（含新增 1 项「BOSS 受击动画压到 recover 的 25%：普通 95ms/380ms…」） |
| Web 构建 | `npm run build:web` | ✅ exit 0：`dist-web/assets/index-DSZYtXhd.js` **725.61 kB**（gzip 189.65）/ `style-DtCoazHe.css` **36.41 kB**（gzip 9.08）/ `i18n.json` 4.54 kB / `index.html` 20.21 kB |
| 独立数学/配置复核 | `node /tmp/review2/out/check2.mjs` | ✅ ALL CHECK PASS，exit 0（见 §3.1） |
| 独立实时对局采样 | `node /tmp/review2/live-hitreact.mjs` | ✅ LIVE CHECK PASS，exit 0（见 §3.2） |
| 分支纪律 | `git diff --name-only/--stat`、`git merge-base --is-ancestor`、`git status` | ✅ 范围符合，详见下 |

分支纪律明细：
- `git diff --stat b76fd8b..3969fa2`：`projects/game` 5 文件（`README.md` +3/-3、`scripts/e2e.mjs` +23、`src/render/enemy.ts` +12/-2、`src/render/swordHitReact.ts` +28、`src/render/swordHitReact.test.ts` +95）+ 当前 artifact 4 文档 + `artifacts/index.json`，共 10 文件 +207/-9；无其他路径。
- `ebcddd4..3969fa2` 中额外出现的 `projects/wechat-minigame/**` 与 `artifacts/20261217__wechat-minigame/**` 全部来自 `b76fd8b`（提交信息 `feat(wechat): 同步剑斗改版（主项目 ebcddd4）…`，作者侧同步提交），`b76fd8b..3969fa2` 对这些路径零 diff。
- `git diff --name-only ebcddd4..3969fa2 -- artifacts/_archived artifacts/20261220__modes-difficulty-duration`：空。
- `git merge-base --is-ancestor 3969fa2 main`：退出码 1（未合并 main）；未动平台包/gh-pages。
- 复跑 `build:web` 仅更新被忽略的 `dist-web/`，`git status --porcelain` 在本轮写入 review 前干净。

---

## 五、非阻塞观察与残留风险（不影响 PASS）

1. **中性待机时 `capeRotZ` 被置 0（旧动画既有，非本轮回归）**：`src/render/enemy.ts:669` 在 `recover/countered` 分支内无条件执行 `capeRotZ = Math.sin(t * 26) * 0.1 * w`，`w=0` 时把基础披风横向摆动的 `capeRotZ = Math.sin(t*1.1+0.6)*0.05`（幅度 ≤0.05 rad ≈ 2.9°）覆盖为 0。它不产生残余受击姿态（其余通道均精确回到基础待机），只是 recover 后半段披风少一个极小维度的飘动；旧动画在 `r=1` 时同样如此。可留待后续顺手改为 `capeRotZ = base + Math.sin(t*26)*0.1*w`，本轮不阻塞。
2. **非有限 `elapsed` 的健壮性（极低风险）**：若传入 `swordHitReactProgress(NaN, total)`，`clamp01(NaN)` 会传播 `NaN`（旧动画公式同样如此；引擎快照 `elapsed` / `stateStart` / `until` 均为有限数，AI 对局与真实对局采样均未出现）。`total` / `scale` 非正、`NaN`、`Infinity` 与负 `elapsed` 均已安全返回权重 0。如要更防御，可在 `swordHitReactProgress` 加 `Number.isFinite(elapsed)` 守卫。
3. **AC-6 原文计数**：AC-6 写「单测 128 项（10 文件）/ e2e 128 项」是上一轮验收时点的数字；本轮按 AC-8 增补后为 11 文件 136 项 / 129 项，属预期增长（AC-8 明确要求补齐单测与 e2e），不视为缺陷。
4. **e2e 合成采样对页面内 `EnemyView` 的副作用**：`scripts/e2e.mjs:1003-1023` 复用页面内的 `renderer.enemy` 实例驱动 10 次合成 `update(0.001, snap, 0)`（使内部 `time` 增加 0.01s 并短暂改写 `lastPhase`），随后 `goHome()` 回菜单；后续剑斗/经典/狂暴 100+ 项全部通过，无可见影响。若追求完全隔离可用独立 `EnemyView`，非必要。

---

## 六、门禁与结论

```
$ cd /Users/zweizhao/project/self/blade-bark--acw && node .agents/skills/an-review/scripts/review-task.mjs artifacts/20261220__swordplay-hp-duration-no-timer
# ACW Review Gate
- Artifact: `artifacts/20261220__swordplay-hp-duration-no-timer`
- Artifact state: **in_progress**
- Flow level: **L2**
- Declared conclusion: **PASS**
- Archive mode: **no**
- Archive gate: **PASS**
- Completion criteria defined: 8
- Review rows: 8
- Pending review rows: 0
- Unresolved items: 0
- Acceptance recorded: no
- Review digest: `4f080846657841fc119ecc0bcf12c9b563310aeb43ddc573f634ab1038000fe5`
## Blockers
- None
exit code: 0
```

**最终结论：PASS** — AC-1..AC-8 全部通过；受击动画严格压缩到 recover 前 25%（普通 95ms/380ms，四难度 119/95/71/48ms）并在之后权重恒 0 回到中性待机，玩法数值/节奏零改动；测试 136 项（11 文件）与 e2e 129 项全过，构建产物与 execution 记录一致，门禁 PASS（digest 见上）。无未解决事项（`unresolved: []`）。
