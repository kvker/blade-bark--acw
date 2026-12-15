# Blade & Bark 门户文案与素材映射

> 游戏界面与所有门户文案统一使用英文（面向海外用户）。以下内容可直接粘贴到 YouTube Playables / Facebook Instant Games 门户。

## 基础信息

| 字段 | 内容 |
| --- | --- |
| Title | Blade & Bark |
| 中文名（内部用） | 刀盾狗 · 暗夜拼刀 |
| Tagline | Read the wind-up. Answer in kind. Survive the blood moon. |
| Genre / Category | Arcade / Action / Casual |
| Languages | English |
| Controls | Touch: hold Shield (right), tap Dagger (left). Keyboard: hold D / K / → / ↓ / Space to Shield, tap A / J / ← to Strike. |
| Platforms | Mobile web and desktop web (portrait and landscape responsive) |
| Price / IAP | Free, no in-app purchases |
| Accounts | None required |
| Ads | Yes — platform-provided ads (YouTube Playables ads on YouTube; Meta Audience Network on Facebook Instant Games) |
| Privacy Policy | https://kvker.github.io/daodun-dog-pages/privacy.html |
| Terms of Use | https://kvker.github.io/daodun-dog-pages/terms.html |
| Data Deletion Instructions | https://kvker.github.io/daodun-dog-pages/data-deletion.html |
| Contact | zweizhao@foxmail.com |
| Copyright | © 2026 Blade & Bark |

## 描述文案

### 一句话（约 80 字符）

> Read the wind-up, block the thrust, counter the cleave — survive 30 seconds.

### 短描述（约 100 词）

> Under a blood moon, a vampire lord draws his crimson sword. You are a lone corgi knight with a wooden shield and a diamond dagger. Blade & Bark is a lightning-fast 3D reaction duel: read the wind-up, hold your shield against his thrust, tap your dagger to counter his cleave, and survive 30 seconds. One hit ends it all. Pick your difficulty — Easy, Normal, Hard or Hell — and chase your personal best.

### 长描述（约 250 词）

> Under a blood moon, a vampire lord draws his crimson sword. You are a lone corgi knight with a wooden shield and a diamond dagger. Blade & Bark is a lightning-fast 3D reaction duel where every telegraph is your only warning — and one hit ends the night.
>
> The vampire has two attacks. When he coils low and points at you, he is about to THRUST: hold Shield to block it. When he raises his blade overhead and gathers blood-red energy, he is about to CLEAVE: tap Dagger during the wind-up to counter and stagger him. Mistime either answer and the vigil is over.
>
> Survive 30 seconds to win the round. Four difficulties — Easy, Normal, Hard and Hell — change only how fast the enemy winds up and recovers, so you can learn the rhythm or push your reflexes to the limit. Your personal best (blocks, counters and survival time) is saved per difficulty.
>
> Play in portrait or landscape, with touch or keyboard. No account, no downloads, no purchases — just you, the shield, the dagger and the moon.

### 玩法说明 / How to Play

1. Hold **Shield** when the vampire lunges for a **Thrust**.
2. Tap **Dagger** during a raised overhead **Cleave** wind-up to counter.
3. Survive 30 seconds. One hit ends the round.
4. Choose Easy, Normal, Hard or Hell on the title screen. Default is Normal.

## 标签 / Keywords

reaction, timing, arcade, boss fight, quick play, 3D, vampire, corgi, one hit, 30 seconds, casual, skill, mobile, twin buttons

## 年龄分级 / 内容问卷草稿（IARC）

| 问题 | 建议回答 |
| --- | --- |
| Violence | Mild cartoon/fantasy sword play; characters are stylized 3D animals/vampire; no blood or gore |
| Sex / nudity | None |
| Language | None |
| Alcohol / drugs / tobacco | None |
| Gambling / simulated gambling | None |
| User-generated content / chat | None |
| Location sharing / personal info sharing | None |
| Digital purchases | None |
| Ads | Yes — platform-delivered ads |
| Expected rating | Likely Everyone / PEGI 7 (以 IARC 实际问卷结果为准) |
| IARC contact email | zweizhao@foxmail.com |

## 数据与隐私申报草稿

| 问题 | 回答 |
| --- | --- |
| Does the game require an account? | No |
| Do you collect personal information? | No (developer side); local gameplay preferences only |
| Third-party advertising? | Yes — YouTube Playables ads / Meta Audience Network |
| In-app purchases? | No |
| Analytics SDK? | No (only platform SDK required by the host) |
| Privacy policy URL | https://kvker.github.io/daodun-dog-pages/privacy.html |
| Terms URL | https://kvker.github.io/daodun-dog-pages/terms.html |

## 素材文件映射

