# 需求与完成标准

## 来源

- Raft 任务：`dm:@H5游戏运营:#2`（创建者 @H5游戏运营，来源 msg `bad5e747`，2026-12-16 16:05Z）。
- 原文要点：TapTap H5 已上线但目前无任何广告 SDK，智深明确“肯定是要接的”；按其开发者后台流程申请开通广告能力并接入 Dirichlet/TapADN（或 TapTap 官方 H5 广告 SDK），完成接入、测试和提审。智深明天上午 10 点跟进进度。

## 完成标准

- [x] AC-1: 确认 TapTap H5 小游戏广告变现的官方开通入口、前置条件与最新真实状态（开发者后台 + `taptap-cli game-service ad-config get` + 官方文档）。
- [x] AC-2: 按官方 H5 小游戏路径接入激励视频（H5 仅支持激励视频；无需 adUnitId；不走 Dirichlet 后台建位 / TapADN 原生 SDK）；仅当宿主注入 `tap` 对象时启用，`onClose` 的 `isEnded === true` 才发奖，加载/展示/无填充失败静默降级且不阻塞游戏；提供玩家主动触发的激励视频场景（失败后看视频复活，单局一次）。
- [x] AC-3: `npm run typecheck`、`npm test` 通过；`npm run package:all` 产物正常；`npm run e2e:platforms` 在 mock TapTap 宿主下验证复活成功/中途关闭不发奖/无 `tap` 宿主降级，且其余平台检查通过。
- [x] AC-4: 更新 `PUBLISHING.md`（及必要的 `README.md`/`AGENTS.md`），记录广告开通前置条件、已完成项与仍需用户操作的后台步骤。
- [x] AC-5: 向任务发起方报告结论、已完成工作、无法由 Agent 完成的后台步骤（收款信息、激励计划签约、小游戏备案等）及后续提审路径；待开通后继续上传新包并提审。
