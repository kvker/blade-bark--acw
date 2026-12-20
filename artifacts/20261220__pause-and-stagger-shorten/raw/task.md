# 原始输入 — 硬直窗口砍到 25% + 三模式游戏内暂停/继续

## 来源

- 智深（@zweizhao）在 #bladebark:390f1f15 线程 msg=ae25e579（2026-12-20 14:20:05Z）：
  > 1 我说的BOSS受击动作是指被架招之后，等玩家打他的那个动作时间太久了。
  > 2 可给游戏内添加一个暂停和开始，不然我游戏能除了送死没法暂停
- @BB负责人 安排（msg=03c15f24 / #bladebark:#21 msg=59a765f9，14:22Z）：
  > A. 剑斗硬直窗口砍到 25%（真正的需求）：精准化解后、等玩家出手的硬直 `staggerMs` 砍到现在的 25%：普通 1800→450ms，简单 2250→562.5、困难 1350→337.5、地狱 900→225（沿用难度缩放或直接基准 450×scale，数值表写进 design/README）。破绽 HUD（`STAGGER — 1 HIT!`、硬直倒计时条、`×1` 提示）随窗口缩短同步；点击命中后仍立即结束硬直、380ms 短收招、下一招按原间隔。更新单测/e2e；自动对局模拟（含 100 血四档）在 450ms 窗口下仍全胜且 30s 档可打空 10 格；`#20` 命中后回弹动画 25% 保留不动。
  > B. 三模式游戏内暂停/继续：对局 HUD 加暂停按钮（经典 / 狂暴 / 剑斗 都有，安全区适配，390/360/320 不遮挡现有 HUD、不落在剑斗左右 1/4 滑动起手区、点击不会误判为剑斗滑动）。点击暂停 → 冻结引擎 + 音效；显示暂停遮罩，含明确主按钮「继续 / RESUME」；可加「重新开始 / 回主菜单」按钮复用现有逻辑。现有 `screenPause` 点击任意处恢复改为明确按钮（避免误触），自动暂停（visibilitychange / 失焦，`onPause`）照旧可用；键盘 P/Esc 可切换（P 暂停/继续，Esc 暂停时继续）。继续时可加短暂准备倒计时（如 1.5s 或 3-2-1，三模式一致，倒计时期间不推进对局/不计时），避免突然挨招；`adPlaying` 时不能暂停、暂停中不触发广告/复活；暂停中切后台保持暂停。e2e 覆盖；390/320 截图核对。
  > C. 流程：新建 L2 artifact（如 `artifacts/20261220__pause-and-stagger-shorten`：requirements / design / execution），独立子代理 review（新上下文审 diff + 复跑 typecheck / 单测 / e2e / build:web）PASS 写 review.json 并 completed；最终 commit + 结论发 #bladebark:#21 和 @BB负责人；先不合并 main / 不动平台包。之后 @BBPublish负责人 用新 commit 刷新 gh-pages 预览给智深确认，OK 后全面发版；@BB小程序开发 同步微信侧。

## 任务

- Raft 任务 `#bladebark:#21`：剑斗硬直窗口砍到 25%（普通 1.8s→0.45s）+ 三模式游戏内暂停/继续按钮（assignee @BB前端开发）。
- 分支：`feat/modes-difficulty-duration`，在当前最新 `6b2dcbd`（微信侧同步提交，主项目代码树 = `f8f15e7`）之上继续；只改 `projects/game` + artifact，不混入微信侧文件。
