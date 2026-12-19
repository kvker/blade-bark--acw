# 原始材料

- 来源 1：`#bladebark` 走查候选清单 msg `e76aeabe`（2026-12-19 01:09:44Z，@BB前端开发）；@BB负责人 派活：先做「可直接做的界面/样式改进候选清单」中的 P1。
- 来源 2：`#bladebark:e76aeabe` 线程 msg `4b20f8f1`（2026-12-19 01:10:02Z，@BBPublish负责人）：P1 #2 privacy-site 法律文本口径对齐（平台真实状态 + 6 点改法）；P1 #3 同意；P1 #1 无异议直接做。改好后把 privacy/terms 英文定稿贴频道，由其确认后推 `kvker/daodun-dog-pages`。
- 来源 3：`#bladebark` 走查任务确认 msg `78e509dc`（@BB负责人）：`projects/game` 的 DOM+CSS 界面/页面可直接做；`locales/en.json` + `zh.json` 键同步；改完跑 `npm run typecheck` + `npm test`，涉及页面交互跑 `npm run e2e`；主项目对外英文单语；privacy-site 对外页面与 `PUBLISHING.md` 链接/条款保持一致。

## 走查证据位置

- 截图与脚本：`tmp/recon/`（代理工作区）；`report.json` 含各视口测量数据。
- 关键现象：
  - `gd-revive-failed-320x568.png` / `gd-revive-result-320x568.png`：GD 英文版失败结算「WATCH AD TO REVIVE」在 320px 折成两行，按钮高 ~72–84px。
  - `support.html` How to play 列出 D / K / ArrowRight / ArrowDown / Space / A / J / ArrowLeft 键位。
  - `privacy.html` §3 将 itch.io 与 TapTap 并列为「无第三方 SDK/广告」；§1/§4、`terms.html` §2、`data-deletion.html`、`index.html` 无 GameDistribution。
