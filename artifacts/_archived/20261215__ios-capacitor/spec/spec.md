# 执行方案

1. 构建：`build-platform.mjs` 新增 `ios`（内部 `GAME_PLATFORM=web`，输出 `dist-ios/`），不加任何平台 SDK；校验 dist-ios 无外部脚本。
2. Capacitor：安装 `@capacitor/core @capacitor/cli @capacitor/ios`；新增 `capacitor.config.ts`（appId `com.wubantu.bladeandbark`、appName `Blade & Bark`、webDir `dist-ios`）；`npx cap add ios` 生成 Xcode 工程。
3. iOS 定制：
   - AppIcon 1024（无 alpha）；启动背景 #050816；
   - Info.plist：显示名、版本 1.0.0 / build 1、仅竖屏（iPhone）、隐藏状态栏、`ITSAppUsesNonExemptEncryption=false`；
   - PrivacyInfo.xcprivacy：不收集数据、不追踪、UserDefaults reason CA92.1；
   - 通过 `npx cap sync ios` 同步 web 资源。
4. 模拟器验证：`xcodebuild -scheme App -destination "platform=iOS Simulator,name=iPhone 17 Pro" CODE_SIGNING_ALLOWED=NO build`；安装启动并截图确认。
5. 素材/文案：新增 `store/appstore/` 截图（6.9 寸 1320×2868）；`store/appstore-listing.md` 与 `APPSTORE.md`（含定价 ¥3、提交步骤、账号/备案待用户配合）；更新隐私站说明 iOS 付费版无广告、无 SDK、无数据收集。
6. 配置与提交：`aksk/daodun-dog.jsonc` 增加 `APPSTORE_*` 字段；更新 README/AGENTS/PUBLISHING；跑 typecheck/test/e2e/多平台构建验证；git-flow 提交推送两个仓库与隐私页仓库。
