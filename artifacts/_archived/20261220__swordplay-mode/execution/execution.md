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

## 迭代 2 — 2026-12-20 05:45Z（智深试玩反馈：补「用哪把武器」维度 + 6 招 3 剑 3 盾）

### 需求
- 智深（msg=21e47c1d / 4b5b3d2f）：「只判定了方向、没区分是盾还是剑，任何键区都能拦截，不对」；分类：左上 ↖ / 上 ↑ / 右上 ↗ = 剑；左下 ↙ / 右下 ↘ / 中间刺击 → = 盾；五五开各占一半。
- BB负责人（task #bladebark:#11 msg=e9dfc607）：招式表改 6 招 3 剑 3 盾（原「横扫 ↓」拆成左下斜扫 ↙ `sweepLeft` + 右下斜扫 ↘ `sweepRight`），出招先 50/50 抽剑/盾，判定须「正确一侧键区起手 + 方向对」，HUD 标出该用剑还是盾并高亮对应侧键位。

### 改动
- `src/game/types.ts`：`AttackType` 的 `sweep` 拆为 `sweepLeft` / `sweepRight`；新增 `SwordplayWeapon = 'blade' | 'shield'`、`SWORD_ATTACK_WEAPON`、`SWORDPLAY_BLADE_ATTACKS` / `SWORDPLAY_SHIELD_ATTACKS`；`SWORD_ATTACK_DIRECTION` 更新（sweepLeft→downLeft、sweepRight→downRight）；`SwordplayDefenseSnapshot.weapon`；事件 `enemy_windup.weapon`、`sword_parry.weapon`、`sword_swipe_whiff.{weapon,reason}`。
- `src/config.ts`：`swordplay.bladeChance = 0.5`。
- `src/game/timeline.ts`：每次出招先 `rng.next() < bladeChance` 抽剑招/盾招，再类内等概率抽方向（3 剑 3 盾各 1/6）。
- `src/game/swordplay.ts`：`swipe(direction, weapon)`；`applySwipe` 先校验武器（错 → whiff `reason:'weapon'`），再校验方向（`reason:'direction'`），都对才进入精准/普通窗口；`defense.kind` 按玩家起手侧（blade→parry，shield→block）。
- `src/main.ts`：滑动起手按屏幕左/右半决定武器（`clientX < innerWidth/2 ? 'blade' : 'shield'`），仅左右两半有效、不再全屏任意位置无差别拦截；HUD 前摇时显示武器提示（短刀/盾牌图标 + `DAGGER · LEFT` / `SHIELD · RIGHT`）并给对应侧键位加 `is-cue` 高亮；键盘调试改为 Q/W/E = 短刀 ↖/↑/↗、方向键 ←/→/↓ = 盾牌；`__daodun.swipe(dir, weapon='blade')`。
- `index.html` / `src/style.css`：`#sword-cue` 增加 `#sword-cue-weapon`（图标 + 文字）与 `.sword-cue--blade` / `.sword-cue--shield` 配色；`.controls--swordplay .pad.is-cue` 脉冲高亮。
- `locales/en.json` / `zh.json`：新增 `swordCueBlade` / `swordCueShield`（共 104 键，键一致）；更新 `swordRule1Main/1Sub/2Main/2Sub`（左侧短刀 / 右侧盾牌，长度适配卡片不溢出）与 `swordRuleNote`。
- `src/render/enemy.ts`：`sweepLeft`（左下低位蓄力→向右上斜撩）与 `sweepRight`（右下斜扫的左右镜像）前摇/出招姿态。
- `src/render/player.ts`：盾格挡按方向偏斜（左下 ↙ / 右下 ↘ 各偏一侧，刺击正面）。
- `src/render/GameRenderer.ts` / `src/audio/sfx.ts`：`sweepLeft/sweepRight` 的受击刀光旋转/扫向、命中特效高度、音效。

### 验证证据
- `npm run typecheck`：通过。
- `npm test`：9 个测试文件 **94 项**全过（`swordplay.test.ts` 19 项：含 6 招方向/武器映射、40 种子大样本剑/盾比例 45–55% 与类内均匀、方向对但用错手掉心、剑招 3 种左起手精准、盾招 3 种右起手精准）。
- `node scripts/e2e.mjs http://127.0.0.1:5174/`：全部通过（剑斗 e2e 17 项：入口/开局 6 招 3 剑 3 盾 + 剑盾比例约五五开/左斜劈箭头 ↖ + `DAGGER · LEFT` + 左侧键高亮/左半区起手左滑精准/连斩胜利结算/刺击 `SHIELD · RIGHT` + 右侧键高亮/右半区起手右滑精准/方向对但左半区起手掉心/左下斜扫箭头 ↙ + 右半区左下拖精准/方向错掉心/刷新保留偏好）。
- 截图人工检查（agent 工作区 `tmp/sword-v2-shots/`）：390×844 菜单规则卡无溢出（EN）、diagLeft/thrust/sweepLeft/sweepRight 前摇 HUD（箭头 + 武器提示 + 对应键高亮）、320×568 无横向溢出；sweepLeft / sweepRight 姿态左右镜像可区分。
- 未触碰 main / gh-pages 根路径 / 各平台包；分支 `feat/swordplay-mode` 提交后由 @BBPublish负责人 覆盖预览子路径 `swordplay/`。

