# Execution — 2026-12-20（分支 feat/swordplay-mode）

## 分支与范围
- 分支：`feat/swordplay-mode`（从 main `cd9b9ee` 拉出）；未改 main / gh-pages / release / 各平台包，未发布。
- 方向规则按智深 05:09Z 澄清修正为「朝攻击来向滑」：刺击 →（right）、竖劈 ↑（up）、左斜劈 ↖（upLeft，左上→右下）、右斜劈 ↗（upRight，右上→左下）、横扫 ↓（down，下段上撩）。HUD 箭头直接指向需要滑动的方向。

## 改动文件
- 引擎与逻辑：
  - `src/game/types.ts`：`AttackType` 增加 `diagLeft/diagRight/sweep`；`SwordDirection` + `SWORD_ATTACK_DIRECTION` 映射；`SwordplaySnapshot` / 事件（`sword_parry` / `sword_swipe_whiff` / `enemy_staggered` / `enemy_stagger_end` / `sword_combo_hit` / `sword_damage`）；`RoundResult.swordplay`。
  - `src/game/swordplay.ts`（新）：`SwordplayEngine` 独立纯逻辑引擎（三档化解窗口、精准硬直、硬直连斩/盾击、敌我血量、时间线顺延、无时间上限、无复活）。
  - `src/game/timeline.ts`：`generateSwordplayTimeline`（200 招池、5 招等概率、前摇 560 / 收招 420、间隔 650–1250ms）。
  - `src/game/difficulty.ts`：`GameMode` 增加 `'swordplay'`。
  - `src/config.ts`：`DEFAULT_CONFIG.swordplay`（enemyHp 10、maxHearts 3、perfectWindow 180、blockWindow 420、grace 60、swipeCooldown 120、stagger 1800、maxComboHits 3、comboHitDamage 1、comboHitInterval 240、invuln 500 等）。
- 前端 / 表现 / 文案：
  - `src/main.ts`：模式切换引擎实例；左右 1/4 键位（`.controls--swordplay`）；全局 pointer 滑动识别（8 方向分类 → 5 个有效方向）+ 键盘调试映射（方向键/WASD/Q↖/E↗、J 连斩、K/空格 盾击）；剑斗 HUD（敌人血条、3 心、方向箭头、硬直连斩计数与剩余时间条）；剑斗结算（DUEL WON / 精准化解 / 连斩命中 / 个人最佳 `swordplay-normal`）；`window.__daodun.swipe/swordTap`。
  - `index.html` / `src/style.css`：模式按钮 SWORDPLAY、剑斗规则卡/说明、剑斗 HUD、剑斗键位布局、完美/连斩飘字样式。
  - `locales/en.json` / `locales/zh.json`：新增 22 个键（共 102，键一致）。
  - `src/render/enemy.ts`：`diagLeft`（左上举剑→右下斜斩）、`diagRight`（右上反手→左下斜斩）、`sweep`（低蹲蓄力→上撩）前摇/收招姿态。
  - `src/render/player.ts`：方向化解动作（竖劈举刀过顶 / 斜劈朝对应斜上方架刀 / 盾格挡方向倾斜）、掉心轻踉跄（不倒地）。
  - `src/render/GameRenderer.ts`：`sword_parry`（精准金色拼刀火花 / 普通格挡）、`enemy_staggered`、`sword_combo_hit`（连斩光带/盾击冲击）、`sword_damage` 特效；蓄力粒子支持新招式。
  - `src/audio/sfx.ts`：`enemyWindup/enemyStrike` 支持 5 种招式（斜劈沿用竖劈音色族，横扫新增上撩风声）。
  - `src/vite-env.d.ts`、`scripts/e2e.mjs`（新增「剑斗 SWORDPLAY」e2e 13 项）、`README.md`（剑斗说明与配置表）、`src/game/frenzy.test.ts`（GAME_MODES 期望更新）。

## 验证证据
- `npm run typecheck`：通过。
- `npm test`：9 个测试文件 89 项全过（含新 `src/game/swordplay.test.ts` 13 项：方向映射、时间线生成、精准/普通/太早/方向错/宽限/掉心失败、非硬直不掉血、连斩上限与间隔、盾击、胜利、时间线顺延）。
- dev server (`http://127.0.0.1:5173/`) + `node scripts/e2e.mjs`：全部端到端检查通过（旧经典/狂暴/响应式全过 + 剑斗 13 项：入口/规则/HUD/左右 1/4 键位/↖ 箭头 rotate(-135deg)/真实鼠标拖动化解左斜劈→硬直/连斩 3 刀击败/结算 swordplay-normal/方向错掉 1 心继续/刷新保留偏好）。
- `npm run build:web`：构建成功（dist-web，未发布）。
- 截图人工检查（agent 工作区 `tmp/swordplay-shots/`）：`01-menu-swordplay`、`02-windup-diagleft`（箭头 ↖）、`03-stagger`、`04-combo-hit`、`06-result`、`08-after-damage`（心形 2/3）、`20/21-windup/recover-*` 五种招式、`30/31-narrow|landscape` 布局无溢出（320×568：键中心 25%/75%，844×390 同样正常）。

## 未做（阶段 2 / 待智深试玩反馈）
- 剑法连招序列（2–5 刀固定剑法）、假动作、快慢刀、多难度、连击评价、激励视频复活、各平台同步与发布。
- 未推送 main / gh-pages；feature 分支是否推送远端待定（默认仅本地分支，等智深试玩）。
