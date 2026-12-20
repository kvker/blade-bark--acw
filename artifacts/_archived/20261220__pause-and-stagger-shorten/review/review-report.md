# Review 报告（复审）— 硬直窗口 25% + 三模式游戏内暂停/继续

- **Artifact**：`artifacts/20261220__pause-and-stagger-shorten`（L2，`in_progress`）
- **审阅人**：独立 Review 子代理（全新上下文，未参与实现；同一 session 复审）
- **审阅范围**：`6b2dcbd..3e23b60`（首轮代码 `c5ac2a8` + docs `d5cfb42`；首轮 review 记录随 `3e23b60` 入库；修复代码 `e10b0b9` 仅 `projects/game/src/main.ts` + `projects/game/scripts/e2e.mjs`；`3e23b60` 仅 `requirements.md` / `execution.md` / `README.md` + 首轮 review 文件）。工作区 `projects/wechat-minigame/**` 与微信 artifact 截图属并行 WIP，未纳入本次审阅、未触碰。
- **审阅方式**：逐行审阅 diff + 亲自复跑 typecheck / npm test / e2e / build:web + 复跑首轮自写 Playwright 边界脚本 `/tmp/review-edge.mjs` + 新增补充脚本 `/tmp/review-edge2.mjs`（均未改仓库）。
- **结论**：**PASS**（AC-1..AC-6 全部 PASS；`unresolved: []`；`acceptance: null`）
- **reviewedAt**：`2026-12-20T15:06:16Z`
- **Review digest**（`review-task.mjs` 输出）：`26f5facaaec99af7c0d624bd7a1e89c68ae46606620bca7895083ae52ae19340`
- **门禁**：`node .agents/skills/an-review/scripts/review-task.mjs artifacts/20261220__pause-and-stagger-shorten` → **Archive gate: PASS，退出码 0，Blockers: None**（6 项标准全覆盖、Pending 0、Unresolved 0）。

## 一、两轮审阅历程

| 轮次 | 范围 | 结论 | 要点 |
| --- | --- | --- | --- |
| 首轮 | `6b2dcbd..d5cfb42`（`c5ac2a8` + `d5cfb42`） | **REVIEW**（AC-1/2/4/5 PASS，AC-3/AC-6 REVIEW，2 项 unresolved，门禁退出 3） | 硬直/暂停主体全部正确；发现 2 项 AC-3 真实缺陷：① 3-2-1 准备倒计时期间输入未冻结，可预输入拿完美架招/格挡；② 开局 countdown 中暂停→继续后倒计时数字错位（显示 1 而应为 2） |
| 修复 | `e10b0b9` | — | 仅 `src/main.ts` + `scripts/e2e.mjs`：3-2-1 期间冻结输入；准备倒计时归零重置 `lastCountdownNumber`；清理只写不读的 `pauseNeedsGesture`；e2e +3 项 |
| 复审 | `d5cfb42..3e23b60`（代码树 = `e10b0b9`） | **PASS**（AC-1..AC-6 全 PASS，门禁退出 0） | 2 项缺陷均已正确修复且无新回归；requirements AC-3/AC-4 文字同步更新；复跑全部数据吻合 |

## 二、AC 逐项结论（复审）

