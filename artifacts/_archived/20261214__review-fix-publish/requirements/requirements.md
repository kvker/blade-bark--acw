# 需求与完成标准

## 目标

使用干净上下文子代理对最近一次英文单语 / 移动端改动做单轮只读独立审查；修复审查核实的问题；然后将本地 `main` 分支通过 git-flow 推送到新建的 GitHub 私有仓库 `main-daodun--acw`。

## 范围

- 审查：`projects/game/index.html`、`src/platform/i18n.ts`、`src/main.ts`、`src/style.css`、`src/platform/youtube.ts`、`scripts/e2e.mjs`、`scripts/shots.mjs`、`scripts/store-shots.mjs`、`README.md`、`AGENTS.md` 以及 `git diff a18d42d 118cb10`。
- 修复：只处理审查中核实且可安全修复的问题。
- 仓库：在 GitHub 用户 `kvker` 下创建**公开仓库** `main-daodun--acw`（用户补充：公开即可，不需要私有），配置 remote 并推送 `main`。
- 不改变：游戏玩法、难度倍率、音效与 Playables 合规契约。

## 约束

- 审查为单轮、只读、干净上下文；不向审查子代理泄露父会话历史或预设结论。
- 不把任何密钥 / Token 写入文件或日志；创建 GitHub 仓库需要 API 认证时不得伪造凭据或绕过权限。
- 推送前确认没有把 `node_modules`、`dist`、`release/*.zip`、`store/tmp` 等忽略物纳入仓库。

## 完成标准

- [x] AC-1: 独立只读子代理完成对 `118cb10` 的审查，给出按严重度排序、含路径/行号/证据的结论，或明确“未发现可执行问题”。
- [x] AC-2: 审查中核实成立的问题均已修复（或记录不成立的客观依据），修复后相关验证通过且未引入回归。
- [x] AC-3: 回归验证通过：`npm run check`（31 条单测 + 类型检查 + 构建）、英文端到端 `node scripts/e2e.mjs`、`npm run package`；界面仍为英文单语、无 Enter 说明、四档难度与音效正常。
- [x] AC-4: GitHub 公开仓库 `kvker/main-daodun--acw` 已创建，`main` 分支（含全部提交）已推送并验证远端可达、可见性为 public。
- [ ] AC-5: 若审查产生修复，修复已提交并推送；任务 Artifact 完成 Review 门禁并归档，本任务相关文档同步、相关文件无遗留未提交改动；并发任务（publish-prep）的未提交改动保持原状且未被混入本任务提交。
