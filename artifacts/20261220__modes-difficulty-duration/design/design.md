# 设计 — 三模式统一难度 + 时长

## 1. 配置与模式组合（`src/game/difficulty.ts` + `src/game/best.ts`）

- `applyRoundOptions(base, difficulty, durationSec, mode)`：先 `applyDifficulty`（经典/狂暴动作倍率 + 新增剑斗难度缩放），再把 `roundDurationMs = durationSec * 1000` 写入**所有模式**——移除 `FRENZY_DURATION_SEC`（固定 120s）以及「剑斗无时间」的假设。
- 默认值不变：`DEFAULT_MODE='classic'`、`DEFAULT_DIFFICULTY='normal'`、`DEFAULT_DURATION_SEC=30`；菜单两行（难度 / 时长）在三种模式下都渲染，`syncModeUi` 不再给 `#duration-group` 加 `is-hidden`；`screenMenu[data-mode="swordplay"]` 只切换规则卡/说明，不再隐藏 `.difficulty`。
- `applyRuntimeConfig()` 把 `applyDifficulty` 结果里的 `swordplay` 一并 `Object.assign` 进运行时 `config`（以前未拷贝，因为剑斗单难度）——切难度/时长/模式后引擎立即读到新的剑斗节奏与窗口。
- 时间线：
  - 狂暴 `generateFrenzyTimeline`：原本就按 `config.roundDurationMs` 计算 `rampAt(t/duration)` 与连段权重进度 `cursor/duration`，只需放开时长即按所选时长铺排（30s ≈ 26.5 刀、60s ≈ 54.8、120s ≈ 110.3、300s ≈ 277.2 刀，50 种子均值）。
  - 剑斗 `generateSwordplayTimeline`：新增 `endLimit = roundDurationMs/1000 − enemy.endMarginMs/1000`，命中时刻超过 `endLimit` 即截断（与经典一致，避免压线出招）；`attackCount=200` 降级为招式池上限。

## 2. 剑斗难度数值表（基准 `DEFAULT_CONFIG.swordplay` 为普通）

`SWORDPLAY_TIMING_SCALE = { easy: 1.25, normal: 1, hard: 0.75, hell: 0.5 }`
`SWORDPLAY_WINDOW_SCALE = { easy: 2, normal: 1, hard: 0.75, hell: 0.5 }`
`gapScale = min(1, timing)`（困难/地狱缩小间隔；简单保持基准间隔）

| 字段 | 简单 | 普通（默认） | 困难 | 地狱 |
| --- | --- | --- | --- | --- |
| windupMs（前摇） | 700 | 560 | 420 | 280 |
| recoveryMs（收招） | 525 | 420 | 315 | 210 |
| postBlockRecoveryMs（普通化解收招） | 475 | 380 | 285 | 190 |
| postHitRecoveryMs（被击中收招） | 525 | 420 | 315 | 210 |
| staggerMs（硬直） | 2250 | 1800 | 1350 | 900 |
| gapMinMs / gapMaxMs | 650 / 1250 | 650 / 1250 | 488 / 938 | 325 / 625 |
| perfectWindowMs（精准窗口） | 360 | 180 | 135 | 90 |
| blockWindowMs（普通窗口） | 840 | 420 | 315 | 210 |
| graceMs（命中后宽限） | 120 | 60 | 45 | 30 |
| 不变项 | enemyHp 10 / maxHearts 3 / strikeDamage 1 / bladeChance 0.5 / swipeCooldownMs 120 / firstAttack 900–1400ms / invulnMs 500 | | | |

**为什么简单不是 ×2 节奏**：若简单把前摇/收招/收招间隔/硬直全按 ×2，一次「精准化解→立即攻击→下一招命中」周期 =(380+gap 650–1250+560)×2 = 3.18–4.38s，10 次需 31.5–43.3s > 30s，简单难度在默认 30s 下反而无法完成。故简单节奏取 ×1.25（稍慢），且招式间隔不拉长、窗口 ×2（360/840/120ms），既「更慢更宽」又保证 30s 可完成；困难/地狱沿用 ×0.75/×0.5 与经典一致的缩放方向（更快、窗口更窄）。

**为什么不缩放其他字段**：第一招等待、滑动冷却、血量/心数/伤害属于规则常数，保持不变以符合「核心规则不变」。

## 3. 剑斗倒计时与超时判负

