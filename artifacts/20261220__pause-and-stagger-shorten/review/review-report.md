# Review 报告 — 硬直窗口 25% + 三模式游戏内暂停/继续

- **Artifact**：`artifacts/20261220__pause-and-stagger-shorten`（L2，`in_progress`）
- **审阅范围**：`6b2dcbd..d5cfb42`（代码 `c5ac2a8` 仅 `projects/game` 13 个文件；docs `d5cfb42` 仅本 artifact 5 个文档 + `artifacts/index.json`）。工作区 `projects/wechat-minigame/**` 并行 WIP 与 `execution/execution.md` 的 commit 补记未纳入本次审阅、未触碰。
- **审阅方式**：全新上下文独立审阅 diff + 亲自复跑 typecheck / 单测 / e2e / build:web + 自写独立复核脚本（Vite SSR 直载模块、Playwright 边界脚本 `/tmp/review-edge.mjs`，均未改仓库）。
- **结论**：**REVIEW**（6 项完成标准：AC-1 / AC-2 / AC-4 / AC-5 PASS，AC-3 / AC-6 REVIEW；2 项未解决缺陷）
- **reviewedAt**：`2026-12-20T14:47:42Z`
- **Review digest**（`review-task.mjs` 输出）：`6df053a38e4c70eb6242964c2f6af264b652ee0c9a1e3fc97283901336f56fa0`
- **门禁**：`node .agents/skills/an-review/scripts/review-task.mjs artifacts/20261220__pause-and-stagger-shorten` → **Archive gate: REVIEW，退出码 3，Blockers: None**（无结构性问题；因 AC-3/AC-6 为 REVIEW 且存在 2 项 unresolved，按 an-review 规则保持 `in_progress`，待修复后重审 PASS 再 completed）。

## 一、AC 逐项结论

| AC | 结论 | 一句话 |
| --- | --- | --- |
| AC-1 硬直 25% | PASS | 基准 `staggerMs=450`，独立复核 563/450/338/225ms；`swordplay.ts` 与 #20 渲染文件哈希与 `6b2dcbd` 一致；命中后 380ms 短收招、下一招间隔仍在 650–1250 (488–938/325–625) 原区间；窗口过期点击无效。 |
| AC-2 暂停按钮与布局 | PASS | `#btn-pause` 44px 左上安全区、z-index 17、aria=Pause、仅 countdown/playing 显示；e2e 9 组无重叠；en/zh 各 112 键；点击不触发滑窗、暂停中拖动无效；`#app overflow: clip` 实测 scrollLeft/Top=0 且菜单不依赖 #app 滚动。 |
| AC-3 暂停冻结与继续 | **REVIEW** | 状态机主体全部正确（冻结引擎/音效、三按钮遮罩、背景不恢复、1.5s 3-2-1 期间引擎不推进且状态保留、P/Esc、重启不走广告、回菜单、手动暂停切后台保持、自动暂停、adPlaying 守卫）；**但**（1）3-2-1 准备倒计时期间输入未冻结：滑动/空格会入队并在恢复第一帧按冻结时刻结算，可稳定获得完美架招/格挡；（2）开局 countdown 中暂停→继续后，数字停留在 `1` 而实际应为 `2` 约 0.45s。 |
| AC-4 验证复跑 | PASS | typecheck 0 error；单测 11 文件 141 项；e2e 153 项 ✓ / 0 ✗ 退出码 0；`build:web` 产物 `index-B_McE5hR.js` 727.08 kB / `style-BMAi4h52.css` 37.44 kB；15 张截图存在且抽查内容正确。 |
| AC-5 自动对局记录 | PASS | 独立重写 50 种子 × 4 难度 × 4 血量档仿真：200/200 全胜，最坏用时 21.52/19.26/14.68/10.13s、42.63/38.03/28.60/19.25s、85.10/75.80/56.68/37.80s、212.75/189.36/141.21/93.49s，与 execution 表逐项一致；单测 20 种子全胜且 10 血 `<30s`。 |
| AC-6 Artifact 流程 | **REVIEW** | artifact 目录/契约/索引与改动范围均正确（19 文件 = 13 game + 5 docs + index；未混入微信侧、未合并 main、未动已归档 artifact）；但 review 未 PASS，尚待修复缺陷后重审 PASS → completed → 最终 commit 与通知。 |

## 二、发现的问题（2 项，均为 AC-3，真实可复现）

