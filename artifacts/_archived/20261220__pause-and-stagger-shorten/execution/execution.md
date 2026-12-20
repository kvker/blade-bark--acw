# 执行记录 — 硬直窗口 25% + 三模式游戏内暂停/继续

## 分支与改动范围

- 分支：`feat/modes-difficulty-duration`，基于 `6b2dcbd`（分支顶，微信侧同步提交；主项目代码树当时为 `f8f15e7`），仅修改 `projects/game/**` 与本 artifact；未触碰 `projects/wechat-minigame/**`、未合并 main、未动平台包。
- 代码文件：`src/config.ts`、`src/game/difficulty.ts`（注释）、`index.html`、`src/style.css`、`src/main.ts`、`src/vite-env.d.ts`、`locales/en.json`、`locales/zh.json`、`scripts/e2e.mjs`、`src/game/difficulty.test.ts`、`src/game/swordplay.test.ts`、`src/render/swordHitReact.test.ts`、`README.md`。
- commit：首轮代码 `c5ac2a8`（feat(swordplay+pause)，仅 `projects/game`）、首轮 artifact docs `d5cfb42`、首轮 review 记录 `（本次提交）`；**首轮 review 发现 2 项 AC-3 缺陷 → 修复代码 **`e10b0b9`**（只动 `src/main.ts` + `scripts/e2e.mjs`）+ README/artifact 文档随复审提交；最终代码树 = `e10b0b9`。

## 实际产出

### A. 硬直窗口（`staggerMs` 1800 → 450，原 25%）

- `src/config.ts`：`DEFAULT_CONFIG.swordplay.staggerMs = 450`（注释注明 25% 与四档 563/450/338/225ms）。
- `difficulty.ts` 注释同步；`applyDifficulty` 既有 `Math.round(sp.staggerMs * spTiming)` 生成 563 / 450 / 338 / 225ms（562.5→563、337.5→338）。
- 引擎 `swordplay.ts` 零改动；破绽 HUD / 倒计时条读 `staggerTotal`/`staggerRemaining` 自动同步；命中后仍立即结束硬直 → `postBlockRecoveryMs` 380ms → 下一招原间隔。
- `#20` 的 `src/render/swordHitReact.ts`（受击回弹动画 25%）未改；`swordHitReact.test.ts` 中 `staggerMs` 期望 1800→450。

### B. 三模式游戏内暂停 / 继续

- `index.html`：新增 `ico-pause` symbol、`#btn-pause.pause-btn`（canvas 之后、z-index 17）；`#screen-pause` 卡片改为明确按钮 `#btn-resume`（RESUME / 继续守夜）、`#btn-pause-restart`（RESTART / 重新开始）、`#btn-pause-home`（MAIN MENU / 返回主菜单）；`pauseHint` 改 `Take a breath — the vampire waits.` / 歇口气，吸血鬼在等你。
- `style.css`：`.pause-btn`（44px 圆角玻璃、左上安全区、hover/active/focus-visible）、`.pause-card` 按钮布局（`width: min(86vw, 340px)`、3 按钮等宽纵向）、`.screen--pause { cursor: default }`；**`#app { overflow: hidden; overflow: clip; }`** 修复新增按钮后 `#app` 在 320 宽被焦点/scrollIntoView 滚动（实测 scrollLeft/Top 8/36 导致整屏偏移）的问题。
- `main.ts`：`pauseBtn` 显隐（仅 `playing`/`countdown`）；`pauseGame(needsGesture, byUser)` 防 `adPlaying`/重复；`dismissPause()`；`resumeGame()` 继续前 `config.countdownMs = 1500ms` 3-2-1 准备倒计时（帧循环 `resumeCountdown` 分支：显示 3-2-1、`sfx.countdownTick`、仅 `renderOnly`，引擎/计时/顿帧冻结；结束 `GO` 0.72s）；`restartFromPause()` 直接 `startRoundNow()`（绕过平台广告 hooks）；`backToMenuFromPause()` 解除暂停冻结后 `goHome()`；点击遮罩背景不再恢复；键盘 P 暂停/继续、Esc 暂停与暂停时继续（Enter/Space 继续）；剑斗 pointerdown 忽略 `.pause-btn`；平台 `onResume` 只在 `!pauseByUser` 时自动恢复；`getPauseState()` 调试接口 + `vite-env.d.ts`。
- `locales`：en/zh 各 **112** 键、集合一致（新增 `pauseResume` / `pauseRestart` / `pauseAria`，改 `pauseHint`）。

### C. 测试 / 文档

