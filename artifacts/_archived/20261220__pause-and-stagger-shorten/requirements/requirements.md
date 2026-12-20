# 需求与完成标准 — 硬直窗口砍到 25% + 三模式游戏内暂停/继续

## 来源与目标

- Raft 任务 `#bladebark:#21`（智深 msg=ae25e579 → @BB负责人 msg=03c15f24 / msg=59a765f9），承接 `#19`（`20261220__swordplay-hp-duration-no-timer`）与 `#20`（受击回弹动画 25%）。
- 目标 A：智深澄清「BOSS 受击动作」指的是**精准化解（架招）之后、等玩家出手的硬直窗口**太久——把 `swordplay.staggerMs` 砍到现在的 25%（普通 1800→**450ms**，难度缩放 562.5/337.5/225 → 取整 563/450/338/225ms），破绽 HUD 同步缩短；玩法其余数值不变，`#20` 的回弹动画 25% 保留。
- 目标 B：三种模式（经典 / 狂暴 / 剑斗）对局内加可见**暂停按钮**与明确「继续 / 重新开始 / 回主菜单」按钮；暂停冻结引擎与音效，继续先播 3-2-1 准备倒计时（三模式一致，期间冻结）避免突然挨招；键盘 P / Esc 可切换；自动暂停照旧且手动暂停切后台保持；广告播放中不能暂停、暂停中不触发广告/复活。
- 完成并经独立子代理 review PASS 后把最终 commit 与结论发 #bladebark:#21 和 @BB负责人；不合并 main、不动平台包（@BBPublish负责人 用新 commit 刷新 gh-pages 预览给智深确认；@BB小程序开发 同步微信侧）。

## 范围

- 主项目 `projects/game`：`src/config.ts`（`staggerMs` 1800→450）、`src/game/difficulty.ts`（注释）、`index.html`（`#btn-pause` + `ico-pause`；暂停遮罩改为 `#btn-resume` / `#btn-pause-restart` / `#btn-pause-home` 明确按钮）、`src/style.css`（`.pause-btn`、暂停卡片按钮、`#app overflow: clip` 防程序化滚动偏移）、`src/main.ts`（暂停按钮显示/隐藏、暂停/继续/重开/回菜单逻辑、`pauseByUser`、继续 3-2-1 准备倒计时、键盘 P/Esc、滑动输入忽略 `.pause-btn`、平台 `onResume` 仅自动暂停自动恢复、调试 `getPauseState`）、`src/vite-env.d.ts`、`locales/{en,zh}.json`（112 键：新增 `pauseResume` / `pauseRestart` / `pauseAria`，改 `pauseHint`）、`scripts/e2e.mjs`、`src/game/difficulty.test.ts`、`src/game/swordplay.test.ts`、`src/render/swordHitReact.test.ts`、`README.md`。
- 分支 `feat/modes-difficulty-duration`，在 `6b2dcbd`（分支顶）之上；只改 `projects/game` + 本 artifact，不混入 `projects/wechat-minigame`。

## 设计要点（详见 design/design.md）

- **硬直**：`DEFAULT_CONFIG.swordplay.staggerMs = 450`；`applyDifficulty` 继续用 `Math.round(sp.staggerMs × SWORDPLAY_TIMING_SCALE)` → 563/450/338/225ms。「破绽——攻击一次 / `STAGGER — 1 HIT!`」+ 剩余条读 `snapshot.swordplay.staggerTotal / staggerRemaining`，自动随 450ms 窗口收缩；命中后仍立即结束硬直 → 380ms `postBlockRecoveryMs` 短收招 → 下一招原间隔；硬直过期后 `state != staggered`，点击无效。
- **暂停按钮**：`#btn-pause` 位于 `#app` 内绝对定位**左上角**（`top: max(10px, safe-top)` / `left: max(8px, safe-left)`，44×44 圆角玻璃按钮，z-index 17）；仅 `updateUi` 阶段为 `countdown` / `playing` 时显示，菜单/结算/暂停/继续倒计时期间隐藏。几何：390/360/320 均不压经典 `hud__timer`（320: 67–253）与 `hud__score`（y≥74）、剑斗 `.sword-hud__enemy`（320: 70–250, y14–47）与 `#sword-hearts`（y62–88），远离底部左右 1/4 键位（`#btn-strike` / `#btn-block`）。剑斗 pointerdown 的 `target.closest('.screen, .music-btn, .pause-btn')` 忽略按钮 → 点暂停不触发滑窗。
- **暂停/继续状态机**：`paused`（冻结引擎/音效，遮罩 `#screen-pause`）、`pauseByUser`（玩家主动暂停：平台 `onResume` 不自动恢复）、`resumeCountdown`（继续前 3-2-1 准备倒计时，复用 `config.countdownMs = 1500ms` 与 `#countdown` 遮罩；期间只 `renderer.renderOnly()`，不推进引擎/计时）。`dismissPause()` 统一解除冻结，被 `resumeGame` / `restartFromPause`（`startRoundNow`，不走广告）/ `backToMenuFromPause`（`goHome`）共用。`pauseGame` 在 `paused || adPlaying` 时直接返回；`pauseOnLeave` 只在未暂停且 `playing/countdown` 时自动暂停。键盘：`P` 暂停/继续、`Esc` 暂停与暂停时继续、`Enter/Space` 暂停时继续；遮罩背景不再响应点击。
- **防偏移**：新增 `#app { overflow: clip }`（回退 `hidden`）阻止焦点/scrollIntoView 让 `#app` 滚动（新增暂停卡片按钮后 320 宽出现 `#app.scrollLeft/Top = 8/36` 导致整屏偏移，已修）。
- **相关历史**：`parentArtifactId = 20261220__swordplay-hp-duration-no-timer`。

