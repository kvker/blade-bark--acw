# 执行摘要：判定全量（保留动作表现）

- 来源：智深 `#bladebark:0b41c18e` msg fc685b59（2026-12-19 01:50Z）。
- 调整：
  - `src/game/engine.ts` `isBlockingAt(t)`：`offset ∈ [0, total]` 整段举盾动作都算格挡（前摇/收招只是动画表现）；`pressShield` 后下一次 tick 即生效。
  - `src/game/engine.ts` 刺击：`PlayerThrustInternal` 新增 `swung`；每 tick 若 `playerThrust !== null && enemyState==='windup' && enemyAttack==='chop'` 且未 `resolved` → 立即抢攻成功（覆盖前摇/判定窗/收招整段）；未抢攻成功且到达 startup 才补发 `player_thrust_swing{counter:false}` 表现；竖劈命中帧前按下即抢攻。
  - `types.ts` 注释更新（PlayerShieldSnapshot.active 整段为 true；PlayerThrustSnapshot.active/resolved 语义）。
- 文案：`locales/en.json` ruleNote → "Tap Shield when the vampire winds up a thrust to block it. Tap Dagger when he winds up a cleave to counter."；`zh.json` → "刺击前摇时点按举盾格挡；竖劈前摇时点按匕首抢攻。"；`index.html` 兜底同步。
- 文档：README 玩法规则（判定全量）、举盾/刺击说明、狂暴判定、难度说明与表格（标注总动作时长与整段格挡）、配置表说明、单测 72；AGENTS 边界条目；PUBLISHING 更新记录加「判定全量调整」。
- 测试：engine.test.ts 更新/新增（整段举盾格挡、动作早于命中结束挡不住、命中前一刻点按可格挡、动作结束边界 0.64s 可/0.70s 不可、刺击按早仍在动作内可抢攻、动作完全结束后起手才刺空、压线命中前 0.01s 点刺击可抢攻）；difficulty.test.ts 行为测试按判定全量重写（instant/mid/recovery 均格挡、total+0.03 落败）；共 72 条全过（含 4 难度×3 seeds 狂暴自动玩家 120s 获胜）。
- 验证：typecheck、72 单测、`npm run e2e`（全部通过）、`npm run package:all`（9 zip）、`npm run e2e:platforms`、`( cd douyin && npm run build )` 通过；`npm run build` 后 gh-pages 部署 `c760fe9`；`npm run ios:sync` 重新同步 dist-ios。
- 通知：智深复测链接、BBPublish负责人 9 平台新 zip（以此版为准）、BB前端开发 support.html 措辞更新。
