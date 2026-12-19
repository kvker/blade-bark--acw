# 执行摘要 — TapTap H5 激励视频广告接入

> 时间：2026-12-16 16:05Z – 16:35Z（CST 2026-12-17 00:05 – 00:35）

## 1. 开通路径与真实状态（AC-1）

- CLI 已登录（`taptap-cli auth status`: Bearer 有效，developer `259753` 污斑兔 / app `1165451` Blade & Bark，`package_type: h5`，`mini_app_enabled: true`，`miniapp_id: tapmczcivca9gdqjfc`，线上版本 `V-20261215`）。
- `taptap-cli game-service ad-config get --dev-id 259753 --app-id 1165451` → `status: inactive`、`status_reason: NOT_ENABLED`、`ad_spaces: []`、`activation_url: https://developer.taptap.cn/forge/259753/app/1165451/operation/ad-monetization`。
- `taptap-cli development integrate ads --check --dev-id 259753 --app-id 1165451` → `can_generate_code: false`，`remediation.reason: advertising is not activated for this app`。
- 官方文档结论（H5 引擎适配 / 广告变现 / IAA 广告变现 / Dirichlet 广告联盟介绍）：
  - H5 小游戏在 TapTap 开发者中心自助开通**激励视频**；H5 / UrhoX 无需 `adUnitId`，代码中直接 `tap.createRewardedVideoAd({ orientation })`；
  - H5 **仅支持激励视频**，Banner / 插屏 / 原生模板暂不支持；
  - Dirichlet 聚合是 TapTap 小游戏广告变现的后端；H5 无需单独去 Dirichlet 媒体平台开户/建广告位；
  - TapADN SDK 是 Android/iOS 原生 SDK，不适用于 H5 页面。
- 开发者后台「广告变现」页（ego-browser 实测）显示服务状态「待签约」、开通准备 3 项待完成，3 项均需开发者本人操作：
  1. **收款信息**（未完成）：弹窗要求 财务主体信息 + 收款人姓名、联系地址、开户银行、银行账号、银行行号、联系电话（个人收款信息，需本人填写并审核）；
  2. **激励计划**（未签约）：弹出《激励计划协议》全文与「我已阅读并同意以上协议正文」勾选 + 确认签约（合同需本人同意）；
  3. **小游戏备案**（未通过）：提示「当前认证中缺失【身份证有效期】等资料，请先补充相关信息」，再选择备案游戏包（下拉含 `H5 游戏 · V 834515 · 当前包`、`H5 游戏 · V 834357`），保存草稿/提交备案。
  - 三项完成后才能「开通广告变现」。

## 2. 代码接入（AC-2）

- 新增 `projects/game/src/platform/taptap.ts`：
  - `isTapTapContainer()` / `canShowTapTapRewarded()`：探测宿主注入的 `tap` 对象与 `createRewardedVideoAd`；
  - `showTapTapRewardedVideo({ orientation })`：全局单例 `tap.createRewardedVideoAd({ orientation })`（不传 `adUnitId`），首次 `show()` 失败时 `load()` 后重试一次；仅 `onClose` 的 `isEnded === true` 返回 true；`onError` / 异常 / 超时（默认 90s）返回 false；`parseTapAdErrorCode` 兼容 Android/PC 数字 `errCode`/`errno` 与 iOS 字符串。
- 构建链：`GAME_PLATFORM=taptap` 成为独立构建目标（`vite.config.ts`、`scripts/build-platform.mjs`、`src/platform/adapter.ts`、`src/vite-env.d.ts`），不再映射为 `web`；不注入任何外链 SDK（TapTap 宿主自动注入 `tap`）；默认语言仍为 `zh`。
- 适配层：`canShowRewardedAd()` / `showRewardedAd()` 新增 `taptap` 分支；`isPlatformHostEnv()` 保持 false，沿用 visibilitychange/blur 本地暂停回退。
- 激励场景：失败结算页新增「观看视频复活」按钮（`index.html` `#btn-revive`、`src/main.ts` `requestRevive()`、`src/game/engine.ts` `reviveFromDefeat()`）：
  - 仅失败结算且 `canShowRewardedAd()` 且本局未复活过时显示；胜利/其他平台/普通浏览器自动隐藏；
  - 点击后进入 adFreeze（冻结引擎/输入/音效）并调用 `showRewardedAd('revive')`；完整观看后 `reviveFromDefeat()` 保留已坚持时间与得分继续本局，重置画面与 HUD；中途关闭/失败留在结算页并提示「看完完整视频才能复活哦」，按钮恢复可重试；
  - 单局只允许复活一次（`revivedThisRound`），新一局重置。
- 文案：`locales/en.json` 与 `locales/zh.json` 新增 `reviveAd` / `reviveAdLoading` / `reviveFailed` / `reviveSuccess`（键一致，共 72 键）。

## 3. 测试与回归（AC-3）

- `npm run typecheck`：通过。
- `npm test`：6 个测试文件 46 条通过（新增引擎复活 2 条 + `src/platform/taptap.test.ts` 5 条：错误码兼容、非 TapTap 宿主降级、无 adUnitId/横屏 orientation/仅 isEnded 发奖、show 失败 load 重试与 load 失败、广告报错不阻塞后续请求）。
- `npm run package:all`：8 个平台全部构建打包成功（`release/daodun-dog-taptap.zip` 177.9 KiB，`blade-and-bark/` 结构，dist 685.5 KiB）。
- `npm run e2e:platforms`：全部通过；TapTap 新增两段：
  - 无 `tap` 宿主：`platform: taptap`、`adsConfigured: false`、`rewardedConfigured: false`，结算不显示复活按钮；
  - mock `tap` 宿主：失败结算显示「观看视频复活」→ 展示期间冻结 → 中途关闭不发奖并提示可重试 → 完整观看后复活继续本局（保留时间/得分，HUD/操作恢复）→ 单例仅创建一次且无 `adUnitId`/横屏 `landscape` → 同一局再次落败不再显示按钮 → 新一局重新提供。

