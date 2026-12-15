# 执行摘要

## 完成内容

1. **平台构建与适配层**
   - `projects/game/vite.config.ts`：按 `GAME_PLATFORM`（`youtube` 默认 / `facebook` / `web`）在 `index.html` 的 `<!--PLATFORM_SDK-->` 占位符处注入唯一平台 SDK，位于游戏模块之前；注入 `__FB_INTERSTITIAL_PLACEMENT_ID__` / `__FB_REWARDED_PLACEMENT_ID__`。
   - `projects/game/src/platform/`：新增 `adapter.ts`（平台生命周期、暂停/恢复、静音、广告统一入口、`isPlatformHostEnv`）、`facebook.ts`（FBInstant v8.0 安全封装）、`youtube.ts` 增加 ads 调用、`ads.ts`（每 2 局一次、最短 30 秒的纯函数策略）与 `ads.test.ts`（3 条单测）。
   - `projects/game/src/main.ts`：接入适配层；结算后按策略请求插屏；广告期间冻结引擎/音效与输入，结束后恢复；调试入口增加 `getAdState` / `getPlatformInfo`。
   - `projects/game/platforms/facebook/fbapp-config.json`：`NAV_BAR` 配置；构建与打包时落到包根目录。
   - `projects/game/scripts/build-platform.mjs`：按平台调用 Vite，并从 `my-ai-config/aksk/daodun-dog.jsonc` 读取 Facebook 广告位 ID（环境变量可覆盖）。
   - `projects/game/scripts/package.mjs`：支持 `--platform=youtube|facebook`，校验 SDK 顺序、互斥、相对路径、`fbapp-config.json`、体积/文件数并输出 zip。
   - `projects/game/scripts/platform-e2e.mjs`：本地 HTTP + mock SDK 校验 YouTube / Facebook 生命周期、暂停注册、第 1/2 局插屏策略与无 SDK 兜底。

2. **门户素材与文案**
   - 使用 gpt-image-2（`scripts/generate-art.mjs`，读取 `OPENAI_BASE_URL`/`OPENAI_API_KEY`）生成并整理：`store/icon-1024.png`（+512/256）、`store/keyart-16x9.png`、`store/keyart-9x16.png`、`store/og-1200x630.png`；原图留档 `store/raw/`。
   - 扩展 `scripts/store-shots.mjs`，用真实运行游戏截屏生成 16:9 1920×1080、9:16 1080×1920、1:1 1080×1080 封面与胜负结算截图（`store/gameplay-*.png`）。
   - 新增 `store/listing.md`：英文字标题/短描述/长描述/玩法说明/标签、IARC 问卷草稿、数据申报草稿、素材尺寸映射。
   - 新增 `projects/game/PUBLISHING.md`：两平台构建、广告、隐私站点与后台提交步骤。

3. **隐私与条款站点**
   - 新增 `projects/privacy-site/`：`index.html`、`privacy.html`、`terms.html`、`404.html`、`robots.txt`、`.nojekyll`、`assets/style.css`、`assets/og.png`、`assets/icon.png`、`README.md`。
   - 内容覆盖：无账号/不直接收集个人信息、localStorage 仅存难度与本地最佳、YouTube/Facebook SDK、平台广告（YouTube 广告 / Meta Audience Network）、儿童隐私、删除/选择、联系方式 `zweizhao@foxmail.com`。
   - 本地 http 服务验证全部路径 200，相对链接检查无断链。

4. **门户配置与文档**
   - 新增并推送 `my-ai-config/aksk/daodun-dog.jsonc`（commit `b47c28c`）：游戏名、开发者/联系邮箱、隐私/条款 URL、YouTube Playables 门户与空 ID 字段、Facebook App ID / 广告位 ID 空字段、SDK/打包/素材路径。
   - 同步 `my-ai-config/AGENTS.md` 的 `aksk/` 清单说明。
   - 更新 `projects/game/README.md`、`projects/game/AGENTS.md`（目录、命令、平台/广告约定）。

## 检查证据（均保存在本 Artifact 的 execution/ 下）

- `npm run test`：4 个测试文件、34 条通过（含 `ads.test.ts` 3 条）。
- `npm run typecheck`：通过。
- `npm run package:all`：`release/daodun-dog-playable.zip`（174.3 KiB）与 `release/daodun-dog-facebook.zip`（174.6 KiB，含根目录 `fbapp-config.json`）。
- `node scripts/platform-e2e.mjs`（Facebook 带测试 placement 构建）：全部通过，日志 `platform-e2e-with-fb-placement.log`。
- 最终 `npm run package:all` 已恢复为不含测试 placement 的正式包；zip 内 JS 已确认无 `test-interstitial-placement` 字符串；`package-all.log` 留档。
- `scripts/e2e.mjs http://127.0.0.1:4173/`（YouTube 预览构建）：全部端到端检查通过。
- 隐私站点本地 HTTP 检查：`/`、`/privacy.html`、`/terms.html`、`/404.html`、`/assets/*` 均 200；本地链接检查 `broken local refs: []`。

## 仍需用户配合/外部账号的事项

1. **GitHub Pages 仓库**：本机无 GitHub API 创建仓库权限（`gh` 未登录、SSH 只能推已存在仓库，`kvker/daodun-dog-pages` 尚不存在）。用户在 GitHub 新建公开仓库 `kvker/daodun-dog-pages` 后，按 `projects/privacy-site/README.md` 推送并开启 Pages 即上线；也可由用户提供仓库创建权限后由 AI 完成。
2. **YouTube Playables 门户**：需用户现场微信扫码登录后上传 `release/daodun-dog-playable.zip`，按 `PUBLISHING.md` 填表、Test Suite 验证、IARC 问卷并提交审核。
3. **Facebook Instant Games**：需用户在 Meta 后台创建/选择应用、添加 Instant Games、创建插屏广告位并回填 `aksk/daodun-dog.jsonc` 的 `FACEBOOK_APP_ID` / `FACEBOOK_INTERSTITIAL_PLACEMENT_ID`，再执行 `npm run package:facebook` 并上传 zip、提交审核。
4. 可选：宣传视频（门户上传非必需，当前未生成）。
5. 竞争中的同工作区其他任务改动（heartvalley、round-duration-options 等）未纳入本任务提交范围。
