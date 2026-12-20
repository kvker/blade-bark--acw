# 需求与完成标准 — 剑斗改版：时长 = BOSS 血量档 + 不计时至死方休

## 来源与目标

- Raft 任务 `#bladebark:#19`（智深 msg=05354aa6 / msg=3aeeeeba → @BB负责人 msg=33013d2d / msg=a10939e3），前序 `#bladebark:#17`（已归档 `20261220__modes-difficulty-duration`）。
- 目标：剑斗模式「时长」改为 **BOSS 血量档位**（30s 档=10 滴 / 60s=20 / 120s=40 / 300s=100），**不计时、不显示倒计时、至死方休**（打空 BOSS 血胜 / 刀盾狗固定 3 滴血耗尽负，无超时判负、无复活）；菜单第二行在剑斗下直接叫 **BOSS HP / BOSS 血量** 并显示 10 / 20 / 40 / 100，经典 / 狂暴的第二行仍是回合时间 30/60/120/300s。
- 完成并经独立子代理 review PASS 后把最终 commit 与结论发 #bladebark:#19 和 @BB负责人；不合并 main、不动平台包（由 @BBPublish负责人 覆盖 gh-pages 预览给智深确认，@BB小程序开发 同步微信侧）。

## 范围

- 主项目 `projects/game`：`src/game/difficulty.ts`（`SWORDPLAY_HP_TIERS` / `swordplayEnemyHpFor` / `applyRoundOptions` 按 mode+duration 写入剑斗 `enemyHp`）、`src/game/swordplay.ts`（移除超时判负与 `timeout`；招式池用尽时通过 `extend` 回调续接补招；快照 `duration/remaining` 恒 0）、`src/game/timeline.ts`（`generateSwordplayTimeline` 不再按时长截断；新增 `extendSwordplayTimeline`）、`src/main.ts`（剑斗菜单第二行改 BOSS 血量、规则文案、移除剑斗倒计时 DOM/逻辑、结算第三格改「打掉血量」、最佳行标血量档、引擎续接回调）、`src/style.css`（移除 `.sword-timer*`、心形上移、血条 10 等分刻度、`.stat--blood`）、`index.html`（移除 `#sword-timer`）、`locales/{en,zh}.json`（109 键，en/zh 一致）、`scripts/e2e.mjs`、`README.md`、单测（`swordplay.test.ts`、`difficulty.test.ts`）。
- 分支 `feat/modes-difficulty-duration`（最新 `791da68` 之上继续，只改 `projects/game`，不混入 `projects/wechat-minigame`）；已归档 artifact `20261220__modes-difficulty-duration` 不动。

## 设计要点（详见 design/design.md）

- 档位映射：`SWORDPLAY_HP_TIERS = { 30: 10, 60: 20, 120: 40, 300: 100 }`；`applyRoundOptions(base, difficulty, durationSec, mode)` 在 `mode === 'swordplay'` 时写 `swordplay.enemyHp = swordplayEnemyHpFor(durationSec)`；玩家 `maxHearts` 恒 3、`strikeDamage` 恒 1、难度缩放不变。`roundDurationMs` 仍写入档位值便于对照，但剑斗引擎完全不看它。
- 时间线：`generateSwordplayTimeline` 生成 `attackCount`（200）招池、不再按 `roundDurationMs` 截断；`extendSwordplayTimeline(config, rng, prev, count)` 从上一招 `endAt` 之后按 `[gapMinMs, gapMaxMs]` 续接、`index` 顺延；`SwordplayEngine.startRound(timeline, extend?)` 在招式池用尽时调用 `extend` 续接（空返回则停止）；不传 `extend` 时保持有限池行为（测试/调试用）。
- 菜单：`syncDurationUi()` 在剑斗下把 `#duration-label` 设为 `BOSS HP` / `BOSS 血量`，四个 `.time-opt` 的 `.diff__name` 显示 `10/20/40/100`、`.diff__sub` 显示 `HP` / `滴血`；经典/狂暴恢复 `ROUND TIME` 与 `30s/60s/120s/300s` + `0:30…5:00`。`syncMenuRule()` 用 `roundRuleSwordplay` 模板替换 `{hp}`。内部 `data-duration` 与偏好 `daodun-dog.duration` 仍为 30/60/120/300。
- HUD：`#sword-timer` 及 `.sword-timer*` / `swordTimer*` 变量与 `updateSwordTimerDom` 全部移除；心形上移到 `top = max(14px, safe-top) + 48px`；血条 `::after` 画 10 等分刻度；数字 `当前 / 最大` 适配 10/20/40/100。
- 结算：剑斗第三格改为 `BLOOD DEALT` / `打掉血量`（`damageDealt` 为当前值、`small` 为 `/最大`，如 `1/100`），`.stat--blood` 红色高亮；移除 `TIME'S UP` / `swordTimeout*` 文案与 `timeout` 结算分支；最佳行剑斗显示血量档（如 `PERSONAL BEST · SWORDPLAY · NORMAL · 10 HP`），分桶键保持 `swordplay-难度-时长s`（旧键 `swordplay-难度` 回退兼容）；未破纪录第二行在剑斗下显示精准化解 / 连斩命中，不显示存活时间。
- 相关历史：`parentArtifactId = 20261220__modes-difficulty-duration`。

