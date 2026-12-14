# 完结摘要

## 最终产出

- 首页新增 **ROUND TIME** 单选：**30s / 60s / 120s / 300s**（默认 30s），与四档难度并列；青蓝冷色选中态与难度的暖色区分，支持点按、触控与方向键切换。
- 对局时长与难度自由组合、互不重置：`applyRoundOptions(base, difficulty, durationSec)` 同时设置难度倍率与 `roundDurationMs`；偏好分别保存在 `daodun-dog.difficulty` 与 `daodun-dog.duration`，刷新后保留。
- 最佳记录升级为 `daodun-dog.best.v3`，按「难度 + 时长」分桶（如 `normal-30s`）；结算最佳行显示 `NORMAL · 30s · PERSONAL BEST · …`，避免 300 秒长局压过 30 秒记录。
- 菜单底部与 meta 文案从 “survive 30 seconds” 改为 “survive the round”，避免与可选时长冲突。
- 单测新增 3 条（共 34 条，合并并发广告测试后 37 条）；e2e 新增时长选择、组合、实际 60 秒对局、偏好持久化、方向键、最佳 v3 键与 320×568 / 360×640 / 844×390 布局断言，全部通过。
- 功能提交：`24663c40368c3cee6864408012f7904787ab18a4`（`feat: 增加 30/60/120/300 秒对局时长选择`，12 个文件），已推送至公开仓库 `https://github.com/kvker/main-daodun--acw`，`origin/main` 与本地 HEAD 一致。
- 文档同步：`projects/game/README.md`（新增「对局时长」表与最佳 v3 口径）、`projects/game/AGENTS.md`、`README.md`、`background/overview.md`、`background/workspaces.md`。

## 目标与结论

- 目标：在不影响现有难度/判定/音效/Playables 合规的前提下，增加 30 / 60 / 120 / 300 秒对局时长可选。
- Review 结论：**PASS**（AC-1 ~ AC-5 全部通过，见 `review/review.json`）。

## 剩余限制

- 并发任务 `publish-prep` 的未提交改动（平台适配、广告、Facebook、美术、heartvalley 等）保持原状、未被提交或推送；当前远端只包含本任务与历史提交。
- 新时长选择尚未同步到 `store/` 封面图（并发任务正在改门户素材）；正式发布前由发布准备流程统一重生成素材。
- 300 秒长局只做了逻辑/时间线单测与 60 秒实测，未在真机跑满 5 分钟；多局插屏广告节奏在原位置逻辑未改动。

## 完结时间

- 2026-12-14T16:15:18Z