### 缺陷 1（P1/P2，功能）：继续对局 3-2-1 准备倒计时期间输入未冻结，可在倒计时内“预输入”并稳定获得完美架招 / 格挡

- **位置**：`projects/game/src/main.ts`
  - `swordInputActive()`（1503-1506）只判断 `!isSwordplay() || paused || adPlaying || debugFreeze` 与 `phase === 'playing'`；`resumeGame()` 解除 `paused` 后引擎 `phase` 仍是 `playing`，准备倒计时期间 `resumeCountdown > 0` 返回 `true`。
  - `frame()` 的 `resumeCountdown` 分支（1377-1398）只是不调用 `engine.step`，但下面的输入处理器均未判 `resumeCountdown`：`strikeBtn`/`blockBtn` 的 pointerdown/click（1422-1488）、swipe 的 pointerdown/pointermove（1508-1537）、`keydown` 的 playing 分支（1697-1741）。
  - 引擎侧 `src/game/swordplay.ts:192-206` 的 `swipe()/pressThrust()/pressShield()`（以及经典引擎 `pressShield()/pressThrust()`）只检查 `phase === 'playing'`，于是把输入排入 `swipeQueued/attackQueued/shieldQueued/thrustQueued`，倒计时结束第一帧按暂停时刻的冻结 `elapsed` 结算。
  - 对比：开局 `countdown` 阶段 `phase !== 'playing'`，输入一律被拒绝（只 `pulsePad`），两处行为不一致。
- **复现 A（剑斗，完美架招）**：390×844 剑斗普通难度 → `__daodun.debugPlay([{type:'diagLeft', startAt:0.6}])` → 等 `elapsed ≈ 1.10`（`hitAt ≈ 1.16`）点 `#btn-pause` → 点 `#btn-resume` → 在 3-2-1 显示期间从左侧 (95,600) 拖到 (35,540) → 倒计时结束 300ms 后快照：
  `elapsed=1.333, enemy='staggered', parries=1, defense={kind:'parry', weapon:'blade', direction:'upLeft', grade:'perfect', total:0.26}, hearts=3`（倒计时期间 `elapsed` 未变，但 swipe 已入队并在恢复瞬间按冻结时刻判成精准化解）。
- **复现 B（经典，空格格挡）**：经典模式 `__daodun.debugPlay([{type:'thrust', startAt:0.4}])`（`hitAt=0.96`）→ `elapsed=0.90` 时点 `#btn-pause` → 点 `#btn-resume` → 3-2-1 期间按 `Space` → 恢复后 `elapsed=1.312, enemy='recover', score.blocks=1, counters=0`，未掉血（暂停中按 Space 只触发继续、不误触盾键这点是通过的；问题在于恢复后的倒计时期间 Space 被排队）。
- **影响**：1.5s 准备倒计时名为“期间冻结”，但输入未冻结；玩家只要在敌人出招时暂停→点继续→在 3-2-1 里从容滑动/按盾，恢复瞬间 100% 精准化解/格挡——暂停成了免费完美架招窗口（地狱/困难 90ms/135ms 精准窗口下尤甚），也让“避免突然挨招”的倒计时变成可利用机制；玩家在倒计时中无意的点击/空格也会在恢复瞬间变成一次攻击/格挡。
- **建议修复**：把 `paused || resumeCountdown > 0` 统一视为输入冻结：
  1. `swordInputActive()` 增加 `if (resumeCountdown > 0) return false;`；
  2. `strikeBtn`/`blockBtn` pointerdown 与 detail===0 click、swipe `pointermove`、`keydown` 的 `playing` 分支在 `resumeCountdown > 0` 时直接 `return`（或仅 `pulsePad` 反馈，不调用 `engine.press*/swipe`）；
  3. 建议再在 `pauseGame` 之后/`dismissPause` 时确保 `swipePointer = null`（已有 `releaseInputs()`，但 `resumeGame` 未清 `swipePointer`）；
  4. 补 e2e：3-2-1 期间滑动/按 Space/点 STRIKE 后，恢复时 `parries=0, blocks=0, strikes=0` 且该招按原轨迹命中掉心。

### 缺陷 2（P3，UI）：开局 `countdown` 阶段暂停 → 继续，准备倒计时结束后显示的数字错位