## 开放问题

- 无（智深 msg=3aeeeeba 与 @BB负责人 msg=a10939e3 已澄清菜单第二行直接叫 BOSS 血量、不显示时间；刀盾狗固定 3 滴血）。

## 完成标准

- [x] AC-1: 剑斗「时长」= BOSS 血量档位：30s→10、60s→20、120s→40、300s→100（`applyRoundOptions` 按 mode+duration 写入 `config.swordplay.enemyHp`，`SWORDPLAY_HP_TIERS` / `swordplayEnemyHpFor`）；仅剑斗生效，经典/狂暴仍为默认 10；刀盾狗固定 3 滴血、每次硬直 1 击掉 1 格、无复活、难度缩放（节奏/窗口）不变
- [x] AC-2: 剑斗不计时、不显示倒计时、至死方休：移除剑斗 HUD 倒计时（`#sword-timer` 元素、`.sword-timer*` 样式、`swordTimer*` 变量与 `updateSwordTimerDom`）；移除剑斗 `timeout` 判负与 `TIME'S UP` / `swordTimeout*` 结算分支和文案；剑斗只按打空 BOSS 血胜 / 3 心耗尽负结算（`defeat` 带受击原因）；快照 `duration` / `remaining` 恒为 0（`elapsed` 仅作统计）；跑超过所选档位时长（如 30s 档跑到 45s+）也不判负
- [x] AC-3: 剑斗菜单第二行直接叫「BOSS HP / BOSS 血量」，四档选项显示 10 / 20 / 40 / 100（HP / 滴血），不再显示时间；规则文案写明当前 BOSS 血量与不计时至死方休（`roundRuleSwordplay` 含 `{hp}` 与 3 hearts）；经典 / 狂暴第二行仍是 `ROUND TIME` 30s / 60s / 120s / 300s；390 / 360 / 320 宽与 844×390 横屏菜单不溢出、选项文字不截断
- [x] AC-4: 剑斗时间线无时限不按 `roundDurationMs` 截断：`generateSwordplayTimeline` 生成完整 `attackCount`（200）招式池（最后一招命中远超 300s）；招式池用尽时引擎通过 `extendSwordplayTimeline` 续接补招（index 顺延、间隔/前摇/收招约束保持），小池子（8 招）+ 100 血也能打空获胜，不会打一半没招
- [x] AC-5: 血量显示与结算适配 10 / 20 / 40 / 100：HUD 血条（10 等分刻度）+ `当前 / 最大` 数字（100 / 100 在 390 / 320 宽不溢出）；剑斗结算第三格改为「打掉血量 BLOOD DEALT / 打掉血量」（如 `0/100`、`1/100`），不再显示存活时间/超时；最佳记录仍按 模式+难度+时长 分桶（界面标注血量档如 `10 HP`，旧键 `swordplay-难度` 回退兼容，100 血档正常写入）；未破纪录第二行在剑斗下显示精准化解 / 连斩命中
- [x] AC-6: 验证：typecheck ✅；单测 128 项（10 文件）含四档血量档、超过原时长不判负、100 血自动对局打空、3 心耗尽负、难度×血量档组合、extend 续接、bestKey；e2e 128 项全过（剑斗四档血量、HUD 无倒计时、久等不超时、心耗尽负、经典倒计时仍正常、100 HP HUD/结算）；build:web ✅；390 / 360 / 320 + 中文 390 / 320 截图核对（剑斗菜单、100 HP HUD、100 HP 胜负结算）；README 与 locales en/zh（109 键一致）同步
- [x] AC-7: 新建 L2 artifact `artifacts/20261220__swordplay-hp-duration-no-timer`（raw / requirements / design / execution），完成后由独立子代理 review（新上下文审 diff + 亲自复跑）PASS 写入 `review/review.json`；把最终 commit 与结论发 #bladebark:#19 和 @BB负责人；不合并 main、不动平台包、不改已归档 artifact、不混入微信侧文件
- [x] AC-8: （追加，智深 msg=4cfda48f / #bladebark:#20）剑斗 BOSS 受击后仰/击退视觉动画压缩到现在的 25%（`src/render/enemy.ts` 的 recover+countered 分支改由 `src/render/swordHitReact.ts` 的 `SWORD_HIT_REACT_ANIM_SCALE = 0.25` 控制在整段 recover 前 25% 内完成 起→保持→回位，之后权重归 0 回到中性待机直到原 recover 结束/下一招）；各难度等比（普通 380→约 95ms；119/95/71/48ms）；玩法数值与节奏（`postBlockRecoveryMs`、stagger、gap、判定窗口、血量、伤害、顿帧、金色闪光、`+1` 飘字等）不变；补齐单测（`swordHitReact.test.ts` 权重曲线/25% 归零/四难度/旧动画对比）与 e2e（合成快照采样权重断言），README 同步，artifact 返工 in_progress → review → completed
