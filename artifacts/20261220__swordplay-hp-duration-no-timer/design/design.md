# 设计 — 剑斗：时长 = BOSS 血量档 + 不计时至死方休

## 1. 档位与配置

| 时长档位（内部 `data-duration` / `daodun-dog.duration`） | BOSS 血量 `enemyHp` | 显示标签（菜单选项) | 结算最佳行 |
| --- | --- | --- | --- |
| 30s（默认） | 10（= `DEFAULT_CONFIG.swordplay.enemyHp`） | `10` + `HP` / `滴血` | `10 HP` / `10 滴血` |
| 60s | 20 | `20` + `HP` / `滴血` | `20 HP` |
| 120s | 40 | `40` + `HP` / `滴血` | `40 HP` |
| 300s | 100 | `100` + `HP` / `滴血` | `100 HP` |

- `src/game/difficulty.ts`：
  - 新增 `SWORDPLAY_HP_TIERS: Record<DurationSec, number> = { 30: 10, 60: 20, 120: 40, 300: 100 }` 与 `swordplayEnemyHpFor(durationSec)`。
  - `applyRoundOptions(base, difficulty, durationSec, mode)`：`applyDifficulty` 后写 `roundDurationMs = durationSec * 1000`（三模式都写，便于对照），并写 `swordplay.enemyHp = mode === 'swordplay' ? swordplayEnemyHpFor(durationSec) : next.swordplay.enemyHp`（经典/狂暴恒 10）。
  - 不变：`maxHearts = 3`、`strikeDamage = 1`、`bladeChance = 0.5`、`swipeCooldownMs = 120`、`firstAttackMin/Max = 900/1400`、`invulnMs = 500`、难度缩放表 `SWORDPLAY_TIMING_SCALE` / `SWORDPLAY_WINDOW_SCALE`。

## 2. 引擎（`src/game/swordplay.ts`）

- 移除 `tick()` 第 6 步的 `elapsed >= roundDurationMs/1000 → finishTimeout()`，删除 `finishTimeout()`；`finishRound(outcome, reason: HitReason | null)`：defeat 一律 push `player_hit`（受击原因）+ `defeat`（受击原因），victory push `victory`。剑斗 `lossReason` 不再出现 `timeout`（类型 `LossReason` 保留给经典/狂暴）。
- `SwordplayEngine.startRound(timeline, extend?)`：新增可选回调 `extend: (prev: readonly AttackEvent[]) => AttackEvent[]`；`tick()` 第 3 步在触发下一招前，若 `nextEventIndex >= timeline.length && timelineExtender`，调用 `extend(this.timeline)` 把返回的新招 push 到时间线（空数组则置空回调）；`resetToMenu()` 清空回调。
- 快照：`duration = 0`、`remaining = 0`（剑斗不计时）；`elapsed` 继续累计（`survivedMs` 用于最佳记录同分比较）。`getResult()` 的 `swordplay` 附加数据不变（`enemyMaxHp = config.swordplay.enemyHp` 即当前血量档）。

## 3. 时间线（`src/game/timeline.ts`）

- `generateSwordplayTimeline(config, rng)` 改为调用 `extendSwordplayTimeline(config, rng, [], config.swordplay.attackCount)`：不再使用 `roundDurationMs` / `enemy.endMarginMs` 截断，生成完整 200 招池。
- 新增 `extendSwordplayTimeline(config, rng, prev, count = 50)`：`prev` 非空时 `cursor = prev[last].endAt + rng.range(gapMinMs, gapMaxMs)/1000`；空时 `cursor = rng.range(firstAttackMinMs, firstAttackMaxMs)/1000`；每招前摇 `windupMs`、收招 `recoveryMs`、`index = prev.length + i`，类型按 `bladeChance` 50/50 抽剑/盾再类内等概率抽方向。
- 主项目 `startRoundNow` 在剑斗且非 `debugPlay` 自定义时间线时传 `(prev) => extendSwordplayTimeline(config, rng, prev, 50)`（同一 `rng` 实例）。

## 4. 菜单（`src/main.ts` + locales）

- `syncDurationUi()`（被 `applyI18n` / `selectMode`→`syncModeUi` / `selectDuration` 调用）：
  - 剑斗：`#duration-label` = `t('durationLabelSwordplay')`（`BOSS HP` / `BOSS 血量`）；每个 `.time-opt` 的 `.diff__name` = `String(swordplayEnemyHpFor(sec))`，`.diff__sub` = `t('hpUnit')`（`HP` / `滴血`）。
  - 经典/狂暴：`#duration-label` = `t('durationLabel')`（`ROUND TIME` / `回合时长`）；选项恢复 `t('time30')…t('time300')` 与 `t('time30Sub')…t('time300Sub')`。
  - 末尾调用 `syncMenuRule()`。
- `syncMenuRule()`：剑斗 `t('roundRuleSwordplay').replaceAll('{hp}', String(config.swordplay.enemyHp))`；否则 `t('roundRule')`。`syncModeUi` 不再直接写 `menuRoundRule`。
- 偏好 / 分桶仍用 `DurationSec`（30/60/120/300），旧记录 `swordplay-难度` / `swordplay-难度-30s` 等全部兼容。

