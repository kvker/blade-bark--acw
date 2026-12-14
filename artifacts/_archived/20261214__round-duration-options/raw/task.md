# 原始任务

用户指令（2026-12-15）：

> OK，处理一个小细节，就是难度可选，时间也可选：30 60 120 300 s。

## 现状

- 首页已有难度单选：EASY / NORMAL / HARD / HELL（默认 NORMAL，倍率 2 / 1 / 0.75 / 0.5）。
- 对局时长目前固定为 `config.roundDurationMs = 30000`。
- 仓库已有公开远端 `origin`（https://github.com/kvker/main-daodun--acw），本地另有并发任务 `publish-prep` 的未提交改动，实施时不得混入或覆盖。
