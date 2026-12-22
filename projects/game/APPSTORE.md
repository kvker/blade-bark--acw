# App Store（iOS / Capacitor）发布说明

## 基本信息

| 项 | 值 |
| --- | --- |
| App 名称 | Blade & Bark |
| Bundle ID | `cn.wubantu.gamebladebark` |
| 版本 / Build | 线上 `1.0.0` / `1`；**`1.3.0` / `6` 已上传待处理（2026-12-20 23:25 CST，含三模式统一难度+时长、剑斗 BOSS 血量档 10/20/40/100 + 不计时至死方休、硬直 25%、受击回弹 25%、三模式暂停/继续、两键居中 25%/75%；1.2.0 / Build 5 在审未发布，由发布侧取消顶掉）**；`1.2.0` / `5` 为上一上传包（剑斗 SWORDPLAY 初版） |
| 定价 | **¥3.00（中国区，一次性付费，无内购、无广告）** |
| 设备 | iPhone only（`TARGETED_DEVICE_FAMILY=1`），竖屏 |
| 最低系统 | iOS 16.0 |
| 技术栈 | Capacitor 9 + WKWebView，纯离线 `dist-ios/`（无任何平台 SDK、无外链请求） |
| 隐私政策 | https://kvker.github.io/daodun-dog-pages/privacy.html |
| 支持页 | https://kvker.github.io/daodun-dog-pages/support.html |
| 条款 | https://kvker.github.io/daodun-dog-pages/terms.html |
| 截图 | `store/appstore/ios-01..05-*.png`（1320×2868，6.9 寸 iPhone）；`store/appstore/ios-duo-01..05-*.png`（2007×2853，iPhone Duo 内屏） |
| 图标 | `store/appstore/icon-1024.png`（无 alpha，已同步到 iOS AppIcon） |

## 本地开发与构建

```bash
cd projects/game
npm install --registry=https://registry.npmmirror.com   # 含 Capacitor
npm run build:ios        # 纯静态离线构建 -> dist-ios/
npm run ios:sync         # 构建并同步到 ios/App/App/public
npm run ios:xcode        # 用 Xcode 打开 ios/App/App.xcodeproj
```

- Xcode 工程：`ios/App/App.xcodeproj`（Capacitor 9 使用 Swift Package Manager，无 Podfile）。
- 命令行模拟器构建（无声签名）：
  ```bash
  xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug \
    -destination 'generic/platform=iOS Simulator' \
    -derivedDataPath ios/App/build CODE_SIGNING_ALLOWED=NO build
  ```
- 真机/归档需要在 Xcode 的 Signing & Capabilities 选择 Apple Developer Team，并生成 Archive 上传 App Store Connect。

## iOS 定制项（已配置）

- `capacitor.config.ts`：appId `cn.wubantu.gamebladebark`、appName `Blade & Bark`、webDir `dist-ios`、背景色 `#050816`、禁止缩放与滚动。
- `ios/App/App/Info.plist`：显示名 Blade & Bark、版本由 `MARKETING_VERSION=1.0.0` / `CURRENT_PROJECT_VERSION=1` 管理、仅竖屏、隐藏状态栏、`ITSAppUsesNonExemptEncryption=false`。
- `ios/App/App/PrivacyInfo.xcprivacy`：不追踪、不收集数据、UserDefaults API 声明（CA92.1，Capacitor 配置使用）。
- 图标（1024×1024 无 alpha）与启动图（深色背景 + 图标）；`ios/.gitignore` 已忽略生成的 `public/`、`build/` 与临时配置，clone 后先执行 `npm run ios:sync`。
- 隐私口径：付费 iOS 版**无广告、无第三方 SDK、无登录、无数据收集**；`privacy.html` / `data-deletion.html` / `support.html` 已同步更新并上线。

## App Store Connect 填写清单

