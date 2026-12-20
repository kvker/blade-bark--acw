# 设计 — 硬直窗口 25% + 三模式游戏内暂停/继续

## 1. 硬直窗口（`swordplay.staggerMs` 1800 → 450）

| 难度 | 节奏倍率 | 原硬直 | 新硬直（`Math.round(450 × scale)`） |
| --- | --- | --- | --- |
| 简单 | ×1.25 | 2250ms | **563ms**（450 × 1.25 = 562.5 → 563） |
| 普通（默认） | ×1 | 1800ms | **450ms** |
| 困难 | ×0.75 | 1350ms | **338ms**（450 × 0.75 = 337.5 → 338） |
| 地狱 | ×0.5 | 900ms | **225ms** |

- `src/config.ts`：`swordplay.staggerMs: 450`（基准 = 原 1800 的 25%）。`src/game/difficulty.ts` 的 `staggerMs: Math.round(sp.staggerMs * spTiming)` 原样生效。
- 引擎（`src/game/swordplay.ts`）零改动：`resolvePerfect` 置 `enemyUntil = elapsed + staggerMs/1000` 并发出 `{type:'enemy_staggered', durationMs: staggerMs}`；`applyAttack` 只在 `enemyState === 'staggered'` 时生效，命中后仍立即结束硬直 → `enemyUntil = elapsed + postBlockRecoveryMs`（380ms，难度 475/380/285/190）→ `scheduleNextAfter(enemyUntil, staggerGapSec)`（原间隔 gap 650–1250 不变）。硬直过期后 `tick` 第 2 步把状态切回 `idle`，再点击无效。
- HUD（`src/main.ts` 已有逻辑）：`swordCombo` 显示条件 `playing && enemy.state === 'staggered'`；`swordComboFill.style.width = staggerRemaining / staggerTotal`；`staggerTotal = sp.staggerMs/1000`。`staggerMs=450` 后破绽提示与倒计时条随 450ms 窗口同步收缩；`×1` 提示不变。
- `#20` 的受击回弹动画 25%（`src/render/swordHitReact.ts`，时间轴为 `recover` 前 25%，recover 仍 `postBlockRecoveryMs` 380ms）不动；`swordHitReact.test.ts` 中旧断言 `staggerMs=1800` 更新为 450，四难度硬直断言同步。
- 风险记录：地狱 225ms 对真人约等于一帧 60fps 的 13.5 帧内完成「识别硬直 → 点击」，加上触屏延迟实操极难——按智深要求如实执行并在 README / execution 记录。

## 2. 暂停按钮（`#btn-pause`）

- DOM：`<main id="app">` 内 canvas 之后插入 `<button id="btn-pause" class="pause-btn is-hidden" type="button" aria-label="Pause">`（图标 `#ico-pause` 两条圆角柱）。
- 位置与安全区：`position:absolute; top:max(10px, env(safe-area-inset-top)); left:max(8px, env(safe-area-inset-left)); width/height:44px; border-radius:50%; z-index:17`（高于 HUD 12 / controls 15 / sword-hud 16，低于暂停遮罩 28）。
- 几何（实跑测量，单位 px，`[left, top, right, bottom]`）：

| 视口 | 模式 | 暂停按钮 | 邻近 HUD | 左右滑窗键位 |
| --- | --- | --- | --- | --- |
| 390×844 | classic | [8,10,52,54] | timer [82,10,308,70]；score [18,77,372,108] | strike [18,735,112,828]；block [278,735,372,828] |
| 390×844 | swordplay | [8,10,52,54] | enemy [86,14,304,47]；hearts [14,62,104,88] | strike [49,725,146,822]；block [244,725,341,822] |
| 360×640 | classic | [8,10,52,54] | timer [76,10,284,70]；score [35,77,325,108] | strike [18,531,104,626]；block [256,531,342,626] |
| 320×568 | classic | [8,10,52,54] | timer [67,11,253,71]；score [31,76,289,104] | strike [18,464,104,550]；block [216,464,302,550] |
| 320×568 | swordplay | [8,10,52,54] | enemy [70,14,250,47]；hearts [14,62,104,88] | strike [34,454,126,546]；block [194,454,286,546] |

  顶部左上角方案：不压经典计时条/分数 chip、不压剑斗 BOSS 血条/心形，且完全远离底部左右 1/4 剑斗滑动起手键位（`#btn-strike` 中心 25% / `#btn-block` 中心 75%，y 在屏幕底部）。e2e 断言 9 组（390/360/320 × 三模式）无重叠。
- 剑斗滑动互斥：`window pointerdown` 的 `target.closest('.screen, .music-btn, .pause-btn')` 忽略暂停按钮；`swordInputActive()` 在 `paused` 时返回 false，继续倒计时期间 `engine.step` 不被调用，故暂停中拖动/点击都不会入队 swipe。
- 显示时机：`updateUi` 开头 `setHidden(pauseBtn, !(phase === 'playing' || phase === 'countdown'))`；`pauseGame` / `goHomeNow` / `startRoundNow` 显式隐藏；继续倒计时期间不调用 `updateUi` 保持隐藏，结束后恢复。

## 3. 暂停 / 继续状态机（`src/main.ts`）