## 迭代 3 — 2026-12-20 06:51Z（智深：硬直时候只能攻击一次，其他暂时功能 OK）

### 改动
- `src/config.ts`：`swordplay` 去掉 `maxComboHits` / `comboHitDamage` / `comboHitIntervalMs`，改为 `strikeDamage: 1`；其余数值（血量、心数、窗口、硬直 1800ms、`postBlockRecoveryMs` 380ms、间隔等）不变。
- `src/game/swordplay.ts`：`applyAttack` 仅在 `staggered` 状态生效一次：掉 `strikeDamage` 格血 → 若非胜利，硬直立即结束（`enemyState='recover'`，`enemyUntil = elapsed + postBlockRecoveryMs`，清连击计数，发 `enemy_stagger_end`），并按化解时记下的原始间隔 `staggerGapSec` 把下一招提前（`scheduleNextAfter(enemyUntil, staggerGapSec)` 支持双向平移）；去掉 240ms 间隔与多段计数；快照 `comboHits` 0/1、`comboMax = 1`。
- `src/main.ts`：硬直 HUD 简化——显示 `×1` + 硬直剩余时间条，不再累加连击数（也不在进入硬直时触发 `is-bump`，避免 `padTap` 动画覆盖 `translate(-50%,-50%)` 导致提示框右偏；截图复核居中）。
- `locales/en.json` / `zh.json`：`swordComboLabel` → `STAGGER — 1 HIT!` / `破绽——攻击一次！`（仍 104 键）；`index.html` 同步初始文案。
- 测试：`swordplay.test.ts` 改为「每次硬直只能攻击 1 次」相关 3 项（首次点击掉 1 血 + 硬直立即结束 + 再点无效 + 下一招提前到 `attackAt + postBlockRecoveryMs + 原间隔`；右键盾击同样只算 1 次；1 格血一击胜利结算）；e2e 胜利流程改为 2 格血：左斜劈精准化解 → 短刀 1 下（硬直立即结束、提示消失）→ 再点右键无效 → 下一招刺击右半区精准化解 → 盾击 1 下打空获胜（结算 PARRIES 2 / STRIKES 2）。

### 验证证据
- `npm run typecheck`：通过。
- `npm test`：9 文件 **94 项**全过。
- `node scripts/e2e.mjs http://127.0.0.1:5174/`：全部通过（剑斗 19 项，含单次攻击、再点无效、硬直提示 ×1 / STAGGER — 1 HIT!、下一招提前）。
- `npm run build:web`：通过。
- 未触碰 main / gh-pages 根路径 / 各平台包。

## 迭代 4 — 2026-12-20 07:38Z（智深 msg=a7171005：硬直内攻击 BOSS 那一下看起来像玩家被打，掉血是 BOSS 的）

### 根因
- 迭代 3 命中后敌人立即进入 `recover`（380ms），但 `enemyAttack` 仍保留被化解的招式（如刺击/竖劈），渲染层走的是 `recover && attack !== null` 的「出招后收势」分支：敌人按招式前冲/挥剑姿态（刺击 `rigZ=+0.56` 朝玩家突进）保持一整段收招，看上去像 BOSS 打中了玩家；同时 `sword_combo_hit` 未触发敌人受击抖动。逻辑上掉血是 BOSS 的，所以只有表现反了。
- 玩家侧：`slash` 已有短刀前刺动画（`player.thrust`），`bash` 只有举盾（block 姿态）没有前撞动作。

### 改动
- `src/game/swordplay.ts`：`applyAttack` 命中后进入 `recover` 时清零 `enemyAttack = null`、`enemyVariant = 'normal'`（保留 `enemyResult = 'countered'`），被打断的招式不再延续。
- `src/render/enemy.ts`：新增 `recover && attack === null && result === 'countered'` 分支——剑斗受击后仰 + 被击退（`rigZ` 负向远离玩家、上身后仰、头后仰、持剑臂被打散、披风张开、眼睛变暗），快速起 → 短保持 → 回位（380ms 内）；`sword_combo_hit` 事件触发 `counterFlash`（抖动泛光，盾击 1.15 / 短刀 1）；不再沿用任何出招姿态。
- `src/render/player.ts`：`swordplay.strike.kind === 'bash'` 时播盾击动作（后拉蓄力 → 盾牌向前猛撞 `rigZ +0.42` → 收回）；`slash` 沿用前刺动画。
- `src/main.ts`：`sword_combo_hit` → 顿帧（盾击 0.05 / 短刀 0.034）+ `triggerFlash('gold')` 金色命中闪光 + `+1` 飘字（在敌人头顶），不触发红屏/受击震动。
- 测试：`swordplay.test.ts` 命中后断言 `enemy.attack=null / variant=normal / result=countered / strike.kind`；e2e 追加敌人招式清零、玩家前刺且未受击、金色闪光、无红屏、`+1` 飘字断言。