- **App 信息**：名称 `Blade & Bark`；副标题 `A Duel Under the Blood Moon`（≤30 字符）；主分类 Games > Action；次分类 Games > Arcade；年龄分级按问卷（含轻度卡通幻想剑斗、无血腥，通常 9+，以 App Store 问卷为准）。
- **价格**：App Store Connect → Pricing and Availability → 选择中国区 **¥3.00** 价格点（确认当前价格表可选；其他地区按 Base Price 自动换算或手动调整）；App 内购买：无；广告：无。
- **描述/关键词**：见 `store/listing.md` 的 App Store 章节。
- **截图**：6.9 寸 `store/appstore/ios-01..05-*.png`（1320×2868）；iPhone Duo 内屏 `store/appstore/ios-duo-01..05-*.png`（2007×2853）；两者均由 `scripts/appstore-shots.mjs` 生成（需先 `npm run build:ios`）。
- **App 隐私**：Data Not Collected（不收集数据）；Tracking：否；第三方 SDK：无。
- **审核备注**：付费离线 3D 反应游戏；无需登录、无 UI 外链、无广告/分析 SDK；离线可玩。可注明含程序化 3D 渲染。
- **支持 URL / 隐私 URL**：见上表。

## 已由 API 完成（2026-12-15）

- App Store Connect App ID：`6847671685`；SKU `gamebladebark`；Bundle ID `cn.wubantu.gamebladebark`。
- Bundle ID 与 App Store Provisioning Profile（`Blade and Bark App Store`，UUID `ba6799ea-e4a4-456b-829b-de347f57a0ea`）已创建；归档签名使用 `Apple Distribution: Yue Zhao (FU9M4XWVVG)`。
- `altool --upload-app` 上传 `App.ipa` 成功（Delivery UUID `cfb25947-43c8-4e1b-ae33-ba516c98f8fb`）；Build `1` 状态 `VALID` 并已附加到版本。
- 版本 `1.0.0` 元数据、英文描述/关键词/推广语、隐私/支持/营销 URL、分类 Games > Action、版权、9+ 年龄分级、审核备注均已通过 API 写入。
- 价格：App Store price schedule 基区 CHN 设置为 **¥3.00**（appPricePoint 3.0）。
- 5 张 6.9 寸截图（`APP_IPHONE_67`，1320×2868）已上传并 `COMPLETE`。
- App 隐私问卷由用户在 UI 完成（Data Not Collected，API 无写端点）。
- 已补充 iPhone Duo 内屏截图 5 张（`APP_IPHONE_DUO`，2007×2853，Screenshot Set `a390cc55-ea9f-451e-bd79-05093be9e201`）并全部 `COMPLETE`；为此撤回了 15:31 的首次提交（原 submission `559af68d-51ef-40b5-a4d7-1fae64bd00af` 已 `COMPLETE`，版本短暂进入 `DEVELOPER_REJECTED`）后重新提交。
- 当前审核提交：Review Submission `3765a4b1-21cb-46ea-ac70-08b409078fc6`，`submittedDate 2026-12-15T15:43:07.354Z`，状态 **WAITING_FOR_REVIEW**（Build 1、版本 1.0.0 不变）。

## 发布记录

