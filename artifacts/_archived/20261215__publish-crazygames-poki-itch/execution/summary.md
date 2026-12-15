# 执行摘要（已完成）

## 结果

- **CrazyGames**：2026-12-15 通过真实开发者门户（调试 Edge + CDP 自动化）提交，游戏 ID `231889`，状态 **AWAITING REVIEW**，Basic Launch；上传构建 `release/daodun-dog-crazygames.zip`（build `cfff05ff-9375-480a-b79e-c10aa0c87600`），填写元数据、三张封面与两段预览视频，完成 QA 检查（检测到 Mute audio support / Loading Stop / Gameplay Start / Gameplay Stop）并提交审核。
- **itch.io**：页面 `https://zweizhao.itch.io/blade-bark`；`butler push dist-itch zweizhao/blade-bark:html5 --userversion 1.0.0` 成功，build `#2719558` 已处理；`ITCH_API_KEY` 等已转存 `my-ai-config/aksk/daodun-dog.jsonc`。页面还需用户在 Edit game 勾选 This file will be played in the browser 并完成发布。
- **Poki**：按用户要求暂缓（开发者账号未搞定），jsonc 状态标记 `deferred`。

## 代码与构建

- `src/platform/crazygames.ts` / `poki.ts` 新增；`adapter.ts` 支持 `crazygames` / `poki`（gameplayStart/Stop 去重、loadingStop、muteAudio 监听、midgame 广告、commercialBreak）；`main.ts` 接入游戏事件与 Poki 重开前商业广告。
- `vite.config.ts` / `scripts/build-platform.mjs` / `scripts/package.mjs` 支持 crazygames/poki/itch 构建与静态校验；`package:all` 产出 5 个平台 zip。
- `scripts/crazygames-video.mjs` 生成 16:9 与 2:3 预览视频；`scripts/upload-itch.mjs` 封装 butler 上传。

## 素材

- CrazyGames 三尺寸封面：`store/crazygames-cover-1920x1080.png`、`store/crazygames-cover-800x1200.png`、`store/crazygames-cover-800x800.png`
- CrazyGames 预览视频：`store/crazygames-preview-16x9.mp4`（19.3s，9.0 MiB）、`store/crazygames-preview-2x3.mp4`（约 9 MiB）
- Poki 缩略图：`store/poki-thumbnail-1024.png`
- 三平台文案：`store/listing.md`；发布说明：`PUBLISHING.md`

## 检查

- `npm run test`：4 个测试文件、37 条通过。
- `node scripts/platform-e2e.mjs`：5 平台 mock 检查全部通过（YouTube / Facebook / CrazyGames / Poki / itch）。
- `npm run package:all`：5 平台 zip 全部生成。
- 真实门户 QA：Basic Launch 自动检查通过（下载体积 0.1MB、Load time ~7.5s、First gameplay start 检测为 Yes），提交后状态 AWAITING REVIEW。

## 凭据与配置

- `my-ai-config/aksk/daodun-dog.jsonc`（commit `b70bb3f`、`eb3f415`、`a12ae48` 已推送）：itch API key/用户名/页面/版本状态、CrazyGames 游戏 ID/门户 URL/build ID/审核状态、Poki 暂缓状态、素材路径；不含公开泄露（仓库为私有）。
- 调试 Edge 窗口已关闭并清理临时 profile。