- `difficulty.test.ts`：硬直期望改 563/338/225 + 基准 450。
- `swordplay.test.ts`：`staggerRemaining` ≤0.45 / `staggerTotal` 0.45；提前量改为 `staggerMs − postBlockRecoveryMs = 70ms`；新增 `it.each` 四难度硬直窗口（`Math.round(450×scale)`、初始剩余、窗口结束前 30ms 仍 staggered、过期后点击无效 hp 仍 10 / strikes 0）+「硬直窗口内 0.4s 仍可命中」；30s 档 10 血自动对局恢复 `worst < 30s` 断言。
- `scripts/e2e.mjs`：桌面暂停用例改明确按钮 + 背景不恢复 + 继续 3-2-1 冻结/恢复；剑斗 menu 硬直 900→225、切回普通断言 stagger 450；破绽 HUD 断言 `stagger ∈ (0.2, 0.45]`、`staggerTotal=0.45`、倒计时条比例 0–100%；新增 `testPauseAndStagger()`（见下）。
- `README.md`：硬直 1.8s→450ms、难度表硬直列 563/450/338/225ms、配置表 `staggerMs 450`、自动对局说明、地狱 225ms 实操极难记录、暂停按钮 & 暂停与继续章节、隐藏键盘回退、单测 141 条。

## 验证证据

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型检查 | `npm run typecheck` | ✅ 0 error |
| 单元测试 | `npm test` | ✅ 11 文件 **141 项**全过（原 136 → +5） |
| 构建 | `npm run build:web` | ✅ `dist-web/assets/index-DQ0Ys0uA.js` 727.13 kB / `style-BMAi4h52.css` 37.44 kB（gzip 9.26）/ `i18n.json` 4.63 kB / `index.html` 21.27 kB（首轮修复前为 `index-B_McE5hR.js` 727.08 kB） |
| 端到端 | `node scripts/e2e.mjs http://127.0.0.1:5174/`（dev `bb-swordplay-dev`） | ✅ **156 项 ✓ / 0 失败**，退出码 0（原 129 → +24 → 首轮修复 +3） |
| locales | 键集合对比 | ✅ en 112 / zh 112 / 差集空 |
| 截图 | `tmp/pause-stagger-shots.mjs` → `tmp/pause-stagger-shots/` | ✅ 15 张 |

### 单测要点（141 项）

- 硬直窗口四难度：简单 563 / 普通 450 / 困难 338 / 地狱 225ms；精准化解后 `staggerTotal = staggerMs/1000`、初始 `staggerRemaining ∈ (total−0.03, total]`；窗口结束前 30ms 仍 `staggered`；越过窗口后 `enemy.state !== 'staggered'`、`staggerRemaining === 0`，再点左右键无 `sword_combo_hit`、hp 仍 10、strikes 0、parries 1。
- 窗口内攻击：普通 450ms 下化解后 0.4s 仍 `staggered`，点短刀命中掉 1（hp 9、strikes 1）。
- 命中后提前量：`second.startAt = attackAt + postBlockRecoveryMs(0.38) + nextGap`，比等硬直自然结束（`swipeAt + 0.45 + nextGap`）早 70ms（`stagger − postBlockRecovery`）。
- 自动对局 50 种子 × 4 难度 × 4 血量档（1/240s，`extendSwordplayTimeline` 续接，自动玩家在精准窗口前 50ms 滑动、硬直出现当帧出手）**全部 50/50 获胜、0 失败**，最坏用时与改前完全一致（自动玩家不受 450ms 窗口影响）：

| 血量档 | 简单（硬直 563ms） | 普通（450ms） | 困难（338ms） | 地狱（225ms） |
| --- | --- | --- | --- | --- |
| 30s 档（10 血） | 21.52s | 19.26s | 14.68s | 10.13s |
| 60s 档（20 血） | 42.63s | 38.03s | 28.60s | 19.25s |
| 120s 档（40 血） | 85.10s | 75.80s | 56.68s | 37.80s |
| 300s 档（100 血，不计时） | 212.75s | 189.36s | 141.21s | 93.49s |

  （单测内置 20 种子：四档难度 10 血 & 100 血全部 victory；10 血 `worst < 30s` 断言恢复并通过。50 种子数据来自一次性 `_tmp_measure.test.ts`，已删除。）
- **实话记录**：地狱 225ms（约 13.5 帧 @60fps）对真人加上触屏延迟实操极难，简单 563ms / 普通 450ms 也明显更紧；按智深「砍到 25%」要求如实执行，未自行折中。

### e2e 要点（首轮 153 → 修复后 156 项 ✓）

首轮新增 24 项 + 修复补 3 项：

