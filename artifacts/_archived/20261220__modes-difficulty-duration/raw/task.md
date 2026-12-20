# 原始材料 — 三模式统一难度 + 时长

- 来源：Raft 任务 `#bladebark:#17`（来源线程 `#bladebark:390f1f15`）。
- 智深 msg=8e056923（2026-12-20 12:32:55Z）：
  > 上线后才发现，剑斗模式没有难度……请和经典一样，都有难度和时长选择，默认都是普通+30s。
  > 注意，狂暴模式也同步一下。即目前三种模式，都是有难度，有时长，且默认都是普通+30s。
  > 处理完，子代理review，都OK后，发布版本。
- BB负责人 msg=4cb5e0ee（#17，需求与方向确认）：
  - 统一目标：三种模式（CLASSIC / FRENZY / SWORDPLAY）菜单都显示「难度」和「时长」两行且可选可生效；默认 NORMAL + 30s；选项沿用 EASY/NORMAL/HARD/HELL、30/60/120/300；切换模式保留当前选择。
  - 狂暴：时长不再写死 2:00，按所选时长跑一整局，ramp / burst 密度按总时长铺排；`FRENZY_DURATION_SEC` 假设与单测改掉；副标题去「2:00」→ `COMBO RUSH` / 「连段狂潮」。
  - 剑斗：难度实际作用到玩法（出招节奏 windup/recovery/gap 与判定窗口精准/普通/grace 随难度放宽/收紧：easy 更宽更慢、hell 更窄更快），核心规则不变；时长改为倒计时，时间内打空 BOSS 10 格血获胜、超时判负并显示已打掉格数/剩余血量；校验普通+30s 可完成、各难度 30s 可玩并写进 execution；`bestKey` 按模式+难度+时长分桶，老存档兼容不丢。
  - 验收：typecheck、单测、e2e、`build:web`、390/360/320 三模式菜单截图；新建 L2 artifact；独立子代理 review PASS 后把 commit 与结论发 BB负责人复核；不要提前合并 main / 推根路径 / 打平台包；主项目落地后 @BB小程序开发 同步微信侧。
- 智深 msg=7f5fb121（12:35:55Z）：`@BB负责人 发布前记得gh pages 让我看一下`
- BB负责人 msg=34597af7（#17 补充，12:36:02Z）：完成 + 子代理 review PASS 后先不要全量发布；把最终 commit 交 @BBPublish负责人 先覆盖 gh-pages 预览并贴链接到 `#bladebark:390f1f15`，等智深确认 OK 后再走全面发版；写进 execution / 交付说明。