- 新增状态：`pauseByUser`（玩家主动暂停）、`resumeCountdown` / `resumeCountdownShown`（继续前 3-2-1 准备倒计时，秒）。
- `pauseGame(needsGesture, byUser = false)`：`paused || adPlaying` 直接返回；置 `paused=true`、`pauseByUser`、清 `resumeCountdown`、`releaseInputs()`、`notifyGameplayStop()`、`sfx.setPaused(true)`、隐藏暂停按钮与 `#countdown`、显示 `#screen-pause`。
- `dismissPause()`：`paused=false`、清 `pauseByUser/resumeCountdown`、隐藏遮罩、`sfx.setPaused(false)`、`sfx.unlock()`、重置 `lastFrame`。
- `resumeGame()`：`dismissPause()` 后若引擎阶段为 `playing`/`countdown` → `resumeCountdown = config.countdownMs / 1000`（1.5s，三模式一致）并显示 `#countdown`；`notifyGameplayStart()`。帧循环在 `engine.step` 之前处理 `resumeCountdown`：递减、按 3-2-1 显示数字并 `sfx.countdownTick(false)`，期间只 `renderer.renderOnly()` 并 `return`（引擎、计时、顿帧、事件全部冻结）；归零后若阶段为 `playing` 显示 `GO`（`countdownGoTimer = 0.72`），随后正常推进。若暂停发生在开局 countdown 阶段，恢复时先跑完 1.5s 准备倒计时再继续原开局倒计时。
- `restartFromPause()`：`dismissPause()` → `startRoundNow()`（不经 `startRound` 的平台广告 hooks，保证「暂停中不触发广告」；重置全部状态并新建时间线）。
- `backToMenuFromPause()`：`dismissPause()` → `goHome()`（解除音效暂停；`goHome` 在 `phase==='result'` 才可能触发 GD mid-roll，暂停阶段为 `playing`/`countdown` 不触发广告）。
- 遮罩 DOM：`#screen-pause`（`.screen--pause` 背景不再响应点击；`.pause-card` 恢复 `pointer-events: auto; cursor: default`）内含 `#btn-resume`（`RESUME` / 继续守夜，`.btn--primary`）、`#btn-pause-restart`（`RESTART` / 重新开始，`.btn--ghost`）、`#btn-pause-home`（`MAIN MENU` / 返回主菜单，`.btn--ghost`）。卡片 `width: min(86vw, 340px)`；320 宽卡片 `[22,107,298,461]` 在视口内。
- 键盘（`window keydown`）：`paused` 分支 `Enter`/`Space`/`Escape`/`p`/`P` → `resumeGame()`；`playing`/`countdown` 阶段 `p`/`P`/`Escape` → `pauseGame(true, true)`（`e.repeat` 忽略）。
- 自动暂停：`visibilitychange`/`blur` → `pauseGame(true)`（`pauseByUser=false`）；平台 `onPause` → `pauseGame(false)`；平台 `onResume` → `if (paused && !pauseByUser) resumeGame()`（玩家主动暂停切后台/平台恢复时保持暂停；自动暂停回来自动恢复，经 1.5s 准备倒计时）。`pauseOnLeave` 已有 `!paused` 判断，暂停中切后台不改状态。
- 广告/复活：`pauseBtn` 点击与 `pauseGame` 均判 `adPlaying`；遮罩内无广告/复活入口；`restartFromPause` 直走 `startRoundNow`。
- 调试：`__daodun.getPauseState()` 返回 `{ paused, pauseByUser, resumeCountdown, overlayVisible }`（`vite-env.d.ts` 同步）。

## 4. 样式与 CSS 修复

- `.pause-btn`（44px 圆角玻璃、hover 金边、active 缩放、focus-visible 描边）、`.pause-card` 宽度/内边距调整、`.pause-card__actions`（纵向 3 按钮等宽）、`.screen--pause { cursor: default }`。
- `#app`：`overflow: hidden; overflow: clip;` —— 新增暂停卡片按钮后，`.btn__sheen` 等溢出内容让 `#app` 在 320 宽可被焦点/`scrollIntoView` 滚动（实测 `#app.scrollLeft/scrollTop = 8/36`，导致整屏子元素偏移 -8/-36、剑斗键位偏心与暂停按钮跑到 -26px）；`overflow: clip` 禁止任何程序化滚动，修复后 `scrollLeft/Top = 0` 且所有基线几何恢复。
- 文案（`locales/en.json` / `zh.json`，各 112 键）：新增 `pauseResume`（`RESUME` / 继续守夜）、`pauseRestart`（`RESTART` / 重新开始）、`pauseAria`（`Pause` / 暂停）；`pauseHint` 改为 `Take a breath — the vampire waits.` / 歇口气，吸血鬼在等你。`pauseTitle` / `backToTitle` 沿用。

## 5. 测试与验证计划

- 单测：`difficulty.test.ts` 四难度新硬直（563/450/338/225ms）与基准 450；`swordplay.test.ts` 初始 staggerRemaining ≤0.45/Total 0.45、`it.each` 四难度硬直时长与过期后点击无效（hp 仍 10、strikes 0）、硬直窗口内 0.4s 仍可攻击命中、下一招提前量 = stagger−postBlockRecovery = 70ms；30s 档 10 血自动对局恢复 `worst < 30s` 断言、100 血四档 20 种子全胜；`swordHitReact.test.ts` stagger 450 同步。共 141 项。
- e2e（129 → 153 项）：新增 `testPauseAndStagger()`：9 组暂停按钮布局几何 + 经典暂停冻结 1.2s / 背景不恢复 / 继续 3-2-1 冻结与恢复保状态 / 键盘 P·Esc / RESTART / MAIN MENU + 剑斗暂停冻结出招 1.2s、暂停中拖动与暂停按钮不误滑窗、继续后正常掉心、四难度硬直配置、硬直 450ms 破绽 HUD 与过期点击无效；既有桌面暂停用例改为按钮 + 准备倒计时；剑斗既有硬直断言 1.0s→(0.2,0.45] 与 staggerTotal 0.45、combofill 比例；地狱硬直 900→225。
- 截图：`tmp/pause-stagger-shots.mjs` → `tmp/pause-stagger-shots/`（三模式 390/320 HUD 暂停按钮 + 暂停遮罩、zh 390、剑斗硬直破绽 450ms）。
