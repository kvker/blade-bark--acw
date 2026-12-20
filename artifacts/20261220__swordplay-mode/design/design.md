# Design — 剑斗 SWORDPLAY（阶段 1）

## 模式与入口
- `GameMode` 增加 `'swordplay'`；mode 持久化键 `daodun-dog.mode`；剑斗固定单难度（不显示难度、时长选择），HUD 不显示倒计时。
- 分支：`feat/swordplay-mode`（从 main `cd9b9ee` 拉出），先不合并/不发布。

## 敌人招式与方向
| 招式 | 类型 | 方向（生效箭头） | 武器 | 说明 |
|---|---|---|---|---|
| 刺击 THRUST | thrust | ← left | 盾 | 现有 |
| 竖劈 CLEAVE | chop | ↓ down | 短刀 | 现有 |
| 左斜劈 DIAGONAL L | diagLeft | ↘ downRight | 短刀 | 新（左上→右下） |
| 右斜劈 DIAGONAL R | diagRight | ↙ downLeft | 短刀 | 新（右上→左下） |
| 横扫 SWEEP | sweep | ↑ up | 盾 | 新（下段上撩） |

- 时间线：`generateSwordplayTimeline` 按权重随机 5 种招式（各 20），单招前摇 560ms、收招 420ms，间隔 650–1250ms；生成 200 招池，化解后按「下一招起手不早于当前状态结束 + 原始间隔」顺延后续。
- 招式提示：敌人姿态 + HUD 方向箭头（朝向即所需拖动方向）。

## 玩家输入与判定
- 两键：左键（短刀/STRIKE）中心屏幕横向 25%，右键（盾/BLOCK）中心 75%；键位面积放大。
- 化解：按住后朝箭头方向拖动（滑动阈值 32px，8 方向分类后与所需方向比较）；也支持键盘方向调试键（←/A=left、↓/S=down、↑/W=up、Q=downLeft、E=downRight）。
- 以敌人命中时刻 hitAt 为基准的窗口（普通难度，配置 `config.swordplay`）：
  - 精准：滑动落在 `[hitAt - perfectWindowMs(180), hitAt + graceMs(60)]` 且方向正确 → 敌人硬直 `staggerMs(1800)`；
  - 普通：落在 `[hitAt - blockWindowMs(420), hitAt - perfectWindowMs(180))` 且方向正确 → 挡下，敌人进入收招 `postBlockRecoveryMs(380)`，不硬直；
  - 太早（< hitAt - 420ms）：空挥，不化解（可再滑，冷却 `swipeCooldownMs(120)`）；
  - 方向错：不算化解；冷却 120ms；
  - 到 hitAt 仍未化解：被击中，掉 1 心；`invulnMs(500)` 内不再受击。
- 硬直期间：点击左键 = 连斩、点击右键 = 盾击，每次伤害 1，间隔 `comboHitIntervalMs(240)`，硬直内最多 `maxComboHits(3)` 刀；敌人血 10 格 → 0 获胜；玩家 3 心 → 0 失败。
- 剑斗无时间限制；`reviveFromDefeat()` 返回 false（阶段 1 不接激励复活）。

## 架构
- `src/game/types.ts`：`AttackType` 扩展 5 种、`SwordDirection`、剑斗快照 `SwordplaySnapshot`、新增引擎事件（`sword_parry` / `sword_damage` / `enemy_staggered` / `sword_combo_hit` / `sword_swipe_whiff`）。
- `src/game/swordplay.ts`：`SwordplayEngine` 独立纯逻辑引擎（与 `GameEngine` 同形接口：startRound/step/drainEvents/getSnapshot/getResult/getTimeline/resetToMenu/reviveFromDefeat/pressThrust/pressShield + swipe）。
- `src/config.ts`：新增 `swordplay` 配置段。
- `src/main.ts`：按模式切换引擎实例；滑动/点击输入；剑斗 HUD 与结算；Best 记录键 `swordplay-normal`。
- `src/render/`：enemy.ts 新招式姿态；player.ts 方向化解与受击轻反馈；GameRenderer 新事件特效；effects 复用。
- `src/audio/sfx.ts`：新招式前摇/出招音（复用竖劈/刺击音色族）。
- `index.html` + `src/style.css` + `locales/*.json`：模式按钮、剑斗规则卡、剑斗 HUD、键位布局。

## 取舍
- 阶段 1 不做剑法连招序列、假动作、快慢刀、多难度、连击评分、激励复活；留待阶段 2 并与智深确认手感后再做。
- 复用现有 `thrust`/`shield` 快照驱动连斩/盾击动作，减少渲染层改动风险。
