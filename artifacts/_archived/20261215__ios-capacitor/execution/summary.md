# 执行摘要

- 新增 `GAME_PLATFORM=ios` 纯静态离线构建：`npm run build:ios` 输出 `dist-ios/`（无平台 SDK、无外链请求、相对路径）。
- 安装 Capacitor 9.2.0（`@capacitor/core`、`@capacitor/cli`、`@capacitor/ios`，SPM 工程），新增 `capacitor.config.ts`：appId `cn.wubantu.gamebladebark`、appName `Blade & Bark`、webDir `dist-ios`、背景 `#050816`。
- 定制 `ios/App/App.xcodeproj`：AppIcon 1024 无 alpha、启动图 2732×2732 深色+图标、LaunchScreen 背景 #050816、Info.plist 仅 iPhone 竖屏/隐藏状态栏/arm64/无明示加密、MARKETING_VERSION=1.0.0、CURRENT_PROJECT_VERSION=1、TARGETED_DEVICE_FAMILY=1；新增 `PrivacyInfo.xcprivacy` 并加入 Resources。
- 验证：`xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -destination 'id=0F1F2B19-6AA1-4156-91F2-FB8EAFA8D045' -derivedDataPath ios/App/build CODE_SIGNING_ALLOWED=NO build` → **BUILD SUCCEEDED**；模拟器安装启动并截屏确认全屏菜单。
- 素材/文档：`scripts/appstore-shots.mjs` 生成 `store/appstore/ios-01..05-*.png`（1320×2868）+ icon-1024；新增 `APPSTORE.md`、`store/listing.md` App Store 章节（定价 ¥3，无广告/无内购/无数据收集）；更新 `README.md`、`AGENTS.md`、`PUBLISHING.md`。
- 隐私站：新增 `support.html`，更新 `privacy.html`/`data-deletion.html`/`terms.html`（iOS 付费离线无广告无 SDK）；已推送 `kvker/daodun-dog-pages` commit `0a4a786` 并验证线上 200。
- 配置：`my-ai-config/aksk/daodun-dog.jsonc` 新增 `APPSTORE_*` 字段（bundle id、版本、¥3、工程/素材/URL/status）；更新 `my-ai-config/AGENTS.md` 与 `hosts/user/AGENTS.md`。
- 回归：typecheck 通过；test 39 条通过；`npm run package:all` 8 平台通过；`e2e:platforms` 通过。

## 待用户配合

1. Apple Developer Program 账号（$99/年）与 Team ID；Xcode 选择 Team 后 Archive 上传 App Store Connect。
2. App Store Connect 创建 App（Bundle ID `cn.wubantu.gamebladebark`、SKU 建议 `blade-and-bark-ios`）、付费 App 协议/税务/银行、定价选 ¥3、填写隐私/分级/审核信息并提交。
3. 中国大陆区上架需 APP 备案及游戏类版号/出版合规确认。
