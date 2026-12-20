# 独立 Review 报告 — 三模式统一难度 + 时长

- 审阅对象：分支 `feat/modes-difficulty-duration`（基于 main `606b5cc`），提交 `ef652a0`（代码 + artifact）、`d2bf6be`（execution 记录）
- 审阅方式：新上下文独立子代理，重读 `606b5cc..ef652a0` 逐文件 diff、重跑全部验证命令、独立脚本复算数值
- 结论：**PASS**（AC-1..AC-9 全部 PASS，门禁 `review-task.mjs` 退出码 0）
- Review digest：`9b8231269c42a58795a28ecec6cb67498f2e3944464fe606297e68dff08c92ab`
- 机器记录：`review/review.json`（以此为准）

## 实跑命令与结果

| 命令（在 `projects/game`） | 结果 |
| --- | --- |
| `npm run typecheck` | 通过（`tsc --noEmit` 0 error） |
| `npm test` | 10 文件 / **117 项**全部通过 |
| `npm run build:web` | 通过：`dist-web/index.html` 20.78 kB、`assets/index-Bhdg_qQU.js` 725.09 kB（gzip 189.34 kB）、`assets/style-DFvDWKkT.css` 37.47 kB |
| `node scripts/e2e.mjs http://127.0.0.1:5174/` | 退出码 0，**119 项 ✓**、0 失败（dev server 5174 在线，无需另起临时服务） |

## 独立复算（不依赖实现者测试）

用项目 rolldown 打包临时脚本（置于系统临时目录，未改动仓库）重跑自动对局与时间线统计：

- 剑斗 30s 自动对局（200 种子/难度，四档全部 200/200 获胜）：
  - 简单：最快 18.82s / 中位 20.48s / 最慢 21.85s
  - 普通：16.57 / 18.22 / 19.60s
  - 困难：12.55 / 13.86 / 14.94s
  - 地狱：8.58 / 9.52 / 10.32s
  - 与 `execution.md` 数值表逐项完全一致。
- 狂暴时间线均值（50 种子/普通）：30s = 26.5 刀、60s = 54.8、120s = 110.3、300s = 277.2，全部命中 ≤ 时长 − `endMarginMs`（与 execution 一致）。
- 经典对照：30s = 15.2 招、300s = 157.0 招（与 execution 一致）。
- 剑斗普通 30s 时间线（20 种子）：14–15 招，最大 `hitAt` 29.516s，无越界（≤ 29.8s）。

## 关键核对点

- 数值表：`SWORDPLAY_TIMING_SCALE` / `SWORDPLAY_WINDOW_SCALE` 产出的四档数值与 `design.md §2` 表格逐项一致；核心规则（10 血 / 3 心 / 每硬直 1 击掉 1 格 / 6 招 3 剑 3 盾 / 剑盾五五开）不随难度变化。
- 超时判负：`finishTimeout → finishRound('defeat','timeout')` 只发 `defeat` 事件不发 `player_hit`；`main.ts` 只有 `player_hit`/`sword_damage` 触发红屏与受击飘字，`GameRenderer`/`player.ts` 的受击姿态仅由 `player_hit`/`sword_damage` 触发；超时结算 `TIME'S UP / DEFEATED` + 打掉/剩余血量、无复活按钮、入对应时长桶。
- 剑斗 HUD 倒计时：`#sword-timer` 秒数 + 进度条 + 最后 5 秒 `is-urgent` + 急促提示音，与经典共用 `renderTimerInto`；心形下移不重叠（e2e 断言 `heartsTop >= timerBottom - 0.5`）。
- 旧存档兼容：`best.ts` 纯函数分桶；狂暴旧键 `frenzy-难度-120s` 与新 120s 桶重合；剑斗旧键 `swordplay-难度` 精确桶缺失时只读回退，不迁移/不改写旧数据。
- 文案：`locales/en.json` 与 `zh.json` 各 108 个 key（`text` 对象），键集一致、无空值、`{dealt}/{max}/{left}` 占位符一致；无 `FRENZY_DURATION_SEC` 残留、菜单无 2:00。
- 范围与发布纪律：main 仍为 `606b5cc`；本分支未合并 main、无 upstream；`origin/gh-pages` 仍为 `f6862f6`；diff 不含 dist/平台包；`execution.md` 已写明先 gh-pages 预览、智深确认后再全面发版。
- 截图：`/Users/zweizhao/.raft/agents/5d542650-7996-4f80-a393-8cac4e69f4cb/tmp/mode-shots/` 共 13 张（9 张三档视口 × 三模式菜单、2 张横屏、2 张剑斗 HUD）；目视抽查 `320x568-swordplay-menu.png`、`sword-hud-390.png` 正常。

## 非阻塞观察（不构成 BLOCKED）

1. 审阅期间工作区出现 `projects/wechat-minigame/src/{main.ts,platform/storage.ts,ui/draw.ts}` 的未提交改动（mtime 20:51–20:52），不属于 `ef652a0`/`d2bf6be`，应为并行的 @BB小程序开发 微信侧同步工作；本 review 未触碰。
2. `main.ts showResult()` 用 `currentMode/currentDifficulty/currentDurationSec` 作为结算分桶键（而非开局快照）；正常 UI 流程下对局中菜单隐藏不可切换，仅调试接口可绕过，属低风险实现细节。
3. `timeline.ts generateFrenzyTimeline` 第 150–154 行波内 `cursor + minWindup > endLimit` 未立即 return（靠下一轮 `hitAt` 检查返回），为既有代码，行为正确。
4. AC-8 的「PASS 后把 commit 与 review 结论发 @BB负责人/本任务」与 AC-9 的 gh-pages 预览→确认→全面发版为 review PASS 之后的后续动作，已记录在 `execution.md:72-77`，需实现者继续执行。