- `SwordplayEngine.tick()` 末尾：`elapsed + EPS >= roundDurationMs/1000` → `finishTimeout()` → `finishRound('defeat', 'timeout')`。
- `types.ts`：拆出 `HitReason = 'impaled' | 'shield_broken' | 'sliced'`（受击表现/受击事件/飘字只用它），`LossReason = HitReason | 'timeout'`；`player_hit` / `sword_damage` 事件 reason 收紧为 `HitReason`。
- 超时事件只有 `{ type: 'defeat', reason: 'timeout' }`（失败音 + 轻微震动），**不产生 `player_hit`**（不播红屏/受击震动/受击飘字）；心数未掉光也不算受击失败。
- `getSnapshot()` 返回真实 `duration = roundDurationMs/1000` 与 `remaining = max(0, duration − elapsed)`（原先恒为 0）。
- 结算（`main.ts showResult`）复用剑斗结算结构（PERFECT PARRY / STRIKES / SURVIVED，三格数值），超时时：
  - eyebrow `TIME'S UP` / `时间到`，title `DEFEATED` / `决斗失败`（沿用 `swordDefeatTitle`），sub 模板 `swordTimeoutSub`：en `Time’s up — you took {dealt} of {max} blood; {left} left.`、zh `时间耗尽——打掉 {dealt}/{max} 格血，还剩 {left} 格。`，由 `result.swordplay.damageDealt / enemyMaxHp / enemyHp` 填充；`revive` 仍隐藏。
- 剑斗 HUD 新增倒计时：`#sword-timer`（月牙 + 秒数 + 进度条）放在敌人血条正下方居中，心形下移至 `top: safe + 78px` 不重叠；`renderTimerInto()` 抽取经典/剑斗共用的倒计时渲染（取整、进度、最后 5 秒 `is-urgent` + `urgentTick`、aria-valuemax/now）。

## 4. 最佳记录分桶（`src/game/best.ts`，新增）

| 模式 | 新键 | 旧键兼容 |
| --- | --- | --- |
| 经典 | `难度-时长s`（`normal-30s`，保持不变） | 无变化 |
| 狂暴 | `frenzy-难度-时长s`（`frenzy-normal-30s`） | 旧版固定 2 分钟的 `frenzy-难度-120s` 与新键 120s 桶完全重合，无需回退 |
| 剑斗 | `swordplay-难度-时长s`（`swordplay-normal-30s`） | 旧版无时长键 `swordplay-难度`：`readBestFor` 在精确桶缺失时回退读取（不丢老记录），新记录写入新桶后以新桶为准 |

- `best.ts` 导出 `bestKey / legacyBestKeys / readBestFor / isBetterBest / parseBestRecord / BestRecord / BestMap`；`main.ts` 读写与持久化调用这些纯函数（`daodun-dog.best.v3` 存储结构不变）。
- 结算最佳行统一为 `PERSONAL BEST · [模式 ·] 难度 · 时长`（狂暴/剑斗都带难度与时长；`modeFrenzy` 改为 `FRENZY` / `狂暴`，`modeFrenzySub` 改为 `COMBO RUSH` / `连段狂潮`）。

## 5. 文案与布局

- `locales/en.json`、`zh.json` 键一致（108 键）：修改 `modeFrenzy / modeFrenzySub / roundRuleSwordplay / swordRuleNote`，新增 `swordTimeoutEyebrow / swordTimeoutSub / defeatTimeout`。
- 320px 窄屏剑斗菜单现在同屏多出难度 + 时长两行：`@media (max-width: 350px)` 压缩剑斗规则卡（padding、badge 24px、标题 0.68rem 单行、说明 0.56rem）与 `menu__note--sword`（0.6rem / 1.4）；同时缩短 `swordRuleNote`。实测 390×844 / 360×640 / 320×568 / 844×390 整页菜单均在视口内、无横向溢出。
- 剑斗 HUD `.sword-timer` 样式与经典 `.hud__timer` 同一视觉语言（月牙/进度条/最后 5 秒变红 pulse）。

## 6. 取舍与风险

- 难度缩放分两张表（经典 `DIFFICULTY_SCALE`、剑斗 `SWORDPLAY_TIMING_SCALE / SWORDPLAY_WINDOW_SCALE`）：更清晰，且避免为了「简单 ×2」破坏剑斗 30s 可完成性。
- `normal` 下 `applyDifficulty(DEFAULT_CONFIG,'normal')` 仍与 `DEFAULT_CONFIG` 深度相等（所有倍率 = 1），旧单测「普通与基准配置完全一致」保持通过。
- 旧存档只做读取回退、不做写入迁移：不改动玩家已有 `localStorage` 数据，风险最低。