- **位置**：`projects/game/src/main.ts` `resumeGame()`（723-734）/ `frame()` 的 `resumeCountdown` 分支（1377-1398）把 `countdownNumber.textContent` 依次写成 `3 → 2 → 1`，但没有同步 `lastCountdownNumber`；准备倒计时结束后回到原开局 countdown，`updateUi()`（1278-1288）只在 `n !== lastCountdownNumber` 时重写文本，因此画面停留在 `1`。
- **复现**：390×844 经典模式 → 点 `#btn-start` → 等 `#countdown-number` 显示 `2`（`phaseTime ≈ 0.55`）→ 点 `#btn-pause`（倒计时阶段按钮可见）→ 点 `#btn-resume` → 每 100ms 采样：
  `resumeCountdown>0` 期间显示 `3→2→1`（正常）；`resumeCountdown=0` 后样本 `phase='countdown', phaseTime=0.55/0.60/0.70, shown='1'`，按 `updateUi` 公式应显示 `2`（共 11 个不匹配样本，直到 `phaseTime≈1.0` 变 `1`，随即 GO）。准备倒计时本身 3-2-1 正常，问题只在恢复原开局倒计时后的数字。
- **影响**：仅视觉（开局倒计时中暂停这一可达路径），但暂停按钮在 countdown 阶段按设计可见，属明确支持流程。
- **建议修复**：`resumeCountdown` 归零且引擎 `phase === 'countdown'` 时置 `lastCountdownNumber = 0`（或在 `updateUi` 的 countdown 分支无条件写 `countdownNumber.textContent = String(n)`）；补 e2e 覆盖“开局倒计时中暂停→继续→显示数字与引擎剩余时间一致”。

## 三、亲自复跑结果

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型检查 | `cd projects/game && npm run typecheck` | ✅ `tsc --noEmit` 退出 0，0 error |
| 单元测试 | `cd projects/game && npm test` | ✅ **11 文件 141 项**全过（`Test Files 11 passed (11)` / `Tests 141 passed (141)`，590ms） |
| 端到端 | `cd projects/game && node scripts/e2e.mjs http://127.0.0.1:5174/` | ✅ 退出码 **0**，日志 152 行 `  ✓` + 汇总行 `全部端到端检查通过 ✓` = **153 项 ✓ / 0 ✗**（含 `testPauseAndStagger()` 24 项） |
| Web 构建 | `cd projects/game && npm run build:web` | ✅ `dist-web/assets/index-B_McE5hR.js` 727.08 kB（gzip 189.97，727082 B）/ `style-BMAi4h52.css` 37.44 kB（gzip 9.26，37447 B）/ `i18n.json` 4.63 kB / `index.html` 21.27 kB |
| 改动范围 | `git diff --name-only 6b2dcbd..d5cfb42` | ✅ 19 个文件：`projects/game` 13 个 + artifact 5 个文档 + `artifacts/index.json`；`projects/wechat-minigame/**` 与旧 artifact 0 改动；分支 `feat/modes-difficulty-duration`，`main` 仍 `606b5cc` |
| 引擎/#20 未改 | `git show 6b2dcbd:<file> \| shasum` vs 当前 | ✅ `swordplay.ts` 同为 `6f50e696…`；`swordHitReact.ts` 同为 `61b25f49…` |
| 四难度配置 | Vite SSR 直载 `config.ts` / `difficulty.ts` | ✅ `DEFAULT_CONFIG.swordplay.staggerMs=450`；easy 563 / normal 450 / hard 338 / hell 225；`postBlockRecoveryMs` 475/380/285/190；gap 650–1250 / 650–1250 / 488–938 / 325–625；窗口/血量/伤害/无敌未变 |
| 硬直行为 | Vite SSR 直载 `SwordplayEngine` 独立仿真 | ✅ 四难度 `staggerTotal`=0.563/0.45/0.338/0.225；过期后 `idle`、`staggerRemaining=0`、点击无 `sword_combo_hit`（hp 10 / strikes 0）；窗口内出手 hp 9 / strikes 1 / `recover`；下一招 startAt−attackAt 扣 380ms 系后间隔 1061/1061/794/526ms 均在原 gap 区间 |
| Locales | 脚本对比 en/zh 键集合 | ✅ 各 **112** 键（`text` 对象），双向差集均为空；新增 `pauseResume`/`pauseRestart`/`pauseAria` 并改 `pauseHint` |
| 自动对局 | 独立 50 种子 × 4 难度 × 4 血量档仿真 | ✅ 200/200 胜，最坏用时与 execution 表完全一致（见 AC-5） |
| 截图 | `.../tmp/pause-stagger-shots/` | ✅ 15 张齐全；抽查 `hud-swordplay-320.png`（暂停按钮左上、不压 BOSS 血条/3 心/底部键）、`overlay-classic-320.png`（PAUSED + RESUME/RESTART/MAIN MENU）、`zh-overlay-swordplay-390.png`（已暂停/继续守夜/重新开始/返回主菜单）内容正确 |
| 独立边界脚本 | `/tmp/review-edge.mjs`（Playwright，未改仓库） | 见下：通过项与 2 项缺陷复现 |

