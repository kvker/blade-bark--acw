# 执行规范

## 步骤与影响位置

1. **国际化模块**：重写 `projects/game/src/platform/i18n.ts` 为英文单语，新增所需英文文案键（主标题、印章、无 Enter 提示、结算 eyebrow 等），删除中英切换 API。
2. **入口逻辑**：更新 `projects/game/src/main.ts` 的导入、`applyI18n`、滚动提示、飘字（去掉双语副标）、`boot()`（不再调用 `getPlatformLanguage` / `setLang`）；保持暂停、难度、最佳记录逻辑。
3. **页面结构**：更新 `projects/game/index.html`：`lang="en"`、英文 title / meta / 注释 / 默认文案、英文 logo 与 `VIGIL` 印章、删除 `menu__hint` 与 `pad__key`、HUD 单位 `s`、结算 eyebrow 默认英文。
4. **样式**：更新 `projects/game/src/style.css`：`.logo__main` 英文主标题响应式字号（含 320px 窄屏与 390px 高度横屏），删除 `.pad__key`、`.menu__hint`、`.callout__sub` 相关规则与多余 media 规则，检查难度与结果卡片布局。
5. **测试脚本**：`scripts/e2e.mjs` 去掉 `--lang` 双语分支，英文断言 + 全流程 + 难度 + 无中文（DOM 文本 / aria / title / meta）扫描；`scripts/shots.mjs` 与 `scripts/store-shots.mjs` 改为英文画面与英文素材文件名。
6. **验证**：运行 `npm run check`（类型检查 + 31 条单测 + 构建）、针对 `http://127.0.0.1:4173/` 运行 `node scripts/e2e.mjs`、截图检查关键视口与英文文本、扫描 dist 产物字符串是否含中文。
7. **素材与打包**：运行 `scripts/shots.mjs` 与 `scripts/store-shots.mjs`，清理旧中文封面文件，运行 `npm run package` 并核对 zip 内容与体积。
8. **文档同步**：更新 `projects/game/README.md`、`projects/game/AGENTS.md`、`background/overview.md`、`background/workspaces.md`、根 `README.md`（如涉及测试数量/截图名/操作说明）。
9. **收尾**：更新 `execution/summary.md`、写入 `review/review.json`，运行 `an-review` 门禁脚本与 `an-archive` 事务归档。

## 约束

- 不改动 `src/game/`、`src/render/`、`src/audio/`、`src/config.ts`、`src/game/difficulty.ts`。
- 不改变 `index.html` 中 SDK 脚本先于游戏模块的顺序；不引入外部资源。
- `projects/game` 为交付物目录，任务上下文只写在 artifact 中。

## Review 计划

- AC-1：Playwright 遍历菜单 / 对局 / 飘字 / 暂停 / 胜利 / 失败结算，收集 `innerText`、`aria-label`、`title`、`meta`、`lang` 并正则检查无 CJK 字符；抽查 `dist/assets/*.js` 字符串常量无 CJK 文案。
- AC-2：多视口截图与布局指标（无横向/纵向溢出，主标题可见）。
- AC-3：DOM 检查不存在 `menu__hint` / `pad__key` 与 Enter 字样；端到端验证触控 / 鼠标 / 键盘隐藏回退。
- AC-4：`npm run test`（31 条）与 e2e 难度、音效解锁、最佳记录断言。
- AC-5：`npm run check`、`node scripts/e2e.mjs`、`npm run package` 与 zip 列表。
- AC-6：文档检索与 `store/` 文件清单核对。
