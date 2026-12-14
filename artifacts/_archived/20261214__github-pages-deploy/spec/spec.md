# 执行规范

1. 从 `b136728` 创建临时 detached worktree `/tmp/daodun-pages-build`，挂载主工作区 `node_modules`，运行 `npm run check` 并扫描 `dist/`（CJK=0、含时长选项、相对路径、YouTube SDK）。
2. 用 `rsync -a --delete` 将该 `dist/` 同步到主工作区 `projects/game/dist/`。
3. 将 `dist/` 复制到 `/tmp/daodun-ghpages`（另加 `.nojekyll` 与说明 README），初始化 `gh-pages` 分支并推送到 `git@github.com:kvker/main-daodun--acw.git`。
4. 通过 `gh api repos/kvker/main-daodun--acw/pages` 确认 Pages 配置为 `gh-pages /`、public、status=built；轮询公开 URL 直到 HTTP 200。
5. 用 `node scripts/e2e.mjs https://kvker.github.io/main-daodun--acw/` 对线上页面跑完整端到端验证。
6. 在文档中补充在线试玩链接 / Pages 部署方式；更新并归档 Artifact；清理临时 worktree 与预览进程；如可能把归档 Artifact 提交推送（不包含并发改动）。
