# iOS / Capacitor 打包上架准备

## 目标
用 Capacitor 将现有 H5 游戏封装为可离线运行的 iOS App，准备 App Store 提交所需工程配置、素材、文案与配置记录，定价 3 元。

## 范围
- 新增纯静态 `ios` 构建（不加载任何平台 SDK、无外部网络请求）。
- Capacitor 配置与 iOS Xcode 工程（appId、名称、图标、启动背景、状态栏/全屏/方向、隐私清单）。
- App Store 文案、隐私/支持 URL 口径、模拟器可构建验证、iOS 截图素材。
- `my-ai-config/aksk/daodun-dog.jsonc` 记录 App Store 门户配置与状态。

## 不在范围
- 需要 Apple Developer 账号/签名的归档上传、App Store Connect 实际提交与定价设置（用户配合）。
- 中国区 App 备案/版号办理。

## 完成标准
- [ ] AC-1: 新增 `GAME_PLATFORM=ios` / `build:ios` 纯静态离线构建（无平台 SDK 脚本、无外链请求、资源相对路径），产物 `dist-ios/`。
- [ ] AC-2: Capacitor 依赖、`capacitor.config.ts` 与 `ios/` Xcode 工程就绪；完成 icon、启动背景、Info.plist 方向/状态栏/加密声明、PrivacyInfo.xcprivacy，`npx cap sync ios` 成功。
- [ ] AC-3: 用 Xcode 构建 iOS Simulator 成功（无签名），模拟器启动 App 可进入游戏；至少验证核心页面加载。
- [ ] AC-4: 生成 App Store 文案（含 3 元定价）、隐私政策补充 iOS 付费无广告说明、6.9 寸 iOS 截图素材与发布说明 `APPSTORE.md`。
- [ ] AC-5: 现有 typecheck/test/e2e 与多平台构建不回归；`aksk/daodun-dog.jsonc` 记录 App Store 配置，相关文档与仓库经 git-flow 提交推送。
