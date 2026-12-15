# 发布准备（YouTube Playables + Facebook Instant Games）

## 目标
为 Blade & Bark 准备可提交的 YouTube Playables 与 Facebook Instant Games 版本、广告变现接入、门户素材、隐私政策/条款页面，以及登记门户公开信息的 jsonc。

## 范围
- 平台适配层：YouTube Playables 与 Facebook Instant Games 分构建，互不加载对方 SDK；网页兜底可本地运行。
- 广告变现：YouTube Playables 官方 `ytgame.ads` 插屏；Facebook Instant Games 通过 Audience Network placement 接插屏；失败静默降级。
- 物料：图标、封面、实机截图、商店文案与门户提交清单（使用实际游戏截图 + gpt-image-2 生成图标/主视觉）。
- 隐私页：静态站点（隐私政策、条款、首页），可部署到 GitHub Pages。
- 门户配置：`my-ai-config/aksk/daodun-dog.jsonc` 记录公开信息与非机密 ID。

## 不在范围
- Poki / itch / CrazyGames / Yandex 适配与提交包。
- 需要用户账号登录的后台上传/审核提交操作（只能由用户配合完成）。

## 完成标准
- [ ] AC-1: 游戏支持按平台构建 YouTube 与 Facebook 两个独立包；YouTube 包含 Playables SDK 且先于游戏代码，Facebook 包含 `fbinstant.8.0.js` 与根目录 `fbapp-config.json`，且各自不加载对方 SDK。
- [ ] AC-2: 两种平台均接入插屏广告调用（YouTube `ytgame.ads.requestInterstitialAd`，Facebook `getInterstitialAdAsync`+load+show），带频率控制与失败静默降级；无广告 ID 或非平台环境不影响正常游戏。
- [ ] AC-3: 现有单测、类型检查、构建全部通过，并新增平台/广告相关校验；新产物 `release/` 下两个 zip 通过静态检查。
- [ ] AC-4: `store/` 产出并校验完整门户素材：图标（1024）、16:9 与 9:16 封面/截图、宣传文案清单；视觉素材与游戏真实风格一致。
- [ ] AC-5: 生成 GitHub Pages 静态隐私/条款站点，含隐私政策、条款、首页，路径相对，可本地预览并通过链接检查。
- [ ] AC-6: `my-ai-config/aksk/daodun-dog.jsonc` 记录门户与公开配置（空值标明待填），并同步该仓库文档后提交；不写入任何密钥。

## 约束与开放问题
- 微信扫码登录 YouTube Playables、Meta 后台创建应用/广告位/上传、GitHub 新建公开仓库可能需要用户配合。
- 不得把 App Secret / Token 写入仓库或聊天记录。
