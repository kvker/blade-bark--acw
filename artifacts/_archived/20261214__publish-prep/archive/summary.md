# 完结摘要

- 目标：为 Blade & Bark 准备 YouTube Playables 与 Facebook Instant Games 发布：双平台独立构建、插屏广告变现、门户素材与文案、GitHub Pages 隐私/条款站点、门户配置 jsonc。
- Review 结论：PASS（6/6 完成标准通过，无未解决事项，reviewedAt 2026-12-14T16:12:18Z）。
- 完结时间：2026-12-14T16:12:18Z。

## 最终产出

- `projects/game/release/daodun-dog-playable.zip`：YouTube Playables 上传包（Playables SDK 在游戏代码前，接入 `ytgame.ads.requestInterstitialAd`）。
- `projects/game/release/daodun-dog-facebook.zip`：Facebook Instant Games 上传包（`fbinstant.8.0.js` + 根目录 `fbapp-config.json`，接入 `FBInstant.getInterstitialAdAsync`）。
- `projects/game/src/platform/adapter.ts`、`ads.ts`、`facebook.ts`、`youtube.ts`：平台适配层与插屏频率策略；`scripts/build-platform.mjs`、`package.mjs`、`platform-e2e.mjs`、`generate-art.mjs`、`store-shots.mjs`。
- `projects/game/store/`：AI 图标/主视觉（icon-1024/512/256、keyart-16x9/9x16、og-1200x630）、实机封面/截图（16:9、9:16、1:1 与胜负结算）、门户文案 `listing.md`。
- `projects/game/PUBLISHING.md`、`README.md`、`AGENTS.md`：构建命令、平台对接与上传步骤。
- `projects/privacy-site/`：GitHub Pages 英文隐私政策、条款、首页、404 与静态资源（本地验证全部 200、无断链）。
- `my-ai-config/aksk/daodun-dog.jsonc`（commit `b47c28c` 已推送）：门户公开信息与非机密 ID 字段；`my-ai-config/AGENTS.md` 同步说明。

## 剩余限制与用户配合项

- GitHub Pages：公开仓库 `kvker/daodun-dog-pages` 尚未创建（当前无 GitHub API 创建仓库凭据）；用户创建后按 `projects/privacy-site/README.md` 推送并开启 Pages。
- YouTube Playables 门户：需用户微信扫码登录上传 zip、填写 `store/listing.md` 文案、运行 Test Suite、完成 IARC 问卷并提交审核。
- Facebook Instant Games：需用户在 Meta 后台创建应用/广告位，将 `FACEBOOK_APP_ID`、`FACEBOOK_INTERSTITIAL_PLACEMENT_ID` 回填 `aksk/daodun-dog.jsonc` 后执行 `npm run package:facebook`，上传 zip 并提交审核。
- 未生成宣传视频（门户上传非必需）；未接入激励视频 UI；仅覆盖 YouTube 与 Facebook 两平台。