| AC | 结论 | 一句话 |
| --- | --- | --- |
| AC-1 硬直 25% | PASS | 基准 `staggerMs=450`，四难度 563/450/338/225ms；`swordplay.ts` / `swordHitReact.ts` 哈希与 `6b2dcbd` 一致；命中后 380ms 短收招、下一招原间隔；窗口过期点击无效；修复 commit 未触碰 config / difficulty / 引擎 / 单测。 |
| AC-2 暂停按钮与布局 | PASS | `#btn-pause` 44px 左上安全区、aria=Pause、仅 countdown/playing 显示；e2e 9 组无重叠；en/zh 各 112 键一致；点击不触发滑窗、暂停中拖动无效；`#app overflow: clip` 无菜单回退；修复 commit 未触碰 index.html / style.css / locales。 |
| AC-3 暂停冻结与继续 | **PASS** | 首轮 2 项缺陷由 `e10b0b9` 修复：3-2-1 期间滑动/按钮/键盘输入全部被忽略（经典恢复后刺击命中判负 blocks=0；剑斗恢复后 hearts 2、parries 0、defense null、strikes 0）；开局 countdown 暂停→继续后 `resumeCd=0` 起数字逐帧一致（phaseTime 0.58 显示 `2`）。其余状态机路径复测无回归。 |
| AC-4 验证复跑 | PASS | typecheck 0 error；单测 11 文件 141 项；e2e 退出 0、**156 项 ✓ / 0 ✗**（新增 3 项通过）；`build:web` → `index-DQ0Ys0uA.js` 727.13 kB / `style-BMAi4h52.css` 37.44 kB / `i18n.json` 4.63 kB / `index.html` 21.27 kB；15 张截图齐全；README 已同步说明。 |
| AC-5 自动对局记录 | PASS | 独立 50 种子 × 4 难度 × 4 血量档仿真 200/200 全胜，最坏用时 21.52/19.26/14.68/10.13s、42.63/38.03/28.60/19.25s、85.10/75.80/56.68/37.80s、212.75/189.36/141.21/93.49s，与 execution 表逐项一致；单测 20 种子全胜且 10 血 `<30s`。 |
| AC-6 Artifact 流程 | **PASS** | `6b2dcbd..3e23b60` 共 21 文件 = game 13 + 本 artifact 7（raw/requirements/design/execution/review.json/review-report.md）+ index.json；无微信侧、无旧 artifact 改动、未合并 main；review.json 覆盖为 PASS，门禁退出 0；后续 completed 更新与最终 commit/通知由主流程完成。 |

## 三、首轮缺陷修复核对（`e10b0b9`）

### 缺陷 1：3-2-1 准备倒计时期间输入未冻结 → 已修复

- **修复点**（`projects/game/src/main.ts`）：
  - `:1501-1504` `swordInputActive()` 增加 `resumeCountdown > 0` 返回 `false`（剑斗拖窗 pointerdown/pointermove 不入队）；
  - `:1432 / :1448 / :1466 / :1482` `strikeBtn` / `blockBtn` 的 `pointerdown` 与 `detail === 0` click 增加 `resumeCountdown === 0` 条件（期间仅 `pulsePad` 反馈，不调用 `engine.pressThrust/pressShield`）；
  - `:1699` `window keydown` 在 `if (phase !== 'playing') return;` 之后增加 `if (resumeCountdown > 0) return;`（其前面的 `paused` 分支与 `P/Esc` 暂停分支仍可用，3-2-1 中可按 P/Esc 再次暂停）；
  - `:708-718` `dismissPause()` 增加 `releaseInputs()`，清空 `swipePointer` / 按键指针与按下态。
- **复审实测**：
  - 经典（`/tmp/review-edge.mjs` B1）：`debugPlay thrust startAt 0.4`（hitAt 0.96），`elapsed=0.904` 暂停 → RESUME → 3-2-1 期间按 `Space`：倒计时中 `elapsed=0.904` 冻结、`blocks=0`、`playerShield` 无；恢复后 `elapsed=0.962, enemy='recover', blocks=0, counters=0, phase='result'`（该刺击命中判负，无免费格挡）。补充脚本 K（3-2-1 内真实点击 `#btn-strike`/`#btn-block`）：`phase='result', outcome='defeat', score.blocks=0, counters=0`，期间 `player={mode:'idle',blocking:false,shield:null,thrust:null}`。
  - 剑斗（`/tmp/review-edge.mjs` B2）：`diagLeft startAt 0.6`（hitAt 1.16），`elapsed=1.10` 暂停 → RESUME → 3-2-1 期间左半区拖动：倒计时中 `parries=0, defense=null, hearts=3`；恢复后 `elapsed=1.417, enemy='recover', parries=0, defense=null, hearts=2, staggerRemaining=0`（滑窗被忽略，该招正常掉 1 心）。补充脚本 J：点 RESUME 后在 3-2-1 内连按 `Enter/Space/j/q`，之后 `hearts=2, parries=0, blocks=0, strikes=0, defense=null`（焦点虽停在隐藏的 `btn-resume` 上，Enter/Space 只触发 `resumeGame()` 的 `!paused` 早退，不进入引擎输入）。
  - 补充脚本 L：3-2-1 中按 `P` 重新暂停 → `paused=true, pauseByUser=true, resumeCountdown=0, overlayVisible=true, countdownHidden=true`；再按 `P` → 新 `resumeCountdown≈1.38` 并正常恢复 `elapsed=0.329`。
  - 本仓 e2e 新增 3 项中 2 项针对该缺陷，均 ✓（见下）。

