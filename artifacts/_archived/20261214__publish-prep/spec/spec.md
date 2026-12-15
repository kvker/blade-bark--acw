# 执行方案

1. 平台构建：
   - `vite.config.ts` 新增 `GAME_PLATFORM=youtube|facebook|web` 与 `FB_INTERSTITIAL_PLACEMENT_ID` 注入；`transformIndexHtml` 注入对应 SDK 脚本替代 `index.html` 中硬编码的 YouTube SDK。
   - 新增 `src/platform/adapter.ts` 统一生命周期、暂停/恢复、静音、错误上报与插屏广告；`youtube.ts` 继续封装 YT SDK，`facebook.ts` 封装 FBInstant v8.0。
   - 新增 `src/platform/ads.ts` 纯函数频率控制（每 2 局、最少 30 秒间隔）并补单测。
   - `main.ts` 接入 adapter，结算界面后按频率触发插屏广告；广告期间冻结引擎与音效，结束恢复。
   - 打包脚本支持 `--platform=youtube|facebook`，Facebook 包根目录带 `fbapp-config.json`；输出 `release/daodun-dog-playable.zip` 与 `release/daodun-dog-facebook.zip`。
2. 素材：
   - 使用 gpt-image-2 生成 1024x1024 图标与 16:9/9:16 主视觉；用现有 `scripts/store-shots.mjs` 扩充生成 16:9 / 9:16 / 1:1 实机截图与结算截图。
   - 新增 `store/listing.md` 门户文案与各平台填写清单。
3. 隐私站点：
   - `projects/privacy-site/`：`index.html`、`privacy.html`、`terms.html`、`404.html`、`robots.txt`、`.nojekyll`、`assets/style.css`；英文文案，覆盖零账号、本地存储、平台 SDK、广告与联系方式。
4. 门户配置：
   - `my-ai-config/aksk/daodun-dog.jsonc` 登记公开发布信息与待填 ID；同步 `AGENTS.md` 凭据清单说明，git pull 后提交推送。
5. 检查：
   - `npm run test`、`npm run typecheck`、`npm run package:all`；检查 zip 内容与 HTML SDK 顺序；本地预览隐私页并检查链接；检查素材尺寸。
