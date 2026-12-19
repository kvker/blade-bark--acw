# 需求与完成标准

## 目标

完成走查清单 P2 #4 / #5 / #8（仅 `projects/privacy-site/`，不碰 `projects/game`），与 P1 ② 的英文定稿同批交付，不改乱定稿文本。

## 范围

- 修改 `projects/privacy-site/` 全部 6 个页面（index/privacy/terms/support/data-deletion/404）的 header 导航与 footer；`index.html` 加 Support 卡片；`assets/style.css` 导航/页脚/hero 遮罩样式。
- 不改：P1 ② 已定稿的任何正文段落文字（privacy/terms/data-deletion/support 的正文字句、meta、日期保持原样）；不碰 `projects/game`；不推线上。

## 约束

- 纯静态、相对路径、无外部依赖；英文单语；保持现有视觉风格（深蓝/金/绯红）。
- 新增 landmark 需有可区分 accessible name（Site / Footer）。
- 每个页面当前页导航项保留 `aria-current="page"`。

## 完成标准

- [ ] AC-1: 6 个页面顶部导航统一为 Home / Privacy Policy / Terms of Use / Support / Data Deletion 五项，当前页有 `aria-current="page"`；Support 与 Data Deletion 均可从每个页面顶部导航直达。
- [ ] AC-2: 6 个页面页脚统一（版权 + 邮箱联系 + 同一组 5 个页面链接），404 页也有一致页脚；页脚链接全部指向存在文件。
- [ ] AC-3: `index.html` 新增 Support 卡片（与现有三卡同构），卡片网格桌面端 4 卡一行、移动端单列；P1 ② 定稿的任何 HTML 段落文字零改动（除 header/footer/新增卡片外 `git diff` 不涉及正文）。
- [ ] AC-4: `assets/style.css` 导航链接命中高度 ≥ 44px（390×844 实测 rect.height），390 与 320 宽度下导航可读、不横向溢出、不遮挡 brand；页脚链接命中高度 ≥ 36px。
- [ ] AC-5: 首页 hero 提升对比度：`hero::before` 增加更深的底部/左下暗角遮罩，eyebrow 在移动端不贴近卡片边缘；390/320 截图目视对比度明显改善、无溢出。
- [ ] AC-6: 本地 8912 六页 × 390/320 渲染检查：无横向溢出、无断链、正文文本与 P1 定稿一致（diff 核对）；截图留档；改动范围仅 `projects/privacy-site/` + Artifact。