## 5. HUD（`index.html` / `src/style.css` / `src/main.ts`）

- `index.html` 删除 `#sword-timer` 整块；`main.ts` 删除 `swordTimer*` 变量、`updateSwordTimerDom`、`renderTimerInto` 对剑斗的调用、`resetSwordHudDom` 的倒计时初值、`applyI18n` 的 swordTimer aria。`updateUi` 的剑斗 `playing` 分支只调用 `updateSwordHud`；`lastTimerInt` 只在非剑斗初始化。
- `style.css` 删除 `.sword-timer*` 全部规则；`.sword-hud__hearts` `top` 从 `+78px` 改为 `+48px`（紧贴血条下方，不压 BOSS 血条）；`.sword-hud__hpbar` 加 `position: relative` 与 `::after` 10 等分刻度（`repeating-linear-gradient` 每 10% 一条暗线：10 血每格 1 滴、100 血每格 10 滴）。
- 数字仍为 `${enemyHp} / ${enemyMaxHp}`，`aria-valuemax/now` 按当前档位。

## 6. 结算（`src/main.ts`）

- 删除 `swordplayTimeout` / `timeoutSub` 分支：剑斗 eyebrow = `swordVictoryEyebrow` 或 `resultDefeatEyebrow`，title = `swordVictoryTitle` / `swordDefeatTitle`，sub = `swordVictorySub` / `swordDefeatSub`。
- 第三格 `stat--time`：
  - 剑斗加类 `stat--blood`（红色高亮）；label = `resultBloodDealt`（`BLOOD DEALT` / `打掉血量`）；值 = `damageDealt`；`small` = `/${enemyMaxHp}`（如 `0 /100`、`1 /100`）。
  - 经典/狂暴：label `SURVIVED`、值 `(survivedMs/1000).toFixed(1)`、`small = s`。
- 最佳行：剑斗 `PERSONAL BEST · SWORDPLAY · 难度 · ${SWORDPLAY_HP_TIERS[durationAtResult]} ${hpUnit}`（如 `10 HP` / `10 滴血`）；破纪录 badge 同旧；未破纪录第二行剑斗显示 `PERFECT PARRY n · STRIKES m`（不显示存活时间），经典/狂暴不变。
- `defeatKey('timeout') → defeatTimeout` 与 `defeatTimeout` 文案保留（经典/狂暴类型完整），移除 `swordTimeoutEyebrow` / `swordTimeoutSub`。

## 7. Locales（en/zh，109 键一致）

- 新增：`durationLabelSwordplay`（`BOSS HP` / `BOSS 血量`）、`hpUnit`（`HP` / `滴血`）、`resultBloodDealt`（`BLOOD DEALT` / `打掉血量`）。
- 修改：`roundRuleSwordplay` = `No clock — drain all {hp} blood to win; lose your 3 hearts and it's over.` / `不计时，至死方休——打空 {hp} 滴血获胜；3 滴血耗尽即败。`
- 删除：`swordTimeoutEyebrow`、`swordTimeoutSub`。

## 8. 可行性与边界

- **100 血自动对局**：四档难度 × 四档血量档 × 50 种子（1/240s 步长，精准窗口前 50ms 内正确滑动 + 硬直即攻击）全部获胜、0 失败。最坏用时：10 血 easy 21.52s / normal 19.26s / hard 14.68s / hell 10.13s；20 血 42.63 / 38.03 / 28.60 / 19.25s；40 血 85.10 / 75.80 / 56.68 / 37.80s；100 血 212.75 / 189.36 / 141.21 / 93.49s。100 血打完 200 招池中最多用 100 招（完美玩法），仍留一半余量。
- **不会打一半没招**：正常玩法若长期只普通化解不攻击，200 招池理论上会被耗尽 → 引擎在 `nextEventIndex >= timeline.length` 时用同一 RNG 续接 50 招，直至分出胜负；单测用 8 招小池子 + 100 血验证续接 ≥10 次仍能打空获胜。
- **无超时**：`roundDurationMs` 对剑斗无任何逻辑作用；单测把 30s 档配置的 `roundDurationMs` 改成 2s 跑 45s 仍 `playing`，e2e 把 60s 档改成 2.6s 空跑 4.5s 仍 `playing`。
- **经典 / 狂暴不受影响**：它们的 `roundDurationMs` / HUD 倒计时 / 超时结算路径未改；e2e 专门验证切回经典后第二行恢复 `ROUND TIME` 且经典 HUD 倒计时照常。
- **窄屏**：320/360 宽剑斗菜单：`BOSS 血量` label 与 `100 滴血` 等文字不溢出；缩短 `roundRuleSwordplay` 后 360×640（原超出 ~4px）回到视口内：390 [51,791]、360 en [3,635] / zh [18,620]、320 en [11,555] / zh [19,547]。