### 缺陷 2：开局 countdown 中暂停→继续后倒计时数字错位 → 已修复

- **修复点**：`projects/game/src/main.ts:1389` 准备倒计时归零时 `lastCountdownNumber = 0;`，使随后的 `updateUi` 按引擎当前 `countdown` 阶段重新写数字（`updateUi` 会重算 `n`、写 `textContent`、重触发 `is-pop` 与 `sfx.countdownTick(false)`）。对 `playing` 阶段无副作用：仍走 `GO` 分支（`countdownGoTimer = 0.72`），`updateUi` 的 `lastPhase` 逻辑与暂停前一致。
- **复审实测**（`/tmp/review-edge.mjs` A 段）：390×844 经典，开局倒计时显示 `2`（`phaseTime≈0.55`）时暂停 → RESUME；`resumeCd > 0` 期间显示准备倒计时 `3→2→1`（设计预期）；`resumeCd === 0` 后首个样本 `phase='countdown', phaseTime=0.58, shown='2', expected=2, countdownHidden=false`（首轮该样本为 `shown='1'`）。本仓 e2e 新用例以 42 帧 rAF 逐帧断言 `text === String(exp)` 且存在 `exp===2 && text==='2'`，0 mismatch，通过。

### 清理项与回归检查

- `pauseNeedsGesture` 已完全移除（`grep -rn pauseNeedsGesture src scripts` 无结果），`pauseGame(_needsGesture, byUser = false)` 签名保持兼容既有调用与 `vite-env.d.ts`。
- 复审 diff 仅 `main.ts`（+12/−16 量级）与 `e2e.mjs`（+60 行上下），未触碰玩法引擎、配置、难度、样式、i18n、平台适配。
- `/tmp/review-edge.mjs` 其余段复跑全部通过：C（暂停中 Space 只继续不误触盾键：`hearts 2, blocks 0, parries 0, defense null`）；D（手动暂停 + blur 保持 `paused=true/pauseByUser=true`；自动暂停 `pauseByUser=false`，重复 `pauseGame(true,true)` 不覆盖）；E（3-2-1 中 Esc 重暂停并重新倒计时后正常恢复）；F（result 阶段暂停按钮隐藏、P 无效）；G（RESTART 后 `phase=countdown, phaseTime=0.08, elapsed=0, blocks/counters 0, paused=false, resumeCountdown=0, adPlaying=false, completedRounds 0→0, lastInterstitialAt=null`）；H（320×568 `overflow=clip`、`scrollLeft/Top=[0,0]`、暂停卡片 `[22.4,107,297.6,461]`、菜单 `[18,10.7,302,555.3]` 在屏内）；I（焦点行为正常）。