- **布局（9 项）**：390×844 / 360×640 / 320×568 × classic / frenzy / swordplay：`#btn-pause` 44×44 在屏内、`aria-label=Pause`、无 `is-hidden`；与 `.hud__timer`、`.hud__score`、`.sword-hud__enemy`、`#sword-hearts`、`#btn-strike`、`#btn-block` 均无重叠（暂停按钮 [8,10,52,54]；320 经典 timer [67,11,253,71]、score [31,76,289,104]；320 剑斗 enemy [70,14,250,47]、hearts [14,62,104,88]、strike [34,454,126,546]、block [194,454,286,546]）。
- **经典暂停流（7 项）**：点 `#btn-pause` → 遮罩可见 + 三按钮 `RESUME / RESTART / MAIN MENU` + `paused && pauseByUser` + 暂停按钮隐藏；点背景不恢复；继续 → 遮罩关、`resumeCountdown > 1.2`、显示 `3`、期间 elapsed 冻结；倒计时结束 → elapsed 继续、`playing`、enemy 状态延续、暂停按钮重现；键盘 `P` 暂停→`P` 继续（3-2-1）；`Esc` 暂停→`Esc` 继续；`RESTART` → 遮罩关、新一局倒计时/`elapsed<0.5`、HUD 0/0、无暂停/无继续倒计时；`MAIN MENU` → 菜单、遮罩/暂停按钮隐藏、`paused=false`；桌面暂停冻结 1.2s 快照完全一致（elapsed/enemy/remaining/timer）。
- **剑斗暂停与硬直（8 项）**：四难度硬直配置 563/450/338/225；windup 中点点暂停按钮 → `defense=null`、parries/blocks 0；暂停中左键区拖动无效；等待 1.2s elapsed / windup / hitAt 全冻结；`RESUME` 后 3-2-1 期间仍冻结（elapsed 不变、仍 windup、3 心）；倒计时结束后该招正常命中掉 1 心（hearts 2、parries 0、blocks 0、defense null）→ 证明暂停按钮点击与暂停拖动未触发滑窗；硬直破绽 HUD 出现时 `staggerTotal=0.45`、`staggerRemaining ∈ (0,0.45]`、`comboCount=×1`、倒计时条 0–100%；约 0.45s 后状态离开 staggered、剩余 0、破绽提示隐藏；过期后点 `#btn-strike` 无效（hp 10、strikes 0、parries 1）。
- 首轮 review 修复补 3 项：经典 3-2-1 期间按 Space / 点 BLOCK 被忽略（恢复后该刺击仍命中判负、blocks=0）；剑斗 3-2-1 期间拖动滑窗 / q·空格·j / 点 STRIKE·BLOCK 全部被忽略（冻结、无 defense/parry/block/strike，恢复后该招正常掉心、strikes 0）；开局 countdown 中暂停→继续，3-2-1 结束后数字与引擎倒计时逐帧一致（显示 2 不再错位成 1）。
- 既有 129 项全部保持通过（桌面暂停改为按钮 + 准备倒计时；剑斗硬直相关断言按 450ms 更新）。

### 截图（`~/ .raft/agents/5d542650-7996-4f80-a393-8cac4e69f4cb/tmp/pause-stagger-shots/`，2x DPR，15 张）

- 三模式 HUD 暂停按钮：`hud-{classic,frenzy,swordplay}-{390,320}.png`（剑斗 100 血 HUD：左上暂停按钮、BOSS 血条、3 心、滑窗提示，互不遮挡）。
- 暂停遮罩：`overlay-{classic,frenzy,swordplay}-{390,320}.png`（`PAUSED` + `RESUME / RESTART / MAIN MENU`；卡片 390 `[27,254,363,590]`、320 `[22,107,298,461]` 在视口内）；中文 `zh-hud-swordplay-390.png`、`zh-overlay-swordplay-390.png`（已暂停 / 继续守夜 / 重新开始 / 返回主菜单）。
- 硬直 450ms 破绽 HUD：`swordplay-stagger-450ms-390.png`（精准化解后 ~60ms：`staggerRemaining 0.433 / staggerTotal 0.45`、倒计时条 96.3%、`STAGGER — 1 HIT! ×1`）。

## 偏离设计 / 补充决策

- 暂停按钮放在**左上角**而非右上 chip 行：320 宽经典 HUD 分数 chip 右缘到 289px，右上 44px 按钮需 268–312 会重叠；左上角 [8,10,52,54] 在三种模式与 390/360/320 下均不压任何 HUD，且完全远离底部左右 1/4 剑斗滑动起手键位（e2e 9 组几何验证）。
- 继续倒计时复用 `config.countdownMs`（1.5s）与 `#countdown` 遮罩；若暂停发生在开局 countdown 阶段，恢复先跑 1.5s 准备倒计时再继续原开局倒计时。
- `RESTART` 走 `startRoundNow()` 而非 `startRound()`，避免 Poki/GameDistribution 广告 hooks 在暂停中触发（满足「暂停中不触发广告」）。
- 新增 `#app { overflow: clip }`：修复新加暂停卡片按钮后 `#app` 可被滚动的潜在问题（此前未暴露）。
- 硬直取整：`Math.round(450×1.25)=563`、`Math.round(450×0.75)=338`（BB负责人需求写 562.5 / 337.5，代码沿用既有 `Math.round` 取整，已在 README/design 写明）。
- artifact 保持活跃 completed（未归档，等 @BB负责人 决定）。

