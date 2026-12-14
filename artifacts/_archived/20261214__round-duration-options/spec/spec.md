# 执行规范

1. 在 `/tmp/daodun-duration`（detached worktree，基于当前 HEAD，挂载主工作区 node_modules）中开发，避免污染并发任务的未提交改动。
2. `difficulty.ts`：新增 `DURATION_OPTIONS = [30, 60, 120, 300]`、`DurationSec`、`DEFAULT_DURATION_SEC = 30`、`isDurationOption`、`applyRoundOptions`（先 applyDifficulty 再设置 roundDurationMs）。
3. `index.html`：在难度组后新增 `.difficulty.difficulty--time` 分段单选（`data-duration` = 30/60/120/300；主文案 30s/60s/120s/300s，副文案 0:30/1:00/2:00/5:00）。
4. `i18n.ts`：新增 `durationLabel` 与 8 个时间主/副文案键。
5. `style.css`：`.diff.time-opt` 冷色（cyan）强调变量；复用 `.difficulty` 布局/紧凑媒体查询；必要时微调垂直间距与窄屏布局。
6. `main.ts`：`currentDurationSec` 状态、`loadDurationPref/saveDurationPref`、`applyRuntimeConfig()`（applyRoundOptions）、`syncDurationUi()`、`selectDuration()`、按钮 click/方向键处理、boot 读取偏好；最佳记录改用 `${difficulty}-${durationSec}s` 作为分桶键并存 `daodun-dog.best.v3`；结算最佳行加时长。
7. 测试：`difficulty.test.ts` 增补时长选项与组合测试；`scripts/e2e.mjs` 增补默认 30s、四档时长点击与配置、难度+时长组合、实际对局时长、刷新保留、最佳键 `normal-30s`、结算显示时长、布局回归。更新相关既有断言（best.v2 → best.v3）。
8. 验证：在干净 worktree 运行 `npm run check`、独立端口 preview + `node scripts/e2e.mjs`、多视口截图测量、`npm run package`；提交 feature commit；用 `git format-patch`/diff 以补丁应用到主工作区（仅本任务 hunk），`git reset --mixed <commit>` 将 main 前进到新提交（不触碰工作区），推送 `origin main`。
9. 更新 README / AGENTS / background/overview / background/workspaces，完成任务 Artifact Review 与归档。

## Review 计划

- AC-1/AC-2：e2e 点击时长按钮断言 `config.roundDurationMs`、`snapshot.duration`、偏好 localStorage；方向键切换；难度+时长组合。
- AC-3：e2e 检查 `daodun-dog.best.v3.normal-30s.score` 与结算最佳行包含 `NORMAL · 30s`。
- AC-4：`npm run check`（测试条数）、e2e 全部通过、`npm run package`、视口测量、`checkNoCjk`。
- AC-5：干净 worktree 提交 hash、主工作区合入与推送结果、并发改动 `git status` 保留、Artifact Review 门禁与归档。