## 四、复审亲自复跑结果

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型检查 | `cd projects/game && npm run typecheck` | ✅ `tsc --noEmit` 退出 0，0 error |
| 单元测试 | `cd projects/game && npm test` | ✅ **11 文件 141 项**全过（`Test Files 11 passed (11)` / `Tests 141 passed (141)`） |
| 端到端 | `cd projects/game && node scripts/e2e.mjs http://127.0.0.1:5174/` | ✅ 退出码 **0**，155 行 `  ✓` + 汇总行 `全部端到端检查通过 ✓` = **156 项 ✓ / 0 ✗**；新增 3 项全部 ✓（经典 3-2-1 预输入忽略；开局 countdown 暂停→继续数字逐帧一致；剑斗 3-2-1 预输入忽略） |
| Web 构建 | `cd projects/game && npm run build:web` | ✅ `dist-web/assets/index-DQ0Ys0uA.js` 727.13 kB（gzip 189.99 kB，727139 B）/ `style-BMAi4h52.css` 37.44 kB（gzip 9.26 kB，37447 B）/ `i18n.json` 4.63 kB / `index.html` 21.27 kB，exit 0 |
| 改动范围 | `git diff --name-only 6b2dcbd..3e23b60` / `d5cfb42..3e23b60` | ✅ 首轮以来 21 文件 = game 13 + artifact 7（含 review 2 个）+ index.json；`e10b0b9` 仅 `src/main.ts` + `scripts/e2e.mjs`；`3e23b60` 仅 artifact 文档 + README.md；微信侧与旧 artifact 0 改动；`git show --stat e10b0b9` 已核对 |
| 引擎/#20 未改 | `git show 6b2dcbd:<file> \| shasum` vs 当前 | ✅ `swordplay.ts` 同为 `6f50e696…`；`swordHitReact.ts` 同为 `61b25f49…` |
| 四难度配置 | Vite SSR 直载 `config.ts` / `difficulty.ts` | ✅ `staggerMs=450`；563/450/338/225；`postBlockRecoveryMs` 475/380/285/190；gap 650–1250 / 650–1250 / 488–938 / 325–625；其余玩法常量未变 |
| 硬直行为 | Vite SSR 直载 `SwordplayEngine` 独立仿真 | ✅ 四难度 `staggerTotal` 0.563/0.45/0.338/0.225；过期点击无 `sword_combo_hit`（hp 10/strikes 0）；窗口内 hp 9/strikes 1/`recover`；扣 380ms 系后间隔 1061/1061/794/526ms 均在原 gap 区间 |
| Locales | 脚本对比 en/zh 键集合 | ✅ 各 112 键（`text` 对象），双向差集为空 |
| 自动对局 | 独立 50 种子 × 4 难度 × 4 血量档仿真 | ✅ 200/200 胜，最坏用时与 execution 表完全一致 |
| 截图 | `.../tmp/pause-stagger-shots/` | ✅ 15 张齐全；抽查 `hud-swordplay-320.png`、`overlay-classic-320.png`、`zh-overlay-swordplay-390.png` 内容正确 |
| 边界脚本 | `/tmp/review-edge.mjs` + `/tmp/review-edge2.mjs`（Playwright，未改仓库） | ✅ A 的 `resumeCd===0` 后样本 `shown='2'` 与 expected 2 一致；B1/B2 预输入无效；C/D/E/F/G/H/I/J/K/L 全通过 |
| Review 门禁 | `node .agents/skills/an-review/scripts/review-task.mjs artifacts/20261220__pause-and-stagger-shorten` | ✅ **退出码 0，Archive gate: PASS，Blockers: None**；digest `26f5facaaec99af7c0d624bd7a1e89c68ae46606620bca7895083ae52ae19340` |

## 五、requirements 变更与覆盖说明

- `3e23b60` 更新了 `requirements/requirements.md` 的 AC-3（加入「期间引擎/计时/出招与输入全部冻结：滑窗拖动、按钮、键盘攻击/化解/格挡按键都不入队，不会预输入免费架招/格挡」「开局 countdown 中暂停→继续后，准备倒计时结束的倒计时数字与引擎倒计时逐帧一致」）与 AC-4（e2e 153→156、新增 27 项、build `index-DQ0Ys0uA.js` 727.13 kB）。AC-1/2/5/6 原文未变。
- 本次 `review/review.json` 的 criteria description 由脚本按 `review-task.mjs` 同一解析规则从当前 `requirements/requirements.md` 重新解析生成，门禁 `validateCriteriaCoverage` 校验 6 项逐字符一致并通过。

## 六、保留意见

- 无阻塞性保留意见。两点非阻塞备注（不影响验收）：
  1. 点 `RESUME` 后焦点停留在已隐藏的 `btn-resume` 上；3-2-1 期间 Enter/Space 只会触发 `resumeGame()` 的 `!paused` 早退（无引擎输入），恢复后若再次 Enter 亦为无害 no-op；如后续想更干净可在 `resumeGame()` 里 `blur()` 当前焦点元素。
  2. 地狱 225ms 硬直对真人实操极难，已按要求如实实现并在 README/execution 记录。

## 七、后续（由主流程执行）

1. 门禁已 PASS（退出码 0）：将 `artifact.json` 与 `artifacts/index.json` 状态更新为 `completed`（`review/` 之外本次 review 未改任何文件）；
2. 提交最终 commit（含 review 更新与 completed 状态），把最终 commit 与结论发 `#bladebark:#21` 和 @BB负责人；不合并 main、不动平台包。