## 首轮独立 review 发现与修复

首轮独立子代理 review（session `ses_d6c1c042cffeArI7s2DWOJ8qg8`）：AC-1/2/4/5 PASS，AC-3/AC-6 REVIEW，发现 2 项真实缺陷（均属新功能内，不阻塞旧功能）：

1. **3-2-1 准备倒计时期间输入未冻结**（`main.ts`）：`resumeGame()` 后 `paused=false` 而引擎 phase 仍 `playing`，倒计时期间滑动/按钮/按键会入队并在恢复第一帧按冻结 elapsed 结算 → 可预输入拿免费完美架招/格挡。
   - 修复：`swordInputActive()` 增加 `resumeCountdown > 0` 判 false（阻止滑窗 pointer 入队）；`strikeBtn`/`blockBtn` 的 `pointerdown` 与 `detail===0` click 增加 `resumeCountdown === 0` 条件（期间只 `pulsePad` 反馈）；`window keydown` 在 `phase !== 'playing'` 之后增加 `if (resumeCountdown > 0) return;`（P/Esc 暂停在更前面仍可用）；`dismissPause()` 调 `releaseInputs()` 清残留指针。
2. **开局 countdown 中暂停→继续后倒计时数字错位一格**（`main.ts`）：准备倒计时写 `countdownNumber` 但 `lastCountdownNumber` 仍是暂停前数值，`updateUi` 因 `n === lastCountdownNumber` 不重写文本。
   - 修复：准备倒计时归零时 `lastCountdownNumber = 0`，让 `updateUi` 下一帧按引擎当前 countdown 阶段重新写入数字（并恢复 tick）。
3. 顺手清理只写不读的 `pauseNeedsGesture` 变量（`pauseGame(_needsGesture, byUser)` 保留签名兼容既有调用）。

修复后复跑：typecheck 0 error；`npm test` 11 文件 141 项全过；`node scripts/e2e.mjs http://127.0.0.1:5174/` **156 项 ✓ / 0 失败**；`build:web` ✅ `index-DQ0Ys0uA.js` 727.13 kB / `style-BMAi4h52.css` 37.44 kB；复跑首轮 review 的 `/tmp/review-edge.mjs`：B1 经典暂停继续后刺击命中判负（blocks 0）、B2 剑斗恢复后掉 1 心（parries 0、defense null）、A 在 `resumeCd=0` 后 `phaseTime 0.58/0.68` 显示 `2` 与期望一致。

## 复审结论（独立子代理，同一 session `ses_d6c1c042cffeArI7s2DWOJ8qg8`）

- 首轮 REVIEW（AC-1/2/4/5 PASS，AC-3/6 REVIEW，digest `6df053a38e4c70eb6242964c2f6af264b652ee0c9a1e3fc97283901336f56fa0`，2 项缺陷）→ 修复 `e10b0b9` + 文档 `3e23b60` → 复审 **PASS**（AC-1..AC-6 全部 PASS，`unresolved: []`，reviewedAt `2026-12-20T15:06:16Z`）。
- `review/review.json` 整体覆盖为 AC-1..AC-6 PASS，报告 `review/review-report.md` 记录首轮→修复→复审全过程。
- 门禁：`node .agents/skills/an-review/scripts/review-task.mjs artifacts/20261220__pause-and-stagger-shorten` → exit 0 / Archive gate PASS；Review digest `26f5facaaec99af7c0d624bd7a1e89c68ae46606620bca7895083ae52ae19340`。
- 复审亲自复跑：typecheck 0 error；`npm test` 11 文件 141 项；e2e 156 项 ✓ / 0 ✗；`build:web` `index-DQ0Ys0uA.js` 727.13 kB / `style-BMAi4h52.css` 37.44 kB；`/tmp/review-edge.mjs` B1/B2/A 修复验证通过；补充 `/tmp/review-edge2.mjs` J/K/L（3-2-1 内 Enter/Space/j/q；经典真实点击 STRIKE/BLOCK；3-2-1 中 P 重暂停再恢复）全过；50 种子 × 4 难度 × 4 血量档自动对局 200/200 胜与表一致。
- 非阻塞备注：点 RESUME 后焦点留在隐藏的 btn-resume 上（3-2-1 内 Enter/Space 只触发 resumeGame 早退、无害）；地狱 225ms 实操极难已记录。
- 本 artifact 置 completed 后按 `$an-archive` 事务脚本归档；同日 `#22` 发布交付（合 main / PUBLISHING / 9 平台包 / iOS 1.3.0 Build 6）见 #bladebark:#22 与 main 提交记录。