### 独立 Playwright 边界脚本实测摘要（`/tmp/review-edge.mjs`）

- 通过：经典暂停 1.2s 快照/计时冻结；点背景不恢复；`RESUME` 后 `resumeCountdown>1.2`、显示 `3`、期间 `elapsed` 冻结、结束后继续且 `enemy` 状态延续、暂停按钮重现；`P` 暂停→`P` 继续；`Esc` 暂停→`Esc` 继续；倒计时期间再按 `Esc` 立即重新暂停（`resumeCountdown=0`、`countdownHidden=true`、`overlayVisible=true`），再按 `Esc` 重新进入 1.5s 倒计时并恢复；`RESTART` 后 `phase=countdown, elapsed=0, blocks=0, counters=0, paused=false, resumeCountdown=0`，`adPlaying=false`、`completedRounds` 0→0、`lastInterstitialAt=null`（无广告调用、无 `revivedThisRound` 变化）；`MAIN MENU` 回菜单且遮罩/暂停按钮隐藏、`paused=false`；`result` 阶段暂停按钮隐藏且按 `P` 无效；手动暂停后 `blur` 保持 `paused=true, pauseByUser=true`；自动暂停（`blur`）`paused=true, pauseByUser=false`，此时再调 `pauseGame(true,true)` 不改变 `pauseByUser`（重复调用早退）；暂停中按 `Space` 只触发继续、不误触剑斗盾键（继续倒计时结束后该招正常命中 hearts 3→2、blocks/parries=0）；320×568 `#app` computed `overflow: clip`、`scrollLeft/Top=[0,0]`、暂停卡片 `[22.4,107,297.6,461]` 在视口内、菜单 `.menu` `[18,10.7,302,555.3]` 在屏内且 `#btn-start` 可见（菜单无 `overflow-y`，不依赖 `#app` 滚动）。
- **未通过（缺陷复现）**：见上文缺陷 1（剑斗 `parries=1, grade='perfect'`；经典 `blocks=1`）与缺陷 2（`shown='1' vs expected='2'` 共 11 个样本）。

## 四、其他核对与说明

- 平台 `onResume` 仅在 `paused && !pauseByUser` 时 `resumeGame()`（`main.ts:1771-1774`），平台 `onPause` → `pauseGame(false)` 保持 `pauseByUser`，与设计一致；非平台宿主 `manualFocusPause` 下 `blur`/`visibilitychange` 自动暂停沿用既有行为（需按钮/P/Esc 继续），未回归。
- `pauseNeedsGesture` 在本改动后仅写不读（死状态），无行为影响，可顺手清理。
- `restartFromPause` 走 `startRoundNow()` 不经 `startRound()` 的 Poki commercialBreak / GameDistribution pre-roll/mid-roll，`backToMenuFromPause` 在 `playing/countdown` 阶段回菜单也不命中 GD mid-roll（仅 `result` 触发），符合“暂停中不触发广告/复活”。
- `goHomeNow()` / `startRoundNow()` 均清空 `pauseByUser`、`resumeCountdown`、`resumeCountdownShown` 并隐藏遮罩/暂停按钮/倒计时；`pauseGame()` 清空 `resumeCountdown` 并隐藏 `#countdown`。
- 无阻塞性结构问题；`artifact.json` 保持 `in_progress`（未改），`review/` 之外未修改任何文件。

## 五、后续路径

1. 按缺陷 1、2 修复 `projects/game/src/main.ts`（及必要的 e2e 用例），重新 `typecheck` / `npm test` / `e2e` / `build:web`；
2. 重新独立 review：届时可将 AC-3/AC-6 更新为 PASS、结论 PASS（`acceptance: null`），门禁退出码 0 后将 `artifact.json` 与 `artifacts/index.json` 更新为 `completed`；
3. 提交最终 commit 并把结论发 `#bladebark:#21` 与 @BB负责人。