### 验证证据
- `npm run typecheck`：通过。
- `npm test`：9 文件 **94 项**全过。
- `node scripts/e2e.mjs http://127.0.0.1:5174/`：全部通过（剑斗 19 项）。
- 截图人工检查（`tmp/strike-shots/`，390×844）：硬直 → 短刀命中帧（敌人后仰、+1 在敌人头顶、玩家前冲短刀发光）→ 收招 → 回待机；盾击命中帧（盾牌前撞、敌人后仰幅度更大）→ 回位。无红屏、无受击 UI。
- 未触碰 main / gh-pages 根路径 / 各平台包。

## 迭代 5 — 2026-12-20 08:00Z（智深 msg=60ea34b4：菜单 GAME MODE 溢出、FRENZY 也改上下结构）

### 根因
- 三个模式按钮横排 `flex: 1 1 0` + `white-space: nowrap`；FRENZY 只有标题没有说明（与左右两个上下结构不一致）；手机上系统字号放大（Android WebView font boosting）会把 nowrap 文字撑大，挤出按钮/屏幕并遮挡上方说明文字；320 宽下 SWORDPLAY 标题/说明本来也已超出列宽。

### 改动
- `index.html`：FRENZY 选项改为 `FRENZY`（`modeFrenzyShort`）+ 说明 `2:00 · COMBO RUSH`（`modeFrenzySub`）。
- `locales/en.json` / `zh.json`：新增 `modeFrenzySub`（`2:00 · COMBO RUSH` / `2分钟 · 连段狂潮`），共 105 键键一致。
- `src/style.css`：
  - `html, body` 加 `-webkit-text-size-adjust: 100%; text-size-adjust: 100%`；
  - `.difficulty--mode .difficulty__options` 改 `grid repeat(3, minmax(0,1fr))`；`.diff` 最小高度 44px；标题 `clamp(0.72rem, 3.2vw, 0.82rem)`；说明 `clamp(0.5rem, 2.3vw, 0.56rem)` + `white-space: normal; text-wrap: balance`（允许窄屏折行）；
  - ≤350px：模式按钮高度 40px、标题 0.7rem、说明 0.46rem（320 宽保持单行且菜单总高不变）；
  - 横屏矮屏（max-height 540）：模式按钮仍保持上下结构（`flex-direction: column`）。
- `scripts/e2e.mjs`：默认经典模式断言改为三个模式选项均为「标题+说明」；新增 390/360/320 三档 GAME MODE 布局断言（上下结构、等宽、按钮与文字完整在屏幕内、高度阈值 44/40px、无横向溢出）。

### 验证证据
- `npm run typecheck`：通过；`npm test`：94 项全过。
- `node scripts/e2e.mjs http://127.0.0.1:5174/`：全部通过（含 320×568 菜单元素全部位于视口内、三档 GAME MODE 布局断言）。
- `npm run build:web`：通过。
- 截图核对（`tmp/menu-shots/`、`tmp/recon/menu-before-390.png` / `-320.png`）：390/360/320 剑斗菜单、320/360 经典菜单、844×390 横屏剑斗菜单；三选项上下结构统一、完整无截断。

## 发布交付 — 2026-12-20 08:15Z（智深 msg=8541f5f9「OK 可以发布了」；任务 `#bladebark:#15` 开发/构建侧交付）

- **合并 main**：`feat/swordplay-mode`（`d1b85cd`）fast-forward 合入 `main` 并推 origin；`60744e2` 补 `PUBLISHING.md`「玩法更新记录（2026-12-20：新玩法「剑斗 SWORDPLAY」+ 菜单 GAME MODE 调整）」；`0e1c325` iOS 版本号与 `APPSTORE.md` 记录。最终 main `0e1c325`（工作区 14 张微信 record 截图未混入）。
- **验证（main）**：`npm run typecheck` ✅、`npm test` 9 文件 94 项 ✅、`npm run package:all` 16:16 CST 重打 9 平台 zip（`projects/game/release/`，bundle 见 PUBLISHING/任务 #15 回复）、`npm run e2e:platforms` 全过 ✅。
- **iOS 1.2.0 / Build 5**：pbxproj `MARKETING_VERSION = 1.2.0`、`CURRENT_PROJECT_VERSION = 5`；`npm run ios:sync`（`dist-ios` = `index-3O_7Y0pu.js`，与 gh-pages 预览 / itch 同 bundle）；归档 `ios/App/build/BladeBark-1.2.0-b5.xcarchive` → 导出 `ios/App/build/export-b5/App.ipa`（7,147,950 B，Info.plist 1.2.0 / build 5，bundle sha256 与 dist-ios 一致）；`xcrun altool --validate-app` **VERIFY SUCCEEDED**、`--upload-app` **UPLOAD SUCCEEDED**，Delivery UUID **`2e635e26-77e7-42d7-9fbd-4b2cbd9ccc46`**。
- **交接**：已在 `#bladebark:#15` 把最终 commit / 9 zip 清单 / IPA 与 Delivery UUID 交给 @BBPublish负责人（gh-pages 根路径、各平台更新/提审由发布线执行；微信由 @BB小程序开发 同步 main `60744e2`）。
