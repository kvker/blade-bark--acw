# Design — 剑斗 SWORDPLAY（阶段 1 + 迭代 2）

## 模式与入口
- `GameMode` 增加 `'swordplay'`；mode 持久化键 `daodun-dog.mode`；剑斗固定单难度（不显示难度、时长选择），HUD 不显示倒计时。
- 分支：`feat/swordplay-mode`（从 main `cd9b9ee` 拉出），先不合并/不发布。

## 敌人招式与方向（迭代 2：6 招 3 剑 3 盾）
| 招式 | 类型 | 化解方向（箭头，朝攻击来向滑） | 武器/起手侧 | 说明 |
|---|---|---|---|---|
| 左斜劈 DIAGONAL L | diagLeft | ↖ upLeft | 短刀 blade / 左半 | 左上→右下 |
| 竖劈 CLEAVE | chop | ↑ up | 短刀 blade / 左半 | 现有 |
| 右斜劈 DIAGONAL R | diagRight | ↗ upRight | 短刀 blade / 左半 | 右上→左下 |
| 左下斜扫 SWEEP L | sweepLeft | ↙ downLeft | 盾 shield / 右半 | 下段斜扫（原横扫拆分） |
| 右下斜扫 SWEEP R | sweepRight | ↘ downRight | 盾 shield / 右半 | 下段斜扫（原横扫拆分） |
| 刺击 THRUST | thrust | → right | 盾 shield / 右半 | 现有 |

- 方向分类（智深 05:45Z）：左上 ↖ / 上 ↑ / 右上 ↗ = 剑招；左下 ↙ / 右下 ↘ / 中间 → = 盾招。
- 时间线：`generateSwordplayTimeline` 每次出招先按 `bladeChance`（默认 0.5）抽剑招 / 盾招，再在对应类内等概率抽方向（3 剑各 1/6，3 盾各 1/6），前摇 560ms、收招 420ms，间隔 650–1250ms；生成 200 招池，化解后按「下一招起手不早于当前状态结束 + 原始间隔」顺延后续。
- 招式提示：敌人姿态 + HUD 方向箭头（朝向即所需拖动方向）+ 武器提示（`DAGGER · LEFT` / `SHIELD · RIGHT`）+ 正确一侧键位高亮（左侧 STRIKE 短刀 / 右侧 BLOCK 盾牌）。

## 玩家输入与判定
- 两键：左键（短刀/STRIKE）中心屏幕横向 25%，右键（盾）中心 75%；键位面积放大。
- 化解：在**正确一侧**按住（屏幕左半 = blade 短刀，化解剑招；右半 = shield 盾牌，化解盾招）后朝箭头方向拖动（滑动阈值 28px，8 方向分类后与所需方向比较）。起手侧决定武器；武器或方向与招式不符都算拦截失败（空挥）。键盘调试键：左手 Q/W/E = 短刀（↖/↑/↗），右手方向键 ←/→/↓ = 盾牌。
- 以敌人命中时刻 hitAt 为基准的窗口（普通难度，配置 `config.swordplay`）：
  - 前提：「武器（起手侧）+ 方向」都对才算化解；
  - 精准：滑动落在 `[hitAt - perfectWindowMs(180), hitAt + graceMs(60)]` 且武器+方向正确 → 敌人硬直 `staggerMs(1800)`；
  - 普通：落在 `[hitAt - blockWindowMs(420), hitAt - perfectWindowMs(180))` 且武器+方向正确 → 挡下，敌人进入收招 `postBlockRecoveryMs(380)`，不硬直；
  - 太早（< hitAt - 420ms）：空挥 `reason: 'early'`，不化解（可再滑，冷却 `swipeCooldownMs(120)`）；
  - 方向错：`reason: 'direction'`，不算化解；冷却 120ms；
  - 武器/起手侧错：`reason: 'weapon'`，不算化解（方向对也不挡）；冷却 120ms；
  - 到 hitAt 仍未化解：被击中，掉 1 心；`invulnMs(500)` 内不再受击。
- 硬直期间（迭代 3，智深 06:51Z 反馈）：**每次硬直只能攻击 1 次**——点击左键 = 短刀、点击右键 = 盾击，伤害 `strikeDamage(1)`；命中后硬直立即结束、敌人进入短收招 `postBlockRecoveryMs(380)` 并恢复，下一招按「硬直结束时刻 + 化解时记下的原间隔」提前；同一次硬直内后续点击无效。HUD 硬直提示为「STAGGER — 1 HIT! / 破绽——攻击一次！」×1 + 硬直剩余时间条。敌人血 10 格 → 0 获胜；玩家 3 心 → 0 失败。
- 剑斗无时间限制；`reviveFromDefeat()` 返回 false（阶段 1 不接激励复活）。

## 架构
- `src/game/types.ts`：`AttackType` 扩展（thrust / chop / diagLeft / diagRight / sweepLeft / sweepRight）、`SwordplayWeapon`、`SWORD_ATTACK_DIRECTION` / `SWORD_ATTACK_WEAPON`、`SWORDPLAY_BLADE_ATTACKS` / `SWORDPLAY_SHIELD_ATTACKS`、剑斗快照 `SwordplaySnapshot`、新增引擎事件（`sword_parry` / `sword_damage` / `enemy_staggered` / `sword_combo_hit` / `sword_swipe_whiff`）。
- `src/game/swordplay.ts`：`SwordplayEngine` 独立纯逻辑引擎（与 `GameEngine` 同形接口：startRound/step/drainEvents/getSnapshot/getResult/getTimeline/resetToMenu/reviveFromDefeat/pressThrust/pressShield + `swipe(direction, weapon)`）。
- `src/config.ts`：新增 `swordplay` 配置段（含 `bladeChance`）。
- `src/main.ts`：按模式切换引擎实例；起手侧 → 武器 + 滑动方向输入；剑斗 HUD（武器提示 + 键位高亮）与结算；Best 记录键 `swordplay-normal`。
- `src/render/`：enemy.ts 新招式姿态（含左下/右下斜扫镜像）；player.ts 方向化解与受击轻反馈；GameRenderer 新事件特效；effects 复用。
- `src/audio/sfx.ts`：新招式前摇/出招音（复用竖劈/刺击音色族）。
- `index.html` + `src/style.css` + `locales/*.json`：模式按钮、剑斗规则卡、剑斗 HUD（箭头 + 武器标识）、键位布局与高亮。

## 取舍
- 阶段 1 / 迭代 2 不做剑法连招序列、假动作、快慢刀、多难度、连击评分、激励复活；留待阶段 2 并与智深确认手感后再做。
- 复用现有 `thrust`/`shield` 快照驱动连斩/盾击动作，减少渲染层改动风险。