- **2026-12-15 开发者后台**：创建 Bundle ID `cn.wubantu.gamebladebark`（resource id `3KGLAUX953`）与 App Store Provisioning Profile `Blade and Bark App Store`（UUID `ba6799ea-e4a4-456b-829b-de347f57a0ea`）。
- **2026-12-15 签名与上传**：使用 `Apple Distribution: Yue Zhao (FU9M4XWVVG)` 归档，`altool --upload-app` 上传 `App.ipa`（Delivery UUID `cfb25947-43c8-4e1b-ae33-ba516c98f8fb`），Build `1` 状态 `VALID`。
- **2026-12-15 App Store Connect**：用户创建 App 记录（App ID `6847671685`，SKU `gamebladebark`）；API 写入版本 `1.0.0`、元数据、分类、9+ 年龄分级、CHN 基区 ¥3 价格、审核备注、5 张 6.9 寸截图；用户在 UI 发布 App 隐私问卷（Data Not Collected）。
- **2026-12-15 首次提交**：Review Submission `559af68d-51ef-40b5-a4d7-1fae64bd00af`，`submittedDate 2026-12-15T15:31:44.275Z`，状态 `WAITING_FOR_REVIEW`。
- **2026-12-15 补充 Duo 截图并重新提交**：新增 5 张 iPhone Duo 内屏截图（2007×2853，`APP_IPHONE_DUO`，Set `a390cc55-ea9f-451e-bd79-05093be9e201`，全部 `COMPLETE`）；撤回首提（原 submission `COMPLETE`）后重新提交，当前 Review Submission `3765a4b1-21cb-46ea-ac70-08b409078fc6`，`submittedDate 2026-12-15T15:43:07.354Z`，状态 **WAITING_FOR_REVIEW**（Build 1 / 版本 1.0.0 不变）。
- **2026-12-16 13:31（CST）被拒**：Guideline 2.1 Information Needed（Submission `3765a4b1-21cb-46ea-ac70-08b409078fc6`）。Apple 要求回复并补充：1) 真机（最新系统）录屏（从启动开始展示典型流程）；2) App 用途与目标受众；3) 主要功能使用说明；4) 外部服务/工具/平台清单；5) 地区差异说明；6) 涉强监管或第三方受保护素材时的授权证明；7) 内购说明。
- **2026-12-16 14:01（CST）已回复**：英文回复逐项回答 1–7，附用户真机录屏 `~/Downloads/111.mp4`（448×960 HEVC，57s）；App Review Information → 备注更新为同样说明并上传录屏附件。
- ⚠️ **被拒后重审流程（关键教训）**：在 Resolution Center 回复**不会自动重新进入审核**；回复后必须 ① 进入当前版本页面点「提交审核 / 提审」，② 回到「App 审核」→ 提交详情点「重新提交至 App 审核」，才会重新进入审核队列。本次 14:01 回复后未继续点击提审，挂起约 2 小时。
- **2026-12-16 15:51（CST）重新提审**：用户在版本页完成提审，Review Submission 状态 **等待审核（WAITING_FOR_REVIEW）**（提交者 赵越）。
- **App Store Connect 入口**：<https://appstoreconnect.apple.com/apps/6847671685>；当前发布方式 `AFTER_APPROVAL`（审核通过后自动上架）。
- **2026-12-19 1.1.0 / Build 2 已上传**：`MARKETING_VERSION = 1.1.0`、`CURRENT_PROJECT_VERSION = 2`；用主项目 `66359e3` 的 `dist-ios`（`index-BjjBYntG.js`，含点按举盾 + 判定全量 + 狂暴模式）归档 `ios/App/build/BladeBark-1.1.0.xcarchive`，导出 `ios/App/build/export-110/App.ipa`（7.1 MB）；`xcrun altool --validate-app` VERIFY SUCCEEDED、`--upload-app` UPLOAD SUCCEEDED，Delivery UUID `7a2eb280-29ea-4033-8f56-f3c4be1e2571`。appstoreconnect API Key 需放 `~/.private_keys/AuthKey_6SD3PF7MRN.p8`（已建指向 `~/Documents/开发/AuthKey_6SD3PF7MRN.p8` 的软链）。等 Apple 处理为 `VALID`；在 App Store Connect 建 1.1.0 版本/填 What's New/提审按智深通知再动。
- **2026-12-19 15:45（CST）1.1.0 / Build 3 已上传（最终包）**：`CURRENT_PROJECT_VERSION = 3`、`MARKETING_VERSION = 1.1.0`；用主项目 `4de8d5f` 的 `dist-ios`（`index-D-sX1_dl.js`，含竖劈节奏对齐 560/420、BGM 健壮性加固、点按举盾 + 判定全量 + 狂暴 + 四档难度 + 新狗模型）执行 `npm run ios:sync`；归档 `ios/App/build/BladeBark-1.1.0-b3.xcarchive`，导出 `ios/App/build/export-b3/App.ipa`（7.1 MB，Info.plist 1.1.0 / build 3）；`xcrun altool --validate-app` VERIFY SUCCEEDED、`--upload-app` UPLOAD SUCCEEDED，Delivery UUID `def23cb3-3de9-46a5-878d-3fd6d56c9c65`。等 Apple 处理为 VALID，由 @BBPublish负责人 建 ASC 1.1.0 版本 + What's New 提审。
- **2026-12-20 01:18（CST）1.1.0 / Build 4 已上传**：`CURRENT_PROJECT_VERSION = 4`、`MARKETING_VERSION = 1.1.0`；用主项目 `8b9332c` 的 `dist-ios`（`assets/index-D5kRDWXD.js`，含刀盾狗左手短刀/右手盾牌、首页刺击/竖劈说明换位、移除「连段最多 15 刀」两处文案、经典模式抢攻只提前下一招修复）执行 `npm run ios:sync`；归档 `ios/App/build/BladeBark-1.1.0-b4.xcarchive`，导出 `ios/App/build/export-b4/App.ipa`（7.1 MB，Info.plist 1.1.0 / build 4）；`xcrun altool --validate-app` VERIFY SUCCEEDED、`--upload-app` UPLOAD SUCCEEDED，Delivery UUID `6e319fac-c37b-48a1-a120-a7747ae432e4`。由 @BBPublish负责人 把 1.1.0 的构建换成 Build 4 重新提交（替代旧 Build 3）。
- **2026-12-17/18 已上线**（API 复核 `READY_FOR_SALE` / `READY_FOR_DISTRIBUTION`，Apple 上架时间 `2026-12-17T17:09:48Z` = 北京时间 12-18 01:09）：
  - 销售范围：175 个国家和地区全部 available（含 API 标 available 的 CHN）；价格表生效——中国区 ¥3 一次性付费（基区 CHN 手动价 ¥3.00），其他区自动等值换算（美区 $0.99 / 港区 HK$8 / 日区 ¥150 / 新币 S$0.98）。Apple 曾提示大陆区「需出版物号」，实际结果：**中国区商店查不到**（iTunes lookup `country=cn` 0 条，apps.apple.com/cn 404）→ 大陆区未供应，海外区（美/港/日/新等）已上架。
  - 语言：只有 `en-US` 一个本地化（名称 Blade & Bark / 副标题 A Duel Under the Blood Moon / 英文描述与关键词）；App 内也是英文（iOS 包 `GAME_LOCALE=en`，`i18n.json lang=en`）。即线上为**英文版**。
  - 复核命令：`python3 ~/.raft/agents/4e266e96-d40a-4172-b154-f4e5657989a0/scripts/asc.py /v1/apps/6847671685/appStoreVersions?limit=10&include=build,appStoreVersionLocalizations`；公开查询 `https://itunes.apple.com/lookup?id=6847671685&country=us`。
  - 追溯：智深在 UI 补勾「价格和销售范围（全部）」后生效；App 审核通过后由 Apple 自动放行（AFTER_APPROVAL）。