## 开放问题

- 无。

## 完成标准

- [x] AC-1: 剑斗硬直窗口 `staggerMs` 砍到原来的 25%：普通 1800→450ms，难度缩放 563 / 450 / 338 / 225ms；破绽 HUD（`STAGGER — 1 HIT!`、`×1`、剩余时间条）随 450ms 窗口同步（`staggerTotal=0.45`、比例正确）；命中后仍立即结束硬直 → 380ms 短收招 → 下一招按原间隔；硬直过期后点击无效（不掉血/不计连斩）；`#20` 命中回弹动画 25% 保留不动；stagger 以外玩法数值不变
- [x] AC-2: 三模式对局内暂停按钮（`#btn-pause`，44px 圆角玻璃按钮，aria-label `Pause` / 暂停，locales 新增 `pauseAria`/`pauseResume`/`pauseRestart` 并改 `pauseHint`，en/zh 112 键一致）：仅 `countdown`/`playing` 显示；390 / 360 / 320 三模式下在屏内、不遮挡经典计时/分数 chip 与剑斗 BOSS 血条/心形、不与底部左右 1/4 剑斗滑动起手键位（`#btn-strike`/`#btn-block`）重叠；点击暂停按钮不触发剑斗滑窗（`defense=null`、无 parry/whiff），暂停中拖动无效
- [x] AC-3: 暂停冻结与继续：点暂停按钮（或 P / Esc）→ 引擎完全冻结（经典/狂暴倒计时与出招、剑斗出招时间线/滑窗/硬直计时、elapsed 均不变）+ 音效暂停；暂停遮罩显示 `PAUSED` + 明确按钮 `RESUME`（主）/ `RESTART` / `MAIN MENU`，点背景不再恢复；继续先播 1.5s 3-2-1 准备倒计时（三模式一致、期间引擎/计时/出招与输入全部冻结：滑窗拖动、按钮、键盘攻击/化解/格挡按键都不入队，不会预输入免费架招/格挡）再恢复且对局状态完整保留；开局 countdown 中暂停→继续后，准备倒计时结束的倒计时数字与引擎倒计时逐帧一致（不再错位一格）；键盘 P 暂停/继续、Esc 暂停与暂停时继续；自动暂停（visibilitychange/失焦/`onPause`）照旧，玩家主动暂停切后台/平台 onResume 保持暂停；`adPlaying` 或暂停中不触发广告/复活；暂停中「重新开始」重开本局（不走插屏广告、HUD 清零），「回主菜单」解除冻结回菜单且暂停按钮隐藏
- [x] AC-4: 验证：typecheck ✅ 0 error；单测 11 文件 **141 项**（新增四难度硬直窗口 563/450/338/225 与过期点击无效、窗口内 0.4s 仍可命中、`swordHitReact` 同步 stagger 450、既有四档 10 血 30s 档 20 种子全胜且 `<30s`、四档 100 血 20 种子全胜）；e2e **156 项 ✓ / 0 失败**（新增 27 项：9 组 390/360/320×三模式暂停按钮布局、经典暂停冻结/背景不恢复/继续 3-2-1/状态保留/键盘 P·Esc/重开/回菜单、经典与剑斗 3-2-1 期间预输入无效（Space/BLOCK、拖动/q·空格·j/STRIKE·BLOCK）、开局 countdown 中暂停→继续数字逐帧一致、剑斗暂停冻结出招与不误滑窗/继续后正常命中、四难度硬直值、硬直 450ms 破绽 HUD 与过期点击无效）；`build:web` ✅（`index-DQ0Ys0uA.js` 727.13 kB / `style-BMAi4h52.css` 37.44 kB / `i18n.json` 4.63 kB / `index.html` 21.27 kB）；390 / 320 三模式 HUD 暂停按钮 + 暂停遮罩 + 剑斗 100 血 HUD + 硬直破绽 + zh 截图核对；README 同步（硬直数值表、暂停与继续章节、操作/键盘回退、单测数）
- [x] AC-5: 数值与自动对局记录：硬直 450ms（难度 563/450/338/225ms）下 50 种子 × 4 难度 × 4 血量档自动对局全部获胜 0 失败（10 血最坏 21.52/19.26/14.68/10.13s；20 血 42.63/38.03/28.60/19.25s；40 血 85.10/75.80/56.68/37.80s；100 血 212.75/189.36/141.21/93.49s，与改前一致——自动玩家在窗口内立即攻击），30s 档 10 血仍可在 30s 内打空；实话记录：地狱 225ms 对真人实操极难（延迟余量不足），按智深要求执行
- [x] AC-6: 新建 L2 artifact `artifacts/20261220__pause-and-stagger-shorten`（raw / requirements / design / execution），独立子代理 review（新上下文审 diff + 亲自复跑）PASS 写入 `review/review.json` 并 completed；最终 commit 与结论发 #bladebark:#21 和 @BB负责人；不合并 main、不动平台包、不改已归档 artifact、不混入微信侧文件
