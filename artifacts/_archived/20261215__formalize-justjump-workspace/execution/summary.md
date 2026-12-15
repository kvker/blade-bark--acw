# 执行摘要

## 已完成

1. 目录迁移（同机 `mv`）：
   - `mine-daodun--acw/projects/heartvalley` → `justjump--acw/projects/heartvalley`
   - `mine-daodun--acw/projects/HeartValley_windows` → `justjump--acw/projects/HeartValley_windows`
2. 清理 `mine-daodun--acw` 引用：
   - `AGENTS.md` 删除 `heartvalley` 路由行；
   - `README.md` 删除 `projects/heartvalley` 行（保留 `game` 未提交改动）；
   - `background/workspaces.md` 删除 `heartvalley` 小节；
   - `.gitignore` 删除 `projects/HeartValley_windows`。
3. 正式化 `justjump--acw`：
   - 重写根 `README.md`（移除模板标记）与 `AGENTS.md`（运行期路由，含 `$an-task` 触发与规模规则）；
   - 生成 `background/overview.md`、`background/workspaces.md`、`conventions/structure.md`、`conventions/style-guide.md`；
   - 运行 `detect-recipes.mjs` 生成 `.agents/recipes.json`（diagnostics 为空）；
   - 清理模板示例 `artifacts/_archived/`（6 个模板自带的 an-* 示例任务）；
   - `.gitignore` 增加 `projects/HeartValley_windows`、`node_modules/`、`dist/`、`.vite/`；
   - `install-runtime.mjs --dry-run` 后正式安装 6 个运行期 Skills（an-archive / an-recipes / an-refresh / an-review / an-task / an-task-split），无 warning，待完成路由块已移除。
4. 验证：在 `justjump--acw/projects/heartvalley` 执行 `npm run typecheck` 通过，`npm run verify` 12 关全部通过（ALL LEVELS COMPLETE）。
5. Git：`justjump--acw` 执行 `git init -b main`，提交 `bcae4a1 chore: 正式初始化 Heart Valley ACW 工作区`，创建私有远端 `kvker/justjump--acw` 并推送 `main`（`projects/HeartValley_windows` 未入库）。

## 偏离与限制

- 额外移除了 `justjump--acw/artifacts/_archived/` 下的模板示例归档，避免刷新时被当作真实历史任务。
- `mine-daodun--acw` 的文档清理保持未提交：同批文件混有并发任务对 `game` 与其他平台文件的未提交改动，本任务不代为提交。
- `justjump--acw` 的 `background/overview.md` 标注了一项待确认：后续是否需要平台打包脚本。

## 产出位置

- `justjump--acw/`（私有仓库）、`mine-daodun--acw/` 文档清理。