- **2026-12-20 16:18–16:22（CST）1.2.0 / Build 5 已上传**：`MARKETING_VERSION = 1.2.0`、`CURRENT_PROJECT_VERSION = 5`（pbxproj 两处已改）；用合并后 `main`（`60744e2`，代码 `d1b85cd` 剑斗 SWORDPLAY + GAME MODE 菜单修复）执行 `npm run ios:sync`，`dist-ios` bundle `assets/index-3O_7Y0pu.js`（与 gh-pages 预览/itch 构建同一 bundle）；归档 `ios/App/build/BladeBark-1.2.0-b5.xcarchive`（Info.plist 1.2.0 / build 5）→ 导出 `ios/App/build/export-b5/App.ipa`（7.15 MB，Info.plist 1.2.0 / build 5，bundle 内 `public/assets/index-3O_7Y0pu.js` 与 dist-ios sha256 一致）；`xcrun altool --validate-app` VERIFY SUCCEEDED、`--upload-app` UPLOAD SUCCEEDED，**Delivery UUID `2e635e26-77e7-42d7-9fbd-4b2cbd9ccc46`**。由 @BBPublish负责人 取消 1.1.0 在审提交（Build 4）并改用 1.2.0 / Build 5 提审（What's New + 审核备注补剑斗模式说明）。
- **2026-12-20 23:20–23:25（CST）1.3.0 / Build 6 已上传（最终包，顶掉在审 1.2.0 Build 5）**：`MARKETING_VERSION = 1.3.0`、`CURRENT_PROJECT_VERSION = 6`（pbxproj 两处已改）；用 `main`（`ada05b2`，`projects/game` 代码树 = `828e072`：三模式难度+时长、剑斗 BOSS 血量档 + 不计时、硬直 450ms、受击回弹 25%、三模式暂停/继续、两键居中 25%/75%）执行 `npm run ios:sync`，`dist-ios` bundle `assets/index-DQ0Ys0uA.js`（sha256 `bdff5093…`，与 web/gh-pages 预览/itch 同一 JS）+ `assets/style-DpEOXhmN.css`（sha256 `6f7f1db0…`）；归档 `ios/App/build/BladeBark-1.3.0-b6.xcarchive`（Info.plist 1.3.0 / build 6）→ 导出 `ios/App/build/export-b6/App.ipa`（7,149,629 B，Info.plist 1.3.0 / build 6，ipa 内 `public/assets` 两个文件 sha256 与 dist-ios 一致）；`xcrun altool --validate-app` VERIFY SUCCEEDED、`--upload-app` UPLOAD SUCCEEDED，**Delivery UUID `0c77511e-2fb8-4c27-89c1-ba6d505b4dc3`**。由 @BBPublish负责人 取消 1.2.0 / Build 5 在审提交并改用 1.3.0 / Build 6 提审（What's New 补三模式难度+时长、剑斗 BOSS 血量档与不计时、硬直更紧凑、暂停/继续、两键居中）。