| 用途 | 文件 | 规格 |
| --- | --- | --- |
| App 图标（主） | `store/icon-1024.png` | 1024×1024 PNG（AI 主视觉，gpt-image-2） |
| App 图标（小） | `store/icon-512.png`、`store/icon-256.png` | 512×512 / 256×256 |
| 主视觉横版 | `store/keyart-16x9.png` | 1920×1080 |
| 主视觉竖版 | `store/keyart-9x16.png` | 1080×1920 |
| 游戏实机封面 16:9 | `store/cover-16x9.png` | 1920×1080（真实游戏画面） |
| 游戏实机封面 9:16 | `store/cover-9x16.png` | 1080×1920 |
| 游戏实机封面 1:1 | `store/cover-1x1.png` | 1080×1080 |
| 实机截图 · 竖劈前摇 | `store/gameplay-chop-16x9.png` | 1920×1080 |
| 实机截图 · 胜利结算 | `store/gameplay-victory-16x9.png` | 1920×1080 |
| 实机截图 · 失败结算 | `store/gameplay-defeat-16x9.png` | 1920×1080 |
| 实机截图 · 格挡 | `store/gameplay-block-9x16.png` | 1080×1920 |
| 实机截图 · 抢攻 | `store/gameplay-counter-9x16.png` | 1080×1920 |
| 实机截图 · 胜利结算（竖） | `store/gameplay-victory-9x16.png` | 1080×1920 |
| 实机截图 · 失败结算（竖） | `store/gameplay-defeat-9x16.png` | 1080×1920 |
| 社交分享图 | `store/og-1200x630.png` | 1200×630 |
| AI 原图（留档） | `store/raw/` | 生成原图，可用于二次裁切 |

> 素材生成脚本：`scripts/store-shots.mjs`（真实运行游戏截屏，需先 `npm run build` 与 `npm run preview`）；`scripts/generate-art.mjs`（gpt-image-2 生成图标与主视觉，读取 `OPENAI_BASE_URL` / `OPENAI_API_KEY`）。

---

# CrazyGames / Poki / itch.io 提交资料

## CrazyGames

| 字段 | 内容 |
| --- | --- |
| Title | Blade & Bark |
| Category | Action / Arcade |
| Tags | reaction, timing, arcade, boss fight, quick play, 3D, vampire, corgi, one-hit |
| Short description | Read the wind-up, block the thrust, counter the cleave — survive 30 seconds. |
| Long description | 使用上方「长描述」文案（英文） |
| Controls | Hold Shield (right button / D, K, →, ↓, Space) to block a thrust; tap Dagger (left button / A, J, ←) during a cleave wind-up to counter; survive 30 seconds. |
| Languages | English |
| Monetization | CrazyGames SDK video ads (midgame); Basic Launch 期间由平台关闭广告 |
| Privacy Policy | https://kvker.github.io/daodun-dog-pages/privacy.html |

- 封面（必须 3 张，仅游戏标题文字，无边框/商店图标/模糊）：
  - `store/crazygames-cover-1920x1080.png`（1920×1080）
  - `store/crazygames-cover-800x1200.png`（800×1200）
  - `store/crazygames-cover-800x800.png`（800×800）
- 预览视频（15–20 秒、无音轨、≤50MB、以静态封面开场）：
  - `store/crazygames-preview-16x9.mp4`（1920×1080）
  - `store/crazygames-preview-2x3.mp4`（1080×1620）
- 构建包：`release/daodun-dog-crazygames.zip`（CrazyGames SDK v3 在游戏代码前；含 `gameplayStart/Stop`、`loadingStop`、`muteAudio` 设置监听、`ad.requestAd('midgame')`；Basic Launch 广告会被 SDK 禁用并静默降级）

## Poki

| 字段 | 内容 |
| --- | --- |
| Title | Blade & Bark |
| Description | 使用上方「短描述」或「长描述」 |
| Engine | Three.js / custom TypeScript |
| Company / studio | 乌斑兔工作室（可在表单填写 Zweizhao / Wubantu Studio） |
| Based in | China |
| Registered company | Yes（杭州市滨江区乌斑兔软件设计工作室） |
| Team size | Just me |
| Platforms released before | This is our first game（如适用） |
| Controls / languages | 同上（English） |
| Privacy Policy | https://kvker.github.io/daodun-dog-pages/privacy.html |

- 方形缩略图（≥628×628、无文字、无边框、全出血）：`store/poki-thumbnail-1024.png`（1024×1024）；动画缩略图在 Global Release 前补充。
- 构建包：`release/daodun-dog-poki.zip`（Poki SDK v2 在 head；`PokiSDK.init()`、`gameLoadingFinished()`、`gameplayStart/Stop` 去重、重开/再进对局前 `commercialBreak()`）
- 提交入口：<https://developers.poki.com/guide/share> 或 Poki for Developers；上传前用 Poki Inspector 检查。

## itch.io

