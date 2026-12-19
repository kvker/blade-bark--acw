# Discord Activities 广告与付费变现评估

> 评估时间：2026-12-16 16:05–16:20Z（CST 2026-12-17 00:05–00:20）
> 对象：Blade & Bark（Discord App ID `1582643500682453159`，Team `Wubantu Studio` id `1582651463996285019`）

## 结论

**不是遗漏。** Discord Activities 目前没有可接入的官方广告 SDK 或广告位（没有类似 Poki/CrazyGames 的插屏/激励视频广告 API）；唯一官方原生变现是 **Premium Apps 应用内购买（IAP）**——用户/服务器订阅、耐用/消耗品一次性购买。但 Premium Apps 的收款（Payouts）目前仅对**美国、欧盟、英国**的团队开放，我们团队所在地区（中国大陆）不在可选范围，因此**当前不能开启任何官方变现**。

建议：**现在不投入接入开发**，不改现有 GitHub Pages 构建；保留后续路径，等 Discord 放开地区或团队具备美/英/欧主体时再按官方 IAP 接入。不建议私自接入第三方广告联盟。

## 1. 官方支持哪些变现

| 方式 | 是否有 | 说明 |
| --- | --- | --- |
| 平台广告 SDK / 广告位（插屏、激励视频、Banner） | ❌ 无 | 官方文档的 Activities 能力中没有广告 API；Embedded App SDK 只提供身份、参与者、频道、IAP 等能力。 |
| Premium Apps IAP：订阅 | ✅ 官方支持 | 用户订阅 / 服务器（Guild）订阅。 |
| Premium Apps IAP：一次性购买 | ✅ 官方支持 | Durable（永久解锁）与 Consumable（消耗品）。 |
| 第三方广告联盟（AdSense / Unity Ads 等） | ⚠️ 无官方接入路径 | 见第 2 节。 |
| Discord 自有广告（Quests / Ads Manager） | ❌ 不是开发者收入分成 | 这是 Discord 向广告主售卖投放的产品，开发者不能靠它给 Activity 变现。 |

IAP 接入方式（Embedded App SDK）：
- 后台创建 SKU，选择发布到 Store + API 或 API Only；
- 客户端用 `getSkus()` 拉取商品与价格、`startPurchase(skuId)` 拉起 Discord 内购买弹窗、`getEntitlements()` 查询权益、`subscribe('ENTITLEMENT_CREATE', ...)` 监听购买完成；
- 服务端以 Discord HTTP API（Entitlements / Subscriptions）为准校验权益；
- 费率：Growth 档 15%（团队累计用户付款 100 万美元以内），之后 Standard 档 30%，另加桌面/浏览器 6% 支付处理费及适用交易费；首次满 $100 进入审核后开始结算。

## 2. 政策与技术要求（第三方广告为什么不可行）

1. **Ads Policy 覆盖 Activities 内广告**：Discord Ads Policy 原文写明 "applies to all native and third party ads on Discord including ads in Activities"。这表示第三方广告并非被一句“禁止”完全封死，但也意味着必须符合广告内容审核、落地页、奖励等要求，且没有任何官方审核/接入通道给独立开发者。
2. **Developer Policy 限制用户数据**：Discord Developer Policy / Developer Terms 禁止将 End User Data 披露给广告网络、数据经纪商或其他广告/变现相关服务，也不能用于营销或广告定向。任何靠 Discord 身份/参与者数据做广告定向的方案都会违规。
3. **技术限制**：Activities 运行在 `discordsays.com` 代理的 iframe 中，受严格 CSP 限制；外部域名必须通过 URL 映射走代理，第三方广告脚本/像素/竞价请求很难正常工作，且会给已通过验证的应用带来合规与下架风险。
4. **官方文档没有“开发者自助投放广告”或广告收益分成**。

## 3. 我们 App 的后台实测（2026-12-16 16:05Z）

- 应用与团队：已验证（Stripe Identity 通过）、已开启 Discovery，属于 Team `Wubantu Studio`，满足货币化清单的大部分条件。
- 开发者后台 → 高级 APP → 开始（`/skus`）准入清单最后一项：
  > 您需在符合条件的国家或地区完成支付设置并配置有效付款方式
- 点开「设置支付方式」→ Stripe 支付设置（`/developers/teams/1582651463996285019/payout-settings`）→ 完善个人资料「国家/地区」下拉，共 30 个选项：
  - 欧盟 27 国：Austria, Belgium, Bulgaria, Croatia, Cyprus, Czech Republic, Denmark, Estonia, Finland, France, Germany, Greece, Hungary, Ireland, Italy, Latvia, Lithuania, Luxembourg, Malta, Netherlands, Poland, Portugal, Romania, Slovakia, Slovenia, Spain, Sweden
  - 另加 United Kingdom、United States
  - **没有 China / 中国大陆**
- 官方 Enabling Monetization 文档同样注明：美国、欧盟、英国以外的团队暂不可用 Premium Apps（"Premium Apps is not currently available outside of these regions"）。

## 4. 方案与触发条件

- **当前（2026-12）**：保持现状，不接广告、不改包；GitHub Pages 版本继续作为免费 Activity 上架。
- **未来触发条件（满足任一再评估）**：
  1. Discord 将 Premium Apps Payouts 开放到中国或更多地区；
  2. 团队具备美国/欧盟/英国主体与对应 Stripe 收款账户；
  3. Discord 官方推出 Activities 广告 SDK/广告计划。
- **届时接入路线**：后台开启 Monetization → 创建 SKU → 游戏内商店（`getSkus` / `startPurchase`）→ 服务端校验 Entitlements → 设计可付费内容（如一次性解锁的难度/皮肤包或订阅）。我们目前是纯单机小体量游戏，建议只做一次性解锁，不做订阅。
- **不建议**：在 iframe 中硬嵌第三方广告脚本或绕过 URL 映射（违反数据条款、CSP 阻断、可能被撤下 Discovery）。

## 参考

- Discord Developer Docs — Premium Apps & Activities: <https://docs.discord.com/developers/platform/app-monetization.md>
- Discord Developer Docs — Enabling Monetization（含资格清单与地区说明）: <https://docs.discord.com/developers/monetization/enabling-monetization.md>
- Discord Developer Docs — Implementing IAP for Activities: <https://discord.com/developers/docs/monetization/implementing-iap-for-activities>
- Discord Ads Policy: <https://support.discord.com/hc/en-us/articles/25516720403223-Ads-Policy>
- Discord Developer Terms of Service / Developer Policy（End User Data 不得提供给广告网络/数据经纪）: <https://support-dev.discord.com/hc/en-us/articles/8563934450327-Discord-Developer-Terms-of-Service>
- 后台实测路径：`https://discord.com/developers/applications/1582643500682453159/skus`、`https://discord.com/developers/teams/1582651463996285019/payout-settings`