## 需要用户配合（无法代做）

1. **付费 App 协议、税务、银行收款**：App Store Connect → Business/Agreements, Tax, and Banking（OhMyOption 已有付费 App，需确认当前协议与收款资料持续生效）。
2. **中国大陆区合规**：中国区上架需要 APP 备案，游戏类还涉及版号/出版合规（按 Apple 中国区与主管部门当前要求）；个人开发者可能卡在此处，可先考虑海外区或调整发行区域。
3. **后续运营**：当前无内购、无订阅、无广告；如后续增加需另行配置。

- **2026-12-22 13:20–13:23（CST）1.3.1 / Build 7 已上传**：`MARKETING_VERSION = 1.3.1`、`CURRENT_PROJECT_VERSION = 7`（pbxproj 两处已改）；用 `main`（`4953410` + #33：三模式底部两键高度整体上移 80px CSS px，`src/style.css` `.pad` bottom `max(100px, safe+94)` / `.controls--swordplay .pad` `max(102px, safe+96)`）执行 `npm run ios:sync`，`dist-ios` assets `index-DQ0Ys0uA.js`（sha256 `bdff5093…`，与 Web 同 bundle）+ `style-BGam7XUX.css`（sha256 `ec52ec97…`）；归档 `ios/App/build/BladeBark-1.3.1-b7.xcarchive`（Info.plist 1.3.1 / 7）→ `xcodebuild -exportArchive`（ExportOptions 同 b6）导出 `ios/App/build/export-b7/App.ipa` 7,149,630 B（ipa 内 `public/assets` 两文件 sha256 与 dist-ios 一致）；`xcrun altool --validate-app` VERIFY SUCCEEDED、`--upload-app` UPLOAD SUCCEEDED，**Delivery UUID `e7f16c90-7872-488f-bf9f-c238ac2e53c1`**。交 @BBPublish负责人 建 1.3.1 版本并提审（含 2026-12-22 新 description/keywords）。