## 4. 文档（AC-4）

- 已更新 `projects/game/PUBLISHING.md`（TapTap 状态行 + 「TapTap H5 广告变现（激励视频，进行中）」章节：官方路径、真实状态、3 项待办、代码接入、测试、后续提审流程）。
- 已更新 `projects/game/README.md`（TapTap H5 广告说明、目录结构、测试数 46、已知限制）与 `projects/game/AGENTS.md`（广告策略补充 TapTap 激励视频）。

## 5. 汇报与阻塞（AC-5）

- 已在 Raft 任务 `dm:@H5游戏运营:#2` 回复进度与结论；H5游戏运营确认将 3 项待办转给智深/赵越去后台办理，办好后在该任务通知继续打包提审。
- **阻塞**：TapTap 后台 3 项（收款信息、激励计划签约、小游戏备案）均需开发者本人操作，Agent 无法代办；当前 `ad-config` 为 inactive，不能生成/验证正式广告位和提交新版本提审。
- **待开通后执行**：`taptap-cli game-service ad-config get` 确认 `active` → `upload-h5-package --screen-orientation 0` 上传当前 `release/daodun-dog-taptap.zip` → 提审新版本 → 真机验证激励视频。

## 4. 上传与提审（2026-12-18 已完成）

- 触发：`@H5游戏运营` 通知「TapTap 广告变现已开通」，要求上传接好激励视频的新包并提交版本审核（注意选新包而非旧包 834515）。
- 开通确认：`taptap-cli auth status` Bearer 有效；`taptap-cli game-service ad-config get --dev-id 259753 --app-id 1165451` → `status: active`，`ad_spaces`: `1065044`（横屏，`selected_space_id`）/ `1065042`（竖屏）。
- 商店背景：小游戏备案曾因游戏名全英文被驳回，改中文名「刀盾狗 · 暗夜拼刀」后 2026-12-17 审核通过并上线 `V-20261217`，重新备案（同一 H5 包 834515）通过（filing 43074），运营方点击「开通广告变现」并签署《创意工坊内容运营协议》。
- 重新打包：`npm run package:taptap` → `release/daodun-dog-taptap.zip`（177.9 KiB / 182170 字节，`blade-and-bark/` 结构；`dist-taptap/assets/index-vdJLrYi_.js` 含 `createRewardedVideoAd`，`index.html` 含 `#btn-revive`，`i18n.json` 含 `reviveAd*` 键）。
- 上传：`taptap-cli upload-h5-package release/daodun-dog-taptap.zip --dev-id 259753 --app-id 1165451 --screen-orientation 0 --idempotency-key daodun-taptap-ad-revive-20261218 --yes` → 新 H5 包 **877277**（h5PackageId 328622，artifactId 375770，archive_preflight 无 violations/warnings，entrypoint `blade-and-bark/index.html`）。
- 绑定主包位：`list-packages` 读取 `package_slots.main.expected = {h5_version_id: 834515, kind: h5}` → `select-package` dry-run → `--yes`：`{"package_id":"877277","revision":1518258,"status":"updated","version_id":"1518258"}`；读回 `current_bindings = [{package_id:"877277", revision:1518258, slot:"main"}]`。
- 版本：复用后台自动保存的草稿 `V-20261218`（version_id `1518258`）；`+readiness` 显示 lifecycle draft、release.kind immediate（沿用草稿）、隐私声明 approved（no_processing）、资质 required 项均已 approved。
- 预检：`prepare-review-snapshot` → `version_id 1518258, revision 1518258, changes [], warnings []`；`precheck-review` → `blockers: [], preaudit_status: passed, warnings: []`。
- 提审：`submit-review --idempotency-key submit-taptap-revive-1518258 --yes`（沿用草稿「立即上线」）→ `audit_id 1518258, version_id 1518258, status reviewing`；`list-versions` 读回 `V-20261218` `last_event: review_submitted / status: reviewing（审核中）`；线上仍为 `V-20261217`。
- 分发状态（readiness 读回，本次未调整）：Android 发布状态「正式上线」（4）、iOS 发布状态「正式上线」（0）。
- 后续：`@H5游戏运营` 接手跟进审核结果（任务 #2 assign 回 H5游戏运营）；通过后按立即上线发布，需要我配合真机验证激励视频时再继续。

## 5. 审核通过并上线（2026-12-18 14:00Z）

- `@H5游戏运营` 在任务 `dm:@H5游戏运营:#2` 回报：`list-versions` 读回 `V-20261218` = **已上线**（提交 10:00Z，审核约 4 小时）；`get-mini-app-info` 显示线上版本 `V-20261218`（version_id `1518258`）、H5 包 `877277`（含 TapTap 激励视频 + 复活按钮）、商店名「刀盾狗 · 暗夜拼刀」。
- 本次 TapTap 广告变现接入全链路（收款信息 / 激励计划签约 / 小游戏备案 filing 43074 / 开通广告变现 `ad-config active` / 新包 877277 / 提审过审 / 自动上线）完成；任务 #2 由 H5游戏运营 关闭 Done。
- 文档已同步：`projects/game/PUBLISHING.md` 平台状态与 TapTap 章节更新为已上线 `V-20261218`。
- 剩余：无阻塞；需要真机验证激励视频加载/发奖/中途关闭不阻塞时，按线上包 `877277` / 版本 `V-20261218` 验证并观察广告数据与结算。
