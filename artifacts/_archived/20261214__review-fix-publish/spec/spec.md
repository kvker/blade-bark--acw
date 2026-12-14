# 执行规范

1. 启动只读 explorer 子代理做单轮审查（目标：英文单语完整性、移动端/无 Enter 说明、难度与音效回归、Playables 合规、响应式与文档/素材一致性）。
2. 主代理逐项核实审查问题：成立则修复并运行对应检查（`npm run check` / `node scripts/e2e.mjs` / 视口截图等）；不成立则记录依据。
3. 若修复代码：按用户要求执行 git-flow（先检查工作区、提交修复、再推送）。
4. GitHub 仓库创建：检查 `gh auth status` 与凭据；有可用认证（如用户完成 gh 登录）后创建 `kvker/main-daodun--acw` 私有仓库，添加 remote，推送 `main` 并验证 `gh repo view` / `git ls-remote`。
5. 更新 execution/summary.md、review/review.json，运行 an-review 与 an-archive。

## Review 计划

- 审查结论原文记录在 execution 摘要；逐项 AC 证据写入 review.json。
- AC-4 需 `gh repo view kvker/main-daodun--acw --json visibility,url` 或 API 结果作为证据；若认证不可得则不得伪造，按阻塞报告。
