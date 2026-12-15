# 执行方案

1. 凭据审计：
   - 检查 `my-ai-config/aksk/daodun-dog.jsonc` 与 `~/Library/Application Support/itch/butler_creds`；用 itch API 验证可用性，不输出 key。
   - 将 itch API key/用户名、平台账号字段、上传状态写入 jsonc（私有仓库）。
2. 平台适配：
   - `vite.config.ts` 支持 `GAME_PLATFORM=crazygames|poki|web`；itch 用 web 构建到 `dist-itch`。
   - 新增 `src/platform/crazygames.ts`、`poki.ts`，统一接入 `adapter.ts`；主流程补 gameplayStart/Stop、加载完成、广告/商业休息事件。
   - `scripts/build-platform.mjs` 支持三平台；`scripts/package.mjs` 支持三平台 zip 与静态校验；`scripts/platform-e2e.mjs` 增加 mock 验证。
3. 素材：
   - 生成/整理 CrazyGames 三尺寸带标题封面（1920×1080、800×1200、800×800），Poki 无文字方形缩略图（≥628×628），复制通用图标/截图。
   - 如可行用 Playwright+ffmpeg 生成 CrazyGames 预览视频（16:9 与 2:3，15–20s，无音轨）。
   - 扩充 `store/listing.md` 三平台文案与素材映射。
4. 发布：
   - itch：安装 butler，检查/创建页面（需用户或 API），`butler push` 上传。
   - CrazyGames/Poki：如无 API key，记录门户登录需求并提供浏览器自动化登录指引。
