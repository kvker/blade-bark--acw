# 需求与完成标准

## 目标
将误放在 `mine-daodun--acw/projects` 的 Heart Valley 相关目录迁回 `justjump--acw/projects`，清理 `mine-daodun--acw` 中的错误引用，并把空模板状态的目标工作区正式化为可用 ACW。

## 范围
- 迁移 `projects/heartvalley` 与 `projects/HeartValley_windows`。
- 清理 `mine-daodun--acw` 的 AGENTS.md、README.md、background/workspaces.md、.gitignore 中 heartvalley 相关条目，保留同一批未提交的 `game` 改动。
- 在 `justjump--acw` 按 an-init 流程生成 README、AGENTS、background、conventions、recipes 并安装运行期 Skills。
- 为 `justjump--acw` 建立私有 Git 远端并提交推送。

## 不在范围
- 不修改 `heartvalley` / `game` 的代码与功能。
- 不提交 `mine-daodun--acw` 中其他人（其他任务）的未提交代码改动。

## 完成标准
- [ ] AC-1: `heartvalley` 与 `HeartValley_windows` 位于 `justjump--acw/projects/`，`mine-daodun--acw/projects/` 不再存在这两个目录。
- [ ] AC-2: `mine-daodun--acw` 的根 AGENTS.md、README.md、background/workspaces.md、.gitignore 不再包含 `heartvalley` / `HeartValley_windows` 引用，且 `game` 等其他未提交改动未被破坏。
- [ ] AC-3: `justjump--acw` 完成 an-init 正式化：根 AGENTS.md、README.md、background/overview.md、background/workspaces.md、conventions/structure.md、conventions/style-guide.md、.agents/recipes.json 已生成，运行期 Skills 已安装，模板残留的 an-init 与示例归档已清理，`.gitignore` 忽略 `projects/HeartValley_windows` 与 `node_modules`/`dist`。
- [ ] AC-4: `justjump--acw` 在迁移后 `heartvalley` 仍可执行 `npm run typecheck`（或等价检查）通过。
- [ ] AC-5: `justjump--acw` 初始化为 Git 仓库，提交正式化结果并推送到私有远端 `kvker/justjump--acw`。
- [ ] AC-6: Review 通过并归档本 Artifact。
