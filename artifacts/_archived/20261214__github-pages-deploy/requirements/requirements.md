# 需求与完成标准

## 目标

基于已提交的 `main`（`b136728`）生成干净的 `dist/` 构建，并发布到 GitHub Pages 提供公开可玩链接。

## 完成标准

- [x] AC-1: 在基于 `main` 提交的干净 worktree 中执行检查与构建（`npm run check`：类型检查 + 34 条核心单测 + 构建），`dist/` 相对路径、YouTube SDK、英文单语无中文、含 30/60/120/300s 时长选择。
- [x] AC-2: 主工作区 `projects/game/dist/` 更新为该干净构建（`index.html` + `assets/*`），可直接静态托管游玩。
- [x] AC-3: `gh-pages` 分支推送包含 `dist` 全部文件与 `.nojekyll` 的部署提交；GitHub Pages 来源为 `gh-pages /`，公开链接 `https://kvker.github.io/main-daodun--acw/` 返回 200 且 `status=built`。
- [x] AC-4: 使用 Playwright 对公开 Pages 链接执行完整端到端验证并通过（菜单、触控/键盘流程、四档难度与时长、布局回归、无中文扫描），确认线上真实可玩。
- [x] AC-5: 文档/Artifact 同步并归档；并发任务 `publish-prep` 的未提交改动保持原状、未被混入构建提交或部署分支；临时 worktree 清理。
