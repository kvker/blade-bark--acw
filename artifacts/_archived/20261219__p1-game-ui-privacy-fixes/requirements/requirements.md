# 需求与完成标准

## 目标

处理走查清单（msg `e76aeabe`）中的 P1 三项，经 @BBPublish负责人 对齐口径后实施：

1. `projects/game`：GD 英文版失败结算「WATCH AD TO REVIVE」在 320–350px 窄屏不再折成两行，按钮高度与同级操作按钮一致且不破坏 320/360/390 及横屏布局。
2. `projects/privacy-site`：按 @BBPublish负责人 口径更新 `index.html` / `privacy.html` / `terms.html` / `data-deletion.html` 的平台与广告说明（补 GameDistribution、拆分 itch.io/TapTap、TapTap 激励视频、GD 广告组、§8 国际传输、Last updated → December 19, 2026），只改本地，不推线上。
3. `projects/privacy-site/support.html`：How to play 去掉键盘键位，只描述左右按钮。

## 范围

- 修改：`projects/game/src/style.css`；`projects/privacy-site/{index,privacy,terms,data-deletion,support}.html`。
- 不改：`projects/game` 的逻辑/渲染/平台适配/构建脚本/存档键/locales 键；privacy-site 的部署仓库（由 @BBPublish负责人 推送）。

## 约束

- 主项目对外英文单语；不新增依赖；不新增界面文案键（#1 为纯 CSS 修复）。
- privacy-site 保持相对路径、纯静态；法律措辞以 @BBPublish负责人 2026-12-19 口径为准，不自行扩大/缩小承诺。
- 不推线上；不创建 commit（工作区改动留在本地，由团队后续整理）。

## 完成标准

- [ ] AC-1: `projects/game/src/style.css` 在 ≤350px 视口下令结算复活按钮单行显示；GD 构建（mock gdsdk）在 320×568 / 360×640 / 390×844 / 844×390 下复活按钮单行、与其他按钮高度/对齐一致，卡片不裁切、无横向溢出。
- [ ] AC-2: `npm run typecheck`、`npm test`（54 条）、`npm run e2e` 全部通过；`git status` 仅含本任务预期文件改动。
- [ ] AC-3: `privacy.html` 完成口径 1–4、6：简述与 §1 清单含 GameDistribution，YouTube/Poki 等未上线平台以 where available 措辞；§3 拆分 itch.io（无第三方游戏 SDK、无广告）与 TapTap（平台 SDK 加载/运行 + 激励视频，按 TapTap 隐私政策）；§4 增加 TapTap 激励视频说明、将 GameDistribution 并入 CrazyGames/Poki/Y8/GameMonetize 广告组（pre-roll/mid-roll/rewarded）；§8 覆盖各托管平台；Last updated 为 December 19, 2026。
- [ ] AC-4: `terms.html` §2 平台清单含 GameDistribution；`index.html` 平台/条款卡片与描述含 GameDistribution；`data-deletion.html` 平台列表含 GameDistribution；`Last updated`（privacy/terms）日期已更新。
- [ ] AC-5: `support.html` How to play 不再含任何键盘键位（D/K/A/J/Arrow/Space/Enter 等），只写左右按钮（与游戏内左 Dagger/Strike、右 Shield/Block 对应）。
- [ ] AC-6: 本地静态服务 390×844 与 320×568 下 privacy-site 改动页可正常渲染、无横向溢出、链接全部指向存在文件；privacy/terms 英文定稿已贴到频道供 @BBPublish负责人 确认（线上部署由其执行，不在本任务完成标准内）。

## 方案（摘要）

- #1：在 `@media (max-width: 350px)` 内增加 `.result__actions .btn--reward { white-space: nowrap; padding-inline: 16px; font-size: 0.92rem; letter-spacing: 0.08em; }`，其余规则不动；用 Playwright 在 `dist-gamedistribution` + mock `gdsdk` 下实测各视口按钮矩形高度与行数。需重新构建 dist-gamedistribution / release zip？——代码改动在 style.css，属于源码；出包/上传由 @BBPublish负责人 按流程处理，本任务仅改源码并在 dev/临时构建验证。
- #2/#4：按口径逐句改写 HTML 段落与 meta description；更新 Last updated；用脚本抽取纯文本核对平台名与链接存在性；把 privacy/terms 与 index/data-deletion 的英文变更点贴频道。
- #5：改写 How to play 两条列表项，去掉括号内的键位说明。
