# 需求与完成标准

## 目标

在 `projects/game` 完成 P2 #6 / #7 / #9（结算最佳记录行、320px 胜利标题折行、横屏按钮触控高度），基线为 `de8d928`（举盾点按化已落地），不引入 hold/按住 类操作文案，不新增/删除 locales 键。

## 范围

- 修改：`projects/game/src/main.ts`（仅 `showResult` 最佳记录 DOM）、`projects/game/src/style.css`（`.result__best*`、≤350px 标题/数据行、`max-height: 540px` 横屏按钮高度）。
- 不改：`src/game/*`、`src/render/*`、平台适配、构建脚本、`locales/*.json`（复用现有键 `best`/`newBest`/`resultBlocks`/`resultCounters`/`resultSurvived`/`resultSeconds`）、`index.html`；不触碰 @BB负责人 工作区里狂暴模式的未提交文件（config/difficulty/timeline/types/engine/render/enemy/frenzy.test 等）。

## 完成标准

- [ ] AC-1: 结算最佳记录行不再整句复述：首行只显示「PERSONAL BEST · 难度 · 时长」，破纪录（含首次记录）附 `NEW BEST!` 徽章且不显示重复数据行；未破纪录时第二行以更小字号显示旧最佳 `BLOCKS x · COUNTERS y · SURVIVED zs`。
- [ ] AC-2: 390×844 结算（胜利首次 / 失败未破纪录 / 胜利再破纪录）三种情形下 `#result-best` 文案与徽章符合 AC-1，卡片不裁切、无横向溢出，`#result-best` 文本仍含难度与时长（e2e 既有断言）。
- [ ] AC-3: 320×568 下胜利标题 `VIGIL KEPT` 与失败标题 `DEFEATED` 单行显示且不被裁切；最佳记录首行单行、未破纪录的第二行尽量单行；卡片完整位于视口内不溢出。
- [ ] AC-4: 844×390 横屏下 `.difficulty .diff` 按钮高度 ≥ 36px、`#btn-start` 与结算页操作按钮高度 ≥ 44px；菜单与结算卡片仍完整位于视口内、无横向溢出、无遮挡。
- [ ] AC-5: `npm run typecheck`、`npm test`（当前 71 条）、`npm run e2e`（含 320/360/844×390 布局回归与结算最佳记录断言）全部通过；中文 zh 文案（个人最佳/新纪录！/格挡/抢攻/坚持/秒）拼接长度经评估可容纳。
- [ ] AC-6: 仅提交本任务文件（`main.ts`、`style.css`、本 Artifact），不把 @BB负责人 的未提交狂暴逻辑改动混入提交；commit + push 到 origin/main 并在频道通知。
