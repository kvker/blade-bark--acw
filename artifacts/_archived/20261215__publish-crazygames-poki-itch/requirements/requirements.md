# CrazyGames / Poki / itch.io 发布准备

## 目标
在已有 YouTube Playables 与 Facebook Instant Games 构建基础上，新增 CrazyGames、Poki、itch.io 三平台适配、可提交构建包、平台专属素材与提交文案；能通过本机凭据/API 自动上传的直接上传，缺凭据的列出最小索取清单。

## 范围
- CrazyGames：SDK 接入、独立构建与 zip、三尺寸封面与预览视频（如可行）、提交文案。
- Poki：SDK 接入（含 gameplayStart/Stop、commercialBreak、gameLoadingFinished）、独立构建与 zip、方形缩略图、提交资料。
- itch.io：无 SDK 的通用网页构建（不加载任何平台 SDK）、zip、butler 上传（使用本机现有凭据或 jsonc 中凭据）。
- 凭据审计：检查 my-ai-config/aksk 与本机凭据；需要用户提供的最小 key 清单写入 jsonc 占位字段。
- 文档：更新 PUBLISHING.md / README / store/listing.md。

## 不在范围
- 需要用户账号登录后才能完成的平台审核/发布确认，如无法自动登录则给出最小操作步骤。

## 完成标准
- [ ] AC-1: 三平台密钥/登录态审计完成：明确现有可用凭据与缺失项，不泄露密钥；把可用的新凭据/公开配置写入 my-ai-config 并提交。
- [ ] AC-2: 新增 CrazyGames、Poki、itch 平台构建与打包脚本/包，产物通过静态校验（itch 包不含任何平台 SDK；CrazyGames/Poki 含各自 SDK 且不含其他平台 SDK）。
- [ ] AC-3: CrazyGames 与 Poki 的 SDK 生命周期、游戏事件与广告调用正确接入，失败可静默降级；现有 YouTube/Facebook 构建与测试不回归，新增适配 mock 测试通过。
- [ ] AC-4: 产出三平台所需素材（CrazyGames 1920×1080 / 800×1200 / 800×800 封面、Poki ≥628×628 无文字方形缩略图、通用截图/图标）并校验尺寸；更新三平台英文提交文案。
- [ ] AC-5: 对已有凭据的平台执行实际上传（itch 使用 butler/API），成功记录版本；缺凭据的平台给出明确到字段的索取清单与操作步骤。
- [ ] AC-6: 文档同步并完成 Review。