| 字段 | 内容 |
| --- | --- |
| Project kind | HTML（浏览器内游玩） |
| Title | Blade & Bark |
| Short description | Read the wind-up, block the thrust, counter the cleave — survive 30 seconds. |
| Genre / tags | Action, Arcade, Reaction, Timing, 3D, Vampire, Corgi, One-hit, Casual |
| Pricing | Free（可选 pay-what-you-want） |
| Visibility | Draft → 上传完成后公开 |
| Controls | Touch: hold Shield / tap Dagger; Keyboard: D/K/→/↓/Space shield, A/J/← strike |
| Languages | English |
| AI disclosure | 封面/图标/主视觉使用 AI（gpt-image-2）生成；游戏内模型、贴图、音效与代码为程序化原创；按 itch 表单如实选择 |
| Privacy Policy | https://kvker.github.io/daodun-dog-pages/privacy.html |

- 构建：`dist-itch/` 或 `release/daodun-dog-itch.zip`（不加载任何平台 SDK；zip 根目录 `index.html` + `assets/`）
- 页面设置：Kind = **HTML**；上传后在 Edit game 里勾选 **This file will be played in the browser**；Embed options 推荐 1280×720 或 960×540，开启自动缩放/mobile friendly（如页面提供）。
- 上传命令（butler）：`butler push dist-itch zweizhao/<页面slug>:html5 --userversion 1.0.0`


## TapTap H5

- 页面/提交资料见 `store/taptap/listing-zh.md`（中文简介、操作说明、素材映射）。
- H5 上传包：`release/daodun-dog-taptap.zip`（根目录唯一 `blade-and-bark/` 文件夹）。
- TapTap 目前因预审提示截图全英文，需要简体中文界面截图；游戏内仍有英文文案，需确认是否补中文 UI。


## Y8

| 字段 | 内容 |
| --- | --- |
| Title | Blade & Bark |
| Description | 使用上方短描述 / 长描述（英文） |
| Instructions | Hold Shield (right button / D, K, ArrowRight, ArrowDown, Space) to block a thrust. Tap Dagger (left button / A, J, ArrowLeft) during a cleave wind-up to counter. Survive 30 seconds — one hit ends the round. |
| Platforms | Desktop + Mobile（Android & iOS） |
| AI Declaration | 勾选：The game was developed with AI assistance；The game uses AI-generated graphics, music or other assets |
| 媒体 | `store/y8/standard-1..3.png`（760×570）、`widescreen-1..3.png`（1280×720）、`promo-landscape.png`（1920×1080）、`promo-portrait.png`（1080×1920）、`promo-gamecard.png`（760×570）、`gameplay-16x9.mp4`（1280×720，17.4 秒连续实机，无音轨） |
| 构建包 | `release/daodun-dog-y8.zip` |
| 门户 | https://developer.y8.com/games/blade_bark/edit |
| 状态 | In review（2026-12-15 提交，Build 001 / v1.0.0，最长约 10 天） |


## GameMonetize

| 字段 | 内容 |
| --- | --- |
| Name | Blade & Bark |
| Game ID | `he9vo59r0wtf8bxapnj5u47h7fcpovn5`（站点 id `97100`） |
| Categories | 3D / Action / Arcade |
| Tags | 1 Player / 3D / Action / Arcade / Casual / Skill / Sword / Timing / Vampire |
| 描述 / Controls | 使用上方短描述与操作说明（英文） |
| 图片 | `store/gamemonetize/image-512x384.jpg`、`image-512x512.jpg`、`image-512x340.jpg` |
| 构建包 | `release/daodun-dog-gamemonetize.zip` |
| 状态 | 已发布上线（2026-12-15）；已接入 SDK 广告 `showBanner()` |


## App Store（iOS）

| 字段 | 内容 |
| --- | --- |
| App Name | Blade & Bark |
| Subtitle | A Duel Under the Blood Moon（≤30 字符） |
| Bundle ID | `cn.wubantu.gamebladebark` |
| Price | **¥3.00**（中国区，一次性付费；无广告、无内购） |
| Category | Games > Action（次分类 Games > Arcade） |
| Age Rating | 轻度卡通幻想剑斗、无血腥；按 App Store 问卷通常 9+（以实际问卷为准） |
| Privacy | Data Not Collected（不收集数据，无广告/分析/登录） |
| Privacy Policy | https://kvker.github.io/daodun-dog-pages/privacy.html |
| Support URL | https://kvker.github.io/daodun-dog-pages/support.html |
| Promotional Text | Read the wind-up, hold the shield, tap the dagger — survive the blood moon. |
| Description | 使用上方英文长描述；可补充「Paid app: fully offline, no ads, no third-party SDKs, no account.」 |
| Keywords | reaction,duel,vampire,corgi,3d,arcade,timing,boss,quick play,offline |
| Screenshots | `store/appstore/ios-01-menu.png` ~ `ios-05-victory.png`（1320×2868，6.9 寸）；`ios-duo-01-menu.png` ~ `ios-duo-05-victory.png`（2007×2853，iPhone Duo 内屏） |
| App Icon | `store/appstore/icon-1024.png` |
| 状态 | 已提交 App Store 审核：App ID `6847671685`，Build 1 VALID，含 iPhone Duo 截图，**WAITING_FOR_REVIEW**（2026-12-15T15:43:07Z） |
