# 执行方案

1. 迁移目录（`mv`，同机无损）：
   - `mine-daodun--acw/projects/heartvalley` → `justjump--acw/projects/heartvalley`
   - `mine-daodun--acw/projects/HeartValley_windows` → `justjump--acw/projects/HeartValley_windows`
2. 清理 `mine-daodun--acw` 文档与 `.gitignore` 中的 heartvalley 条目，保留 `game` 改动。
3. 在 `justjump--acw` 按 `an-init` 执行：扫描 projects、生成 README/AGENTS/background/conventions、探测 recipes、预检并安装运行期 Skills、清理模板示例归档、补 `.gitignore`。
4. 在 `justjump--acw` 验证 `heartvalley` typecheck。
5. `git init`，建私有 GitHub 仓库 `kvker/justjump--acw`，提交并推送。
6. 写 `execution/summary.md`，运行 `an-review` 写 `review/review.json` 并通过门禁，再用 `an-archive` 归档。
