# 需求与完成标准

## 目标

在首页增加对局时长单选：**30s / 60s / 120s / 300s**（默认 30s），与现有难度选择并列；对局时长与难度可自由组合，并记住用户选择。

## 范围

- 纯逻辑：`src/game/difficulty.ts` 增加时长选项常量、类型、校验与 `applyRoundOptions(base, difficulty, durationSec)`；同步 `difficulty.test.ts`。
- 界面：`index.html` 首页难度下方新增 ROUND TIME 单选组；`i18n.ts` 英文文案；`style.css` 复用难度分段样式并加时长冷色强调。
- 交互与状态：`main.ts` 管理 `currentDurationSec`、运行时配置组合应用、偏好持久化（`daodun-dog.duration`）、按钮点按与方向键切换、最佳记录按「难度 + 时长」分别记录（`daodun-dog.best.v3`，键如 `normal-30s`），结算最佳行标注难度与时长。
- 文档与测试：README / AGENTS / background 同步；e2e 增加时长选择、组合、持久化、实际对局时长与布局断言。

## 约束

- 不改变现有难度倍率（仅缩放敌人前摇+收招）、判定手感、音效与 Playables 合规。
- 超时（300s）不应使 30s 的最佳记录无法超越：最佳记录按难度+时长分桶。
- 并发任务 `publish-prep` 的未提交改动（含 index.html / main.ts 等）保持原状，本任务改动在临时干净 worktree 中开发并提交，再以补丁方式合入主工作区，仅本任务改动进入提交与推送。

## 完成标准

- [x] AC-1: 首页显示 30s / 60s / 120s / 300s 四个时长选项（默认 30s），与四档难度一样支持点按、触控与方向键切换；选中数量唯一且默认值正确。
- [x] AC-2: 选择时长后对局实际时长变为 30/60/120/300 秒（`config.roundDurationMs` 与引擎快照一致），与难度自由组合互不重置；刷新后难度与时长偏好都保留。
- [x] AC-3: 最佳记录按难度+时长分桶（`daodun-dog.best.v3`，如 `normal-30s`），结算最佳行标注难度和时长；Playables 环境内仍为会话级。
- [x] AC-4: 单测（原 31 条 + 新增时长测试）、类型检查、构建、英文端到端（含时长流程与既有全流程）与 `npm run package` 通过；320×568、390×844、844×390 等视口下首页与对局界面无溢出、无裁切，全界面仍无中文字符。
- [x] AC-5: 文档（README、AGENTS、background）同步；本任务改动在干净 worktree 中验证并提交，随后合入主工作区并推送到 `origin/main`；并发任务的未提交改动保持原状、未被混入；Artifact 完成 Review 并归档。
