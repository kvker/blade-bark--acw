# 刀盾狗 · 暗夜拼刀（Blade & Bark）

3D 上下布局的反应拼刀 H5 游戏：血月之下，Q 版刀盾狗背对镜头守夜，正对吸血鬼的刺击与竖劈——看穿前摇、见招拆招，一刀即败，撑满 30 秒获胜。首页可选 **简单 / 普通 / 困难 / 地狱** 四档难度（默认普通）与 **30 / 60 / 120 / 300 秒** 四档对局时长（默认 30 秒；剑斗模式下这一行改为 **BOSS 血量 10 / 20 / 40 / 100 滴**），可按平台打包发布到 **YouTube Playables** 与 **Facebook Instant Games**（隐私政策、条款与门户素材见 `../privacy-site/`、`store/` 与 `PUBLISHING.md`）。

游戏面向海外用户：**界面为英文单语（无任何中文文案）**，并 **100% 面向移动端**——不显示 Enter / 键盘操作说明与按钮键位角标。

## 市场描述（2026-12-22 难度卖点改版）

> 智深指示：所有平台市场描述首行统一强调「这游戏巨难！！！」（海外平台 `This game is brutally hard!!!`），配套高难向图/视频；各平台定稿全文与字数见 `store/listing.md`「难度卖点改版（2026-12-22）各平台定稿文案」。

- 中文：**这游戏巨难！！！** 血月之下，看穿吸血鬼前摇：经典举盾格挡・出刀抢攻，狂暴连段越打越快，剑斗六路滑刀化解后趁 450ms（地狱 225ms）破绽出手；四档难度从简单到地狱，一刀即败。
- English: **This game is brutally hard!!!** Read the wind-up, block his thrust, counter his cleave, or parry six ways in SWORDPLAY and strike the 450 ms stagger (225 ms on Hell). Four difficulties, from Easy to Hell. One hit ends the round.
- 高难素材（HELL 实机截图 / DEFEAT / 225ms·450ms 破绽 + 排版宣传图 + HELL 难度预览视频）在 `store/hard/` 与 `store/crazygames-preview-*.mp4`、`store/y8/gameplay-16x9.mp4`；复现脚本 `scripts/hard-shots.mjs`、`scripts/crazygames-video.mjs` / `scripts/y8-video.mjs`（共用 `scripts/hard-demo.mjs`）。

![菜单封面](store/cover-16x9.png)
![竖劈前摇](store/gameplay-chop-16x9.png)

更多竖屏封面、AI 图标/主视觉与玩法截图见 `store/`（`icon-1024.png`、`keyart-16x9.png`、`cover-9x16.png`、`gameplay-*.png`）；门户文案与尺寸映射见 `store/listing.md`。

## 在线试玩（GitHub Pages）

- 公开链接：**https://kvker.github.io/blade-bark--acw/**（由公开仓库 `kvker/blade-bark--acw` 的 `gh-pages` 分支提供静态站点）。
- `gh-pages` 分支根目录只包含从 `main` 干净构建的 `dist/` 内容（`index.html`、`assets/`）、`.nojekyll` 与说明 README；`main` 分支仍保留源码与工作区文档。
- 更新线上版本：基于 `main` 执行 `npm run check` / `npm run build` 后，将 `projects/game/dist/` 同步到 `gh-pages` 分支根目录并推送；Pages 来源配置为 `gh-pages` /。

## 玩法规则

| 敌人出招（上半屏，正脸朝你） | 你的应对（下半屏，背影） | 判定 |
| --- | --- | --- |
| **刺击**（前摇 0.56s：压低重心、收剑于腰侧、左手前指、剑芒横向拉长） | **点按盾挡**（右侧盾牌按钮） | 命中帧落在我举盾动作进行期间（按下瞬间 → 动作结束）→ 格挡成功 +1，继续对局 |
| **竖劈**（前摇 0.56s：举刀过顶蓄力，与刺击同节奏；劈下瞬发、收招 0.42s） | **点按刺击**（左侧匕首按钮） | 竖劈命中前，只要整个刺击动作进行中（按下瞬间 → 动作结束）→ 抢攻成功 +1，打断敌人（踉跄 0.20s 后按原休息间隔尽快接下一招） |

- **一刀即败**：被刺中、举盾时吃竖劈（破防）、发呆吃竖劈、或刺击撞上敌方刺击，都会立刻结束本局。
- **胜利条件**：撑满一局（默认 30 秒）即「守夜成功」。
- **举盾动作（判定全量）**：点按举盾按钮触发一次举盾动作：抬盾前摇 0.10s → 举盾 0.40s → 落盾收招 0.16s（普通基准，三段随难度倍率缩放）。**三段只是动作表现，判定全量——从按下瞬间到动作结束整段都算格挡**（手跟脑：按下即生效，不被前摇拖慢）；动作结束后回到待机，需要再点按。动作期间不能再次举盾、也不能刺击（点按被忽略、不缓存）；按住按钮只算一次点按，不再持续举盾。
- **刺击（判定全量）**：按刺击有 0.06s 前摇、0.20s 判定窗和 0.30s 后摇（动作表现）；**整个刺击动作期间只要竖劈命中前敌人处于竖劈前摇，就立即抢攻成功**（按下即判定）；刺击动作期间没遇到竖劈就会刺空，后摇期间不能举盾也不能再出刀，乱按会挨打。举盾动作期间点刺击会被忽略（不能盾切刺），刺击动作期间点盾同样被忽略。
- **敌人节奏**：每局动态生成。第一招在 1.1–1.5s 内起手；上一招收招后，空闲 `[最短冷却 450ms, 最长空闲 1400ms]` 再出下一招；刺击 / 竖劈各 50%，每刀独立随机、不限制连续相同招式（可出现全刺击/全下劈）；最后一招必须在结束前 0.2s 完成命中。默认 30 秒约 13–15 招。
- **结算与记录**：显示格挡数、抢攻数、坚持时间与个人最佳（格挡 + 抢攻次数高者优先，相同再看存活时间）。本地用 `localStorage` 保存；在 Playables 环境内只保留本次会话最佳，不调用云端存档与计分接口。

## 玩法模式：经典 / 狂暴 / 剑斗（三模式统一难度 + 时长）

首页规则卡下方新增「玩法模式」选择（点击 / 触控切换，偏好存 `localStorage` 的 `daodun-dog.mode`）：

| 模式 | 说明 |
| --- | --- |
| **经典（默认）** | 现有「传统玩法」完全不变：单刀出招、四档难度 × 四档时长（30/60/120/300s）、规则同上方「玩法规则」。 |
| **狂暴 FRENZY** | 吸血鬼以连段方式连续出招、全程越来越快，并混入「快慢刀」。一刀即败、撑满所选时长获胜（时长 30/60/120/300s 可选，**默认 30s**；不再固定 2 分钟）；难度四档照常可选（简单/普通/困难/地狱；倍率作用在敌人基准前摇/收招与玩家举盾三段上）。 |
| **剑斗 SWORDPLAY** | 方向化解 + 硬直单次攻击：**不计时、至死方休——打空 BOSS 血量获胜，刀盾狗 3 滴血耗尽落败**；第二行选择在剑斗下是 **BOSS 血量档位**（10 / 20 / 40 / 100 滴），难度（缩放剑斗出招节奏与判定窗口）照常可选，默认普通 + 10 滴血。详见下方剑斗章节。 |

> 三种模式的菜单都显示并生效「难度」与第二行选择（默认普通 + 30s 档）；经典 / 狂暴第二行是回合时长（30/60/120/300s），剑斗第二行是 BOSS 血量（10/20/40/100 滴，内部仍映射到 30/60/120/300s 档分桶）；切换模式保留当前选择。

**狂暴规则（参数集中在 `DEFAULT_CONFIG.frenzy`）**

- **连段（波）**：每波连续出招 1–15 刀（权重分布：常见 2–5 刀，小概率长连段一直到 15 刀；随对局进度权重向长连段倾斜，越往后越容易出现 10–15 刀长连段）；一波打完有短休息，再起下一波。
- **间隔**：波内连续出刀**紧密衔接、无间隙**（上一刀收招结束立刻接下一刀起手，`startAt = 上一刀 endAt`）；波与波之间休息 650–1300ms，乘以下面的提速倍率。
- **越来越快**：按整局时长（`roundDurationMs`）线性提速，前摇 / 收招 / 波间休息从 ×1.0 压到 ×0.75；敌人前摇有绝对下限 240ms（保证可读、可格挡）。连段密度也按整局进度铺排（默认 30s 局约 26 刀，120s 局约 110 刀，300s 局约 277 刀）。
- **抢攻解锁与踉跄衔接**：抢攻成功（举手刺击遇竖劈前摇）后立即解除刺击动作的输入锁定，可马上接下一次举盾/刺击（剩余刺击动作仅作表现）；敌人被抢攻后的踉跄最多持续到下一刀起手，不会吃掉下一刀的前摇（连段紧接出刀时前摇仍完整可读）。四档难度自动玩家验证 30s（默认）与 120s 连段全部可解。
- **快慢刀**：每一刀随机带节奏变体——普通约 52%、**快刀**约 24%（前摇 ×0.85，动作短促）、**慢刀**约 24%（前摇 ×1.45，举刀更早到位并停顿颤抖后再落，蓄力音更长）；刺击 / 竖劈都可出现，每刀独立随机、不限制连续相同招式。
- **判定与计分**：与经典一致（判定全量：举盾动作期间格挡刺击、刺击动作期间遇竖劈前摇即抢攻、一刀即败、撑满获胜）；最佳记录按「模式 + 难度 + 时长」单独分桶——经典沿用 `难度-时长`（如 `normal-30s`），狂暴为 `frenzy-难度-时长`（如 `frenzy-normal-30s`），互不覆盖。旧版固定 2 分钟的 `frenzy-难度-120s` 正好等于新键在 120s 桶的键名，老记录直接沿用。
- 调试：`window.__daodun.selectMode('frenzy')`（或 `'classic'`）可切换模式，`getMode()` 读当前模式；`?seed=` 仍可固定时间线。

## 玩法模式：剑斗 SWORDPLAY

菜单第三项模式 **SWORDPLAY**（难度与 BOSS 血量档都可选，默认普通 + 10 滴血 = 原 30s 档；偏好同样存 `daodun-dog.mode` / `daodun-dog.difficulty` / `daodun-dog.duration`）。独立引擎 `src/game/swordplay.ts`（`SwordplayEngine`），经典 / 狂暴不受影响。

- **剑斗不计时（至死方休）**：所选「时长」在剑斗下就是 **BOSS 血量档位**——菜单第二行标签改为 **BOSS HP / BOSS 血量**，四个选项直接显示 **10 / 20 / 40 / 100 HP（滴血）**，不再显示时间；刀盾狗固定 **3 滴血** 不随档位变化。HUD 只显示 BOSS 血量（血条 + `当前/最大` 数字 + 10 等分刻度）与 3 颗心，**没有倒计时**；超时判负已移除（`lossReason` 不再出现 `timeout`），打空 BOSS 血即胜、3 心耗尽即负。内部映射 `SWORDPLAY_HP_TIERS`：10↔30s / 20↔60s / 40↔120s / 100↔300s，最佳记录分桶沿用 `swordplay-难度-时长s`（界面标注血量档，如 `10 HP`）。

- **GAME MODE 菜单**：三个选项（`CLASSIC` / `STANDARD RULES`、`FRENZY` / `COMBO RUSH`、`SWORDPLAY` / `NEW · PARRY & STRIKE`）统一为上下结构（标题在上、说明小字在下），三列等宽 `grid minmax(0,1fr)`；标题字号随视口流体缩放、说明窄屏可折行（320 宽下缩字号保持单行），390/360/320 与横屏 844×390 均不溢出；`html, body` 设 `text-size-adjust: 100%` 关闭移动端系统字号放大（Android font boosting）导致文字撑破菜单。

- **敌人 6 种招式，按武器分 3 剑 3 盾（出招五五开）**（以下为普通基准：前摇 560ms / 收招 420ms，间隔 650–1250ms；随难度缩放见下方剑斗难度表）：每次出招先按 `bladeChance`（默认 0.5）抽剑招 / 盾招，再在类内等概率抽方向。
  - **剑招（短刀，须从左侧键区起手）**：左斜劈 `diagLeft`（左上→右下，箭头 **↖**）、竖劈 `chop`（**↑**）、右斜劈 `diagRight`（右上→左下，箭头 **↗**）。
  - **盾招（盾牌，须从右侧键区起手）**：左下斜扫 `sweepLeft`（箭头 **↙**）、右下斜扫 `sweepRight`（箭头 **↘**）、刺击 `thrust`（**→**）。
- **化解 = 用对手 + 滑对方向**（HUD 箭头直接指向需要滑的方向；朝攻击来向滑，不做逆向）：必须从正确一侧键区按住起手——屏幕左半（短刀键区）化解剑招、右半（盾牌键区）化解盾招——并朝箭头方向拖动。HUD 同时显示武器提示（`DAGGER · LEFT` / `SHIELD · RIGHT`）并高亮对应一侧的键位。方向对但用错一侧（武器错）→ 拦截失败（空挥 `reason: 'weapon'`），到命中帧掉 1 心。键盘调试：Q/W/E = 短刀（↖/↑/↗），方向键 ←/→/↓ = 盾牌，J 连斩、K/空格 盾击。
- **判定三档**（以命中帧 `hitAt` 为基准，且「武器 + 方向」都对才生效；窗口按难度缩放）：**精准化解** `[hitAt - 180ms, hitAt + 60ms]`（普通基准）内化解 → 敌人硬直 **450ms**（原 1.8s 的 25%，按难度节奏倍率缩放 563 / 450 / 338 / 225ms）；**普通化解** `[hitAt - 420ms, hitAt - 180ms)` 内化解 → 挡下但不硬直（敌人收招 380ms）；太早 / 方向错 / 用错手 → 空挥；到命中帧仍未化解 → 掉 1 心（3 心掉光失败）。
- **硬直单次攻击**：只有敌人硬直期间点击左键（短刀）/ 右键（盾击）才会掉血，且**每次硬直只能攻击 1 次**（每次 1 格伤害，`strikeDamage`）：命中后硬直立即结束、敌人短收招（`postBlockRecoveryMs` 380ms）后恢复并按原间隔进入下一招；同一次硬直内再点无效。硬直窗口过期未出手 → 敌人恢复待机/进入下一招，之后再点击无效。HUD 硬直提示为「破绽——攻击一次！ / `STAGGER — 1 HIT!` ×1」+ 硬直剩余时间条（按 450ms 窗口同步缩短、按剩余比例收缩）。BOSS 血量按所选档位为 10 / 20 / 40 / 100 滴（每滴 1 击，10 滴档约 10 次精准化解）；**打空 BOSS 血即胜，刀盾狗 3 滴血耗尽即负**（`defeat` 带受击原因 `impaled` / `sliced`，不播超时）；**不计时、无超时判负**，不接激励复活。招式时间线不再按回合时长截断：先按 `attackCount` 生成招式池，引擎在池子用尽时用同一 RNG 续接补招（`extendSwordplayTimeline`），100 滴血档也不会打一半没招。四档难度 × 30s 档（10 血）各 20 个种子自动对局全部获胜（最坏用时：简单 21.9s / 普通 19.6s / 困难 14.9s / 地狱 10.3s，仍在 30s 内打空）；300s 档（100 血）各 20 个种子同样全部打空（无时限，用时超过 300s 也不判负）；硬直窗口 450ms（难度 563/450/338/225ms）下自动玩家在窗口内立即出手，50 种子 × 4 难度 × 4 血量档复测仍全胜（100 血最坏 212.75 / 189.36 / 141.21 / 93.49s）。
- **命中表现（玩家出击 → 敌人受击）**：被硬直打断的招式立刻作废（快照 `enemy.attack = null`、`enemy.result = 'countered'`），敌人渲染为受击后仰 + 被击退（不延续被化解招式的出招姿态）；玩家左侧短刀前刺 / 右侧盾牌前撞；命中反馈为金色闪光 + 顿帧 + 敌人头顶 `+1` 飘字，不出现红屏/受击震动/掉心。受击后仰/击退**视觉动画只占整段 recover 的前 25%**（`src/render/swordHitReact.ts` 的 `SWORD_HIT_REACT_ANIM_SCALE = 0.25`：普通约 95ms / 380ms，难度等比 119/95/71/48ms）——在 25% 内完成「起（前 16%）→ 保持（至 40%）→ 回位（至 100%）」，之后 `hitReactWeight = 0` 回到中性待机，直到原 recover 结束 / 下一招起手；引擎的 `postBlockRecoveryMs` 等玩法时长不变（视觉加速、数值节奏不动）。
- **HUD（无倒计时）**：剑斗 HUD 只显示敌人标签 + BOSS 血量（`当前 / 最大` 数字与血条，血条带 10 等分刻度：10 血每格 1 滴、100 血每格 10 滴）+ 玩家 3 颗心；没有倒计时/时间进度条（`#sword-timer` 已移除），快照里 `duration` / `remaining` 恒为 0（`elapsed` 仅作已用时间统计）。经典 / 狂暴的 HUD 倒计时与超时结算不受影响。
- **结算与记录**：三格数据显示精准化解（PERFECT PARRY）/ 连斩命中（STRIKES）/ 打掉血量（BLOOD DEALT，如 `0 /100`，不再显示存活时间）；最佳记录分桶 `swordplay-难度-时长s`（10/20/40/100 血分别入 30/60/120/300s 桶，如 `swordplay-normal-30s`），最佳行标注 `PERSONAL BEST · SWORDPLAY · 难度 · 10 HP`。旧版无时长的键 `swordplay-难度` 作为回退兼容：新桶没有记录时读取旧记录（不会丢失），新记录写入后以新桶为准。
- 配置集中在 `DEFAULT_CONFIG.swordplay`；调试：`window.__daodun.selectMode('swordplay')`、`swipe('upLeft', 'blade')`（第二参数为起手键区 `'blade'|'shield'`）、`swordTap('slash'|'bash')`。

| 配置键 | 默认 | 说明 |
| --- | --- | --- |
| `swordplay.enemyHp` / `maxHearts` | `10` / `3` | BOSS 血量（默认 10 = 30s 档；`applyRoundOptions` 按所选档写入 10/20/40/100） / 玩家固定 3 心 |
| `swordplay.windupMs` / `recoveryMs` | `560` / `420` | 每招前摇 / 收招 |
| `swordplay.postBlockRecoveryMs` / `postHitRecoveryMs` | `380` / `420` | 普通化解 / 被击中后的敌人收招 |
| `swordplay.firstAttackMinMs` / `firstAttackMaxMs` | `900` / `1400` | 第一招起手等待区间 |
| `swordplay.gapMinMs` / `gapMaxMs` | `650` / `1250` | 两招之间的间隔 |
| `swordplay.attackCount` | `200` | 初始招式池大小（不再按时长截断）；用尽时引擎通过 `extendSwordplayTimeline` 续接补招（每次 50 招） |
| `swordplay.bladeChance` | `0.5` | 每次出招先抽剑招的概率（0.5 = 剑招 / 盾招五五开；类内等概率抽方向） |
| `swordplay.perfectWindowMs` / `graceMs` | `180` / `60` | 精准化解窗口（命中前 180ms ～ 命中后宽限 60ms） |
| `swordplay.blockWindowMs` | `420` | 普通化解窗口（命中前 420ms 起） |
| `swordplay.swipeCooldownMs` | `120` | 两次滑动最短间隔 |
| `swordplay.staggerMs` | `450` | 精准化解后的敌人硬直时长（原 1800ms 的 25%；按难度节奏倍率缩放 563 / 450 / 338 / 225ms，破绽 HUD 与倒计时条同步） |
| `swordplay.strikeDamage` | `1` | 硬直内单次攻击伤害（每次硬直只能攻击 1 次；命中后硬直立即结束、敌人按 `postBlockRecoveryMs` 收招；其中受击后仰/击退视觉动画只占前 25%，见 `src/render/swordHitReact.ts`） |
| `swordplay.invulnMs` | `500` | 玩家被击中后的短暂无敌 |

**剑斗难度缩放**（`src/game/difficulty.ts` 的 `SWORDPLAY_TIMING_SCALE` / `SWORDPLAY_WINDOW_SCALE`，基准为普通；血量随所选档位 10/20/40/100、心数固定 3 / 每硬直 1 击掉 1 格 / 剑盾五五开不随难度变化）

| 难度 | 节奏倍率（前摇 / 收招 / 收招间隔 / 硬直） | 招式间隔 `gapMin–gapMax` | 窗口倍率 | 前摇 / 收招 | 精准窗口 / 普通窗口 / grace | 硬直 |
| --- | --- | --- | --- | --- | --- | --- |
| 简单 | ×1.25 | 650–1250ms（不拉长） | ×2 | 700 / 525ms | 360 / 840 / 120ms | 563ms |
| **普通（默认）** | ×1 | 650–1250ms | ×1 | 560 / 420ms | 180 / 420 / 60ms | 450ms |
| 困难 | ×0.75 | 488–938ms | ×0.75 | 420 / 315ms | 135 / 315 / 45ms | 338ms |
| 地狱 | ×0.5 | 325–625ms | ×0.5 | 280 / 210ms | 90 / 210 / 30ms | 225ms |

- 简单难度节奏 ×1.25、招式间隔保持基准（不拉长，节奏变化只来自前摇/收招/硬直）；普通化解 / 被击中收招同样按节奏倍率缩放（简单 475 / 525ms、困难 285 / 315ms、地狱 190 / 210ms）。
- 硬直窗口基准 450ms（智深 msg=ae25e579 / #21：架招后等玩家出手的硬直砍到原 1800ms 的 25%）：简单 563ms / 普通 450ms / 困难 338ms / 地狱 225ms（`Math.round(450 × SWORDPLAY_TIMING_SCALE)`）。地狱 225ms 小于常见的 150–250ms 网络/渲染延迟余量，实操极难（仅按需求如实执行，供后续调参参考）。

## 难度选择

首页规则下方有难度单选（支持点击、触控；简单 / 普通 / 困难 / 地狱四档），默认 **普通 + 30s**，选择会记住（`localStorage`，在 Playables 环境内不影响平台存档）。难度按倍率缩放**敌人的出招动画时长（前摇 + 收招）**、对应的前摇提示音长短，以及**玩家举盾动作的三段时长（抬盾前摇 + 举盾 + 落盾收招；判定全量覆盖整段，动作越长覆盖越久）**；随机间隔区间（最短冷却 / 最长空闲）、开局等待、玩家刺击动作与判定规则都保持不变。

| 难度 | 动画时长倍率 | 刺击前摇 | 竖劈前摇 | 刺击 / 竖劈收招 | 举盾 前摇 / 举盾 / 收招（整段格挡） | 手感 |
| --- | --- | --- | --- | --- | --- | --- |
| 简单 | ×2 | 1120ms | 1120ms | 840 / 840ms | 200 / 800 / 320ms（总 1320ms） | 慢放看招，举盾覆盖很长 |
| **普通（默认）** | ×1 | 560ms | 560ms | 420 / 420ms | 100 / 400 / 160ms（总 660ms） | 基准节奏 |
| 困难 | ×0.75 | 420ms | 420ms | 315 / 315ms | 75 / 300 / 120ms（总 495ms） | 反应窗口收紧 |
| 地狱 | ×0.5 | 280ms | 280ms | 210 / 210ms | 50 / 200 / 80ms（总 330ms） | 极速拼刀，靠预判与听声 |

- 判定全量：举盾动作从按下瞬间到动作结束整段都格挡，只要按下后动作结束不早于敌人命中帧即可；刺击动作整段期间遇竖劈前摇即抢攻成功。

- 对局中 HUD 会显示当前难度；结算页个人最佳按「难度 + 时长」分别记录（`daodun-dog.best.v3`，键如 `normal-30s`），最佳记录行会同时标注难度与时长。
- 对局中左上角有暂停按钮（见「暂停与继续」）。
- 倍率定义在 `src/game/difficulty.ts` 的 `DIFFICULTY_SCALE`（经典 / 狂暴）与 `SWORDPLAY_TIMING_SCALE` / `SWORDPLAY_WINDOW_SCALE`（剑斗），改倍率同时更新本表与 `difficulty.test.ts`。

## 对局时长

首页难度下方有第二行单选（与难度一样支持点击、触控与方向键），默认 **30 秒档**；**经典 / 狂暴这一行是 ROUND TIME（回合时长），剑斗下改为 BOSS HP（BOSS 血量档）**——同一份偏好（`daodun-dog.duration`）在剑斗下映射为血量：

| 选项 | 时钟 | 写入 `roundDurationMs` | 说明 |
| --- | --- | --- | --- |
| **30s / 10 HP（默认）** | 0:30 | 30000 | 快速一局：经典约 13–15 招 / 狂暴约 26 刀；剑斗 10 滴血（约 10 次精准化解） |
| 60s / 20 HP | 1:00 | 60000 | 标准长局：狂暴约 55 刀；剑斗 20 滴血 |
| 120s / 40 HP | 2:00 | 120000 | 2 分钟耐力局：经典约 62 招 / 狂暴约 110 刀（旧狂暴默认长度）；剑斗 40 滴血 |
| 300s / 100 HP | 5:00 | 300000 | 5 分钟长局：经典约 130–150 招 / 狂暴约 277 刀；剑斗 100 滴血（不计时，至死方休） |

- 时长档位与四档难度、三种模式自由组合、互不重置；例如 `HELL + 300s（剑斗 = 100 血）` 或 `EASY + 30s` 都可直接开局。默认难度为普通、默认 30s 档（剑斗默认 10 血）。经典 / 狂暴把所选档写入 `roundDurationMs`（狂暴的提速/连段按整局时长线性铺排，撑满即获胜；经典撑满获胜）；剑斗**不计时**（`roundDurationMs` 仍写入档位值便于对照，但引擎不看它），由 `applyRoundOptions` 按 `SWORDPLAY_HP_TIERS` 写入 `swordplay.enemyHp`，打空血胜、3 心耗尽负。
- 难度与时长偏好分别保存在 `localStorage` 的 `daodun-dog.difficulty` 与 `daodun-dog.duration`，刷新后保留；在 Playables 环境内不影响平台存档。
- 最佳记录按「模式 + 难度 + 时长档」分桶（`src/game/best.ts`：经典 `normal-30s`、狂暴 `frenzy-normal-30s`、剑斗 `swordplay-normal-30s`，剑斗的 30/60/120/300s 桶分别对应 10/20/40/100 血；旧键 `swordplay-难度` 回退兼容），避免高时长档的高分让短时长记录永远无法刷新；结算最佳行格式为 `PERSONAL BEST · [模式 ·] 难度 · 时长/血量`（剑斗显示如 `10 HP`）。
- 时长选项定义在 `src/game/difficulty.ts` 的 `DURATION_OPTIONS`，组合函数为 `applyRoundOptions`。

## 操作

| 输入 | 刺击（左下 1/4 中心，短刀键） | 盾挡（右下 1/4 中心，盾牌键，点按生效） |
| --- | --- | --- |
| 触控 / 鼠标 | 点按左下匕首按钮 | 点按右下盾牌按钮（点一次触发一次举盾动作；支持双指同时点按） |
| 菜单 / 结算 | 点按按钮（BEGIN THE VIGIL / 玩法模式 / 难度 / 时长 / PLAY AGAIN / MAIN MENU） | — |

- **移动端优先**：界面不展示 Enter / 键盘操作说明，操作按钮不再显示 A / D 键位角标；**STRIKE / BLOCK 两键在三种模式下统一居中于屏幕左右 1/4（中心 25% / 75%，`left: 25% / 75%` + `translateX(-50%)`，剑斗键位略大略高），底部安全区与多点触控适配；横屏矮屏两侧仍不越界，点按脉冲动画带居中位移不跳位。**
- **英文单语**：`src/platform/i18n.ts` 为唯一运行时英文词典（菜单、HUD、飘字、结算、暂停、按钮 aria），不按语言切换；`<html lang="en">`、页面标题、meta 描述与静态 aria-label 在 `index.html` 中同步维护，全部为英文，运行时 DOM 中无中文字符。
- **暂停按钮**：对局中（倒计时 / 对局阶段）左上角显示圆形暂停按钮（44px，安全区适配；经典 / 狂暴 / 剑斗三模式通用）：不遮挡经典计时器 / 分数 chip、剑斗 BOSS 血条与心形，远离底部左右 1/4 键位的剑斗滑动起手区，点击暂停按钮不会误触发剑斗滑动。
- **隐藏键盘回退**（仅用于调试、可访问性与自动化测试，不在玩家界面展示）：`Enter`/`Space` 开始或重开、`A`/`J`/`←` 刺击、`D`/`K`/`→`/`↓`/`Space` 盾挡、`P` 暂停 / 继续、`Esc` 暂停 / 暂停时继续、`Esc` 关闭结算、难度单选方向键切换。

## 暂停与继续（三模式通用）

- **暂停**：点左上角暂停按钮（或按 `P` / `Esc`）→ 引擎与音效立即冻结（经典 / 狂暴的倒计时与出招、剑斗的出招时间线 / 滑动判定窗口 / 硬直计时全部停止，`elapsed` 不再推进）；显示暂停遮罩（`PAUSED` + 三个明确按钮：**继续守夜 / `RESUME`**（主按钮）、**重新开始 / `RESTART`**、**回主菜单 / `MAIN MENU`**）。点遮罩背景不再恢复（避免误触）。
- **继续**：点 `RESUME`（或 `Enter` / `Space` / `P` / `Esc`）→ 先播放与开局同一个 `countdownMs`（1.5s）的 **3-2-1 准备倒计时**，期间对局、计时、出招**与所有操作输入**（滑窗拖动、STRIKE / BLOCK 按钮、键盘攻击 / 化解 / 格挡键）都冻结、不会入队（预输入拿不到免费架招或格挡；仅 P / Esc 可再次暂停）；倒计时结束显示 `GO` 后恢复，原对局状态（血量 / 心数 / 硬直 / 剩余时间）完整保留。若暂停发生在开局 3-2-1 中，恢复时先跑准备倒计时再继续原倒计时，数字与引擎倒计时保持一致。
- **重新开始**：`RESTART` 直接重开本局（重置所有状态，播放开局倒计时），不触发平台插屏广告（暂停中不触发广告 / 复活）。**回主菜单**：`MAIN MENU` 解除暂停冻结后回到标题菜单（偏好保留）。
- **自动暂停**：切后台 / 标签页隐藏 / 窗口失焦（或平台 `onPause`）自动暂停照旧；玩家主动点的暂停（`pauseByUser`）在切后台回来后**保持暂停**，需玩家自己点继续 / 按 P / Esc；自动暂停回来时平台 `onResume` 可自动恢复。`adPlaying`（广告播放中）时暂停按钮与 `pauseGame` 均无效。
- **按钮可见性**：暂停按钮仅在引擎阶段为 `countdown` / `playing` 且未暂停时显示；菜单、结算、暂停遮罩期间隐藏。

## 配置（`src/config.ts`）

所有节奏与数值集中在 `DEFAULT_CONFIG`，改这里即可调难度：

| 字段 | 默认值 | 含义 |
| --- | --- | --- |
| `roundDurationMs` | `30000` | 单局时长默认值；首页可选 30 / 60 / 120 / 300s 并写入该字段 |
| `countdownMs` | `1500` | 开局 3-2-1 倒计时 |
| `enemy.minCooldownMs` | `450` | 两招之间最短冷却（上一招收招结束后） |
| `enemy.maxIdleMs` | `1400` | 两招之间最长空闲 |
| `enemy.firstAttackMinMs` / `firstAttackMaxMs` | `1100` / `1500` | 第一招起手等待区间 |
| `enemy.thrustWindupMs` | `560` | 刺击前摇（起手 → 命中帧） |
| `enemy.chopWindupMs` | `560` | 竖劈前摇（与刺击一致；刺击=架刀、竖劈=举刀，刺出/劈下瞬发） |
| `enemy.thrustRecoveryMs` / `chopRecoveryMs` | `420` / `420` | 命中后的收招时长（刺击/竖劈总时长一致） |
| `enemy.counterStaggerMs` | `200` | 被抢攻后踉跄（从抢攻成功时刻起算；经典模式下劈被取消、踉跄结束后按原休息间隔尽快接下一招） |
| `enemy.endMarginMs` | `200` | 最后一招命中距回合结束的最小余量 |
| `player.thrustStartupMs` | `60` | 刺击前摇（动作表现；抢攻判定全量覆盖整个刺击动作） |
| `player.thrustActiveMs` | `200` | 出刀发光持续时间（动作表现） |
| `player.thrustRecoveryMs` | `300` | 刺击后摇（仅作表现；未抢攻成功期间不能举盾 / 再次出刀，抢攻成功后立即解锁输入） |
| `player.shieldStartupMs` | `100` | 举盾前摇（抬盾动作表现；判定全量，动作期间都算格挡） |
| `player.shieldActiveMs` | `400` | 举盾持续段（动作表现；判定全量） |
| `player.shieldRecoveryMs` | `160` | 落盾收招（动作表现；期间仍算格挡，动作结束前不能再次举盾 / 刺击） |
| `frenzy.firstAttackMinMs` / `firstAttackMaxMs` | `900` / `1300` | 狂暴第一刀起手等待区间 |
| `frenzy.burstWeights` | 1–15 刀权重表 | 每波连段刀数分布（常见 2–5；含 10/12/15 长连段；随进度向长连段倾斜） |
| `frenzy.restMinMs` / `restMaxMs` | `650` / `1300` | 波间休息（乘提速倍率）；波内连续出刀无间隙（已移除 `burstGap*` / `minHitGapMs`） |
| `frenzy.rampEndScale` | `0.75` | 全程线性提速终点（作用前摇 / 收招 / 波间休息） |
| `frenzy.minWindupMs` | `240` | 狂暴前摇绝对下限 |
| `frenzy.fastScale` / `fastWeight` | `0.85` / `24` | 快刀前摇倍率 / 权重 |
| `frenzy.slowScale` / `slowWeight` | `1.45` / `24` | 慢刀前摇倍率 / 权重（普通权重 = 100 − 快 − 慢 = 52） |

调试：URL 加 `?seed=12345` 可固定本局随机节奏；控制台 `window.__daodun` 暴露引擎、渲染器、时间线与调试方法（`debugPlay([...])`、`setFreeze(true)` 等）。

## 技术方案

- **Vite + TypeScript + Three.js 0.187**：固定机位 3D 场景；竖屏保证角色不被裁切（窄屏自动拉远），横屏展示更完整的祭坛与两侧火把柱；任意宽高比响应式。
- **纯 three.js 程序化资产，不依赖 Blender 或外部资源**：
  - 角色由低多边形基础几何体（球、胶囊、圆锥、棱柱等）+ flat shading 材质拼装：我方是圆滚滚的柴犬刀盾狗（暖棕背 + 奶油肚皮/脸颊、圆润立耳、屁股靠下的小毛球尾，无衣物；鸢形金属盾 + 金边八角星徽、乌木柄宽刃短刀 + 黄铜护手）；敌人是吸血鬼（苍白脸、尖耳、獠牙、红眼、高领红披风、细长血纹剑）。
  - 动作由程序化关键帧与缓动驱动（待机呼吸、蓄力姿态、突刺、竖劈、举盾、格挡后坐、抢攻踉跄、受击倒地、胜利欢呼、得意大笑、化作蝙蝠消散），与判定帧天然同步。
  - 场景：程序化石质祭坛（顶点色扇形拼花）、法阵、月亮与环形山、云层、哥特城堡剪影、枯树、墓碑、铁栅栏、火把柱（点光源 + 火焰精灵 + 余烬）、雾层、萤火与树影；所有贴图（光晕、刀光、法阵、蝙蝠、雾气、粒子）用 Canvas / ImageData 现场生成。
  - 静态装饰物在运行时按材质合并几何体，draw call 约 360、三角形约 2 万，无后处理依赖。
- **纯逻辑引擎（`src/game/engine.ts`）**：不依赖 DOM / Three.js，240Hz 固定步长推进；外部只通过 `setShieldHeld`、`pressThrust`、`step`、事件队列交互，可单元测试、可用种子复现。
- **表现层（`src/render/`）**：`GameRenderer` 负责渲染与镜头（呼吸、震动、推镜、FOV 冲击、顿帧）；`player.ts` / `enemy.ts` 只读取快照与事件来摆姿态，不参与任何判定；`effects.ts` 负责刀光、冲击环、火花、烟尘、蝙蝠；`world.ts` 负责场景与灯光。
- **音效（`src/audio/sfx.ts`）**：纯 WebAudio 合成，无音频文件——格挡金属泛音、抢攻破空、刺击 / 竖劈的差异化前摇提示、命中低音、倒计时、胜利琶音、失败下行音与夜风 / 低鸣氛围声；首次用户手势解锁（手势内立刻 `resume()` + 静音 BufferSource，兼容 iOS Safari/WKWebView；恢复游戏/回到前台时自动 `resume()`，覆盖 Safari 的 `interrupted` 状态；单个 BGM 声部失败不影响其余声部，解锁异常会完整清理以便下次手势重试；后台节流后跳过错过的小节）。
- **背景音乐（BGM，`src/audio/sfx.ts`）**：同样纯 WebAudio 实时合成的吸血鬼/哥特风格循环配乐（D 小调、72 BPM、16 小节无缝循环，约 53 秒）——管风琴和弦与后半段主旋律、合唱铺底、低音踏板、定音鼓、羽管键琴分解和弦、教堂钟声，外加程序化大教堂混响；音轨经过总增益，暂停/静音/平台静音联动自动生效。菜单底部有 `♪ MUSIC ON/OFF` 开关（偏好存 `daodun-dog.music`，默认开启，`window.__daodun.getMusicEnabled()` 可读）。
- **界面（`index.html` + `src/style.css` + `src/main.ts`）**：单页原生 DOM/CSS，半透明玻璃质感按钮、渐变描边标题、飘字、闪光 / 受伤红边、结算卡片、暂停遮罩；系统字体，无需外链字体。
- **TapTap H5 广告（激励视频）**：`GAME_PLATFORM=taptap` 构建目标；宿主自动注入全局 `tap`，不加载外链 SDK；H5 仅支持激励视频且无需 `adUnitId`（`tap.createRewardedVideoAd({ orientation: 'landscape' })`）。失败结算页玩家主动点击「观看视频复活」→ 完整观看（`onClose` `isEnded === true`）后复活继续本局（保留时间与得分，单局一次）；首次 `show()` 失败会 `load()` 后重试一次，中途关闭/无填充/报错静默降级不阻塞游戏。非 TapTap 宿主自动隐藏按钮。广告开通前提与后台待办见 `PUBLISHING.md`。
- **目录结构**：

```text
src/
├── config.ts              # 全部可调参数（普通难度基准值）
├── main.ts                # 启动、输入、UI 状态机、平台生命周期、调试入口
├── style.css              # 界面、动效、响应式
├── game/
│   ├── types.ts           # 快照 / 事件 / 时间线类型
│   ├── rng.ts             # mulberry32 确定性随机
│   ├── timeline.ts        # 每局随机出招时间线生成
│   ├── engine.ts          # 拼刀判定与回合状态机（纯逻辑）
│   ├── timeline.test.ts
│   └── engine.test.ts     # 连同 difficulty / frenzy / swordplay / best / timeline / ads / taptap 共 117 条单元测试
├── render/
│   ├── layout.ts / palette.ts / easing.ts / materials.ts / textures.ts
│   ├── particles.ts       # 点精灵粒子池（自定义 shader）
│   ├── effects.ts         # 刀光、冲击、火花、烟尘、蝙蝠
│   ├── player.ts          # 刀盾狗模型与程序化动作
│   ├── enemy.ts           # 吸血鬼模型与程序化动作
│   ├── world.ts           # 场景、灯光、火把、雾、环境粒子
│   └── GameRenderer.ts    # 渲染入口、相机、特效调度
├── audio/sfx.ts           # WebAudio 合成音效与程序化 BGM
└── platform/
    ├── adapter.ts         # 平台适配层：生命周期、暂停/恢复、静音、游戏事件、插屏/商业广告（按构建目标切换）
    ├── i18n.ts            # 运行期从 dist/i18n.json 读取语言配置（GAME_LOCALE=en|zh；缺失回退 en）
    ├── ads.ts             # 插屏频率控制纯函数（每 2 局、间隔 ≥30s）
    ├── youtube.ts         # YouTube Playables SDK 安全封装（含 ads.requestInterstitialAd）
    ├── facebook.ts        # Facebook Instant Games SDK v8.0 安全封装（含插屏广告）
    ├── crazygames.ts      # CrazyGames SDK v3 安全封装（midgame 广告、gameplay 事件、muteAudio）
    ├── poki.ts            # Poki SDK v2 安全封装（gameLoadingFinished、gameplay 事件、commercialBreak）
    ├── y8.ts / gamemonetize.ts  # Y8 / GameMonetize SDK 安全封装
    ├── gamedistribution.ts # GameDistribution SDK 安全封装（GD_OPTIONS 事件转发、pre-roll/mid-roll showAd、rewarded 仅 WATCH_COMPLETE 发奖）
    ├── taptap.ts          # TapTap H5 小游戏激励视频封装（宿主注入 tap、无 adUnitId、isEnded 才发奖）
    └── i18n.ts            # 运行期多语言文本加载（GAME_LOCALE=en|zh）
locales/
├── en.json              # 英文文本配置（页标题/描述 + 全部界面文案）
└── zh.json              # 简体中文文本配置（键与 en 完全一致）
platforms/
└── facebook/fbapp-config.json  # Instant Games 配置（打进 Facebook 包根目录）
scripts/
├── build-platform.mjs     # 按平台构建，读取 my-ai-config/aksk/daodun-dog.jsonc 的广告位 ID
├── package.mjs            # 按平台做上传前检查 + 打 zip（5 平台）
├── generate-art.mjs       # gpt-image-2 生成 store/ 图标与主视觉
├── taptap-promo.mjs       # TapTap 16:9 宣传图（主视觉+字标；默认纯标题版，--full 完整排版版）
├── wechat-cover.mjs       # 微信小游戏通用素材封面 650×250（纯画面主视觉，无文字，JPG ≤75KB）
├── crazygames-video.mjs   # 生成 CrazyGames 预览视频 16:9 / 2:3
├── shots.mjs              # 关键状态截图冒烟（store/tmp）
├── store-shots.mjs        # 生成 store/ 门户封面与实机截图
├── e2e.mjs                # 触控 / 隐藏键盘回退端到端冒烟 + 全界面无中文扫描
└── platform-e2e.mjs       # mock SDK 校验全平台生命周期、插屏广告与 TapTap 激励视频复活
```

## 常用命令

```bash
npm install --registry=https://registry.npmmirror.com   # 首次安装依赖
npm run dev            # 本地开发 http://127.0.0.1:5173
npm run test             # 引擎 / 时间线 / 难度 / 模式（狂暴/剑斗）/ 剑斗硬直窗口与受击动画权重 / 最佳记录分桶 / 广告策略 / TapTap 激励视频单元测试（141 条）
npm run typecheck        # TypeScript 严格检查
npm run build            # 类型检查 + 构建 YouTube 版 dist/
npm run build:facebook   # 类型检查 + 构建 Facebook 版 dist-facebook/（读取 jsonc 广告位 ID）
npm run preview          # 预览生产构建 http://127.0.0.1:4173
npm run e2e              # 端到端冒烟（需先启动 dev 或 preview；含无中文扫描）
npm run shots            # 关键状态截图（输出 store/tmp/）
npm run package          # 同 package:youtube
npm run package:youtube  # 构建并打包 release/daodun-dog-playable.zip
npm run package:facebook # 构建并打包 release/daodun-dog-facebook.zip（zip 根目录含 fbapp-config.json）
npm run package:crazygames # 构建并打包 release/daodun-dog-crazygames.zip（CrazyGames SDK v3）
npm run package:poki     # 构建并打包 release/daodun-dog-poki.zip（Poki SDK v2）
npm run package:itch     # 构建并打包 release/daodun-dog-itch.zip（无平台 SDK）
npm run package:taptap   # 构建并打包 release/daodun-dog-taptap.zip（默认 GAME_LOCALE=zh，其余平台默认 en）
npm run package:gamedistribution # 构建并打包 release/daodun-dog-gamedistribution.zip（GameDistribution SDK，英文）
npm run package:all      # 依次产出全部 9 个平台压缩包（youtube / facebook / crazygames / poki / itch / taptap / y8 / gamemonetize / gamedistribution）
npm run e2e:platforms    # mock SDK 校验各平台生命周期、游戏事件与广告（含 Y8 / GameMonetize / GameDistribution；需先打包）
npm run build:ios        # Capacitor iOS 纯离线构建（dist-ios/，无平台 SDK）
npm run ios:sync         # 构建并同步到 ios/App/App/public
npm run ios:xcode        # 打开 ios/App/App.xcodeproj（需 macOS + Xcode）
node scripts/crazygames-video.mjs  # 生成 CrazyGames 预览视频（需先 build:itch）
cd douyin && npm run build        # 抖音小站独立子工程构建（dist-douyin/，独立 three r160，不影响其他平台）
```

## YouTube Playables 对接与合规要点

| 要求 | 实现 |
| --- | --- |
| SDK 必须先于游戏代码加载 | `index.html` 头部用 `<!--PLATFORM_SDK-->` 占位，由 `vite.config.ts` 按 `GAME_PLATFORM` 注入 `https://youtube.com/game_api/v1`，位于游戏模块之前；打包脚本校验顺序且不含 Facebook SDK |
| `firstFrameReady` / `gameReady` | 加载屏展示时调用 `firstFrameReady()`；两帧后菜单可交互时调用 `gameReady()`；均只调用一次 |
| 暂停 / 恢复 | 注册 `ytgame.system.onPause` / `onResume`：暂停时冻结引擎与动画、静音并显示遮罩；恢复时继续。仅在非 Playables 环境启用 `visibilitychange` 本地暂停回退 |
| 静音联动 | 用 `ytgame.system.isAudioEnabled()` 初始化，并监听 `onAudioEnabledChange` 调整主增益；无自建全局静音按钮 |
| 语言 | 面向海外用户，界面固定英文单语（`lang="en"`），不做语言检测与切换；运行时 DOM / aria / title / meta 均无中文字符 |
| 响应式 | 不锁定方向；支持 9:32 → 32:9 任意宽高比；窗口缩放不丢状态；`resize` / `ResizeObserver` 触发相机与渲染尺寸更新 |
| 输入与移动端 | 触控与鼠标通过 Pointer Events 完整支持；支持多点触控（双指同时点按盾与匕首）；不调用 `preventDefault()` 处理 `Esc`，结算 / 暂停遮罩可用 `Esc` 关闭；界面不展示 Enter / 键盘说明与键位角标，键盘仅作隐藏回退 |
| 资源与网络 | 全部资产在包内（无字体 / 图片 / 音频 / 分析请求），仅加载必需的 SDK；Vite `base: './'` 全部相对路径 |
| 体积与性能 | 初始包约 670 KiB（gzip 约 175 KiB），远低于 30 MiB 上限；JS 单文件约 634 KiB（gzip 169 KiB，低于 30 MiB 硬限制；略高于 512 KiB 的 SHOULD 建议值）；无头 Chrome 1280×720 实测约 60fps，约 360 draw calls / 2.1 万三角形，DPR 与像素总量有上限保护 |
| 存档 / 计分 | 未使用云端存档与 `sendScore`；难度/时长偏好与分难度+时长个人最佳仅本地 `localStorage`（平台环境内最佳为会话内记录），不会与平台最高分产生不一致 |
| 广告变现 | 结算后每 2 局请求一次 `ytgame.ads.requestInterstitialAd()`（最短间隔 30 秒）；无库存 / 失败静默跳过；pre-roll 由 YouTube 平台处理 |
| 页面结构 | `index.html` 位于包根目录；无外链、无分享入口、无退出按钮、无仿冒平台控件 |

### 上传前

1. `npm run package:youtube` 生成 `release/daodun-dog-playable.zip`（zip 根目录即 `index.html`）。
2. 在 [Playables Developer Portal](https://youtube.com/playables_portal) 新建游戏并上传压缩包；标题、描述、分类、年龄分级问卷草稿与缩略图映射见 `store/listing.md`，逐步操作见 `PUBLISHING.md`。
3. 用官方 SDK Test Suite 验证 SDK 集成后再提交审核。上传、审核与发布需要你的开发者账号与 Partner Manager 流程，本仓库只负责产出可提交包与本地验证。

## Facebook Instant Games 对接

- 构建：`npm run package:facebook` 生成 `release/daodun-dog-facebook.zip`；zip 根目录包含 `index.html`、`fbapp-config.json`、`assets/`，头部注入 `https://connect.facebook.net/en_US/fbinstant.8.0.js`，不含 YouTube 脚本。
- 生命周期：`FBInstant.initializeAsync()` → `setLoadingProgress(100)` → 两帧后 `startGameAsync()`；`onPause` / `onResume` 冻结与恢复对局；非 Facebook 环境 2 秒超时兜底为普通网页模式。
- 广告：结算后每 2 局请求一次插屏（最短间隔 30 秒），调用 `FBInstant.getInterstitialAdAsync(placementId)` → `loadAsync()` → `showAsync()`；`placementId` 来自 `my-ai-config/aksk/daodun-dog.jsonc` 的 `FACEBOOK_INTERSTITIAL_PLACEMENT_ID`（环境变量 `FB_INTERSTITIAL_PLACEMENT_ID` 可覆盖）。为空时不发起广告请求；不阻塞游戏。
- 上传与审核步骤见 `PUBLISHING.md`；隐私政策 / 条款见 `../privacy-site/`。

## 抖音小站（独立子工程）

- 位置：`douyin/`，独立配置、独立依赖（本地 three@0.160.1 / r160）与独立产物 `dist-douyin/`，不修改根项目任何现有平台文件；详见 `douyin/README.md`。
- 场景：`scenes/feed.js`（Feed 仅独立单击 + 平台主按钮）与 `scenes/detail.js`（完整拼刀玩法）分离；界面全部 Canvas 绘制，安全区/避让、生命周期、Ready 与云存档走 `dy`，音效为包内离线 44.1kHz MP3。
- 构建与校验：`cd douyin && npm run build`；官方 CLI `check` / `preview` / `pack` 需先 `douyin-interact-bridge-cli login` 授权，未授权前仅完成本地构建与现有平台回归。未执行 `upload` / `publish`。

## 已知限制与后续可扩展

- JS 单文件 634 KiB（gzip 169 KiB）高于 512 KiB 的 SHOULD 建议值但远低于 30 MiB 硬限制；若门户实测有异议，可再按 Three.js 子模块拆包。
- 角色为程序化几何体，追求低多边形风格与清晰剪影，没有 Blender 雕刻级细节；后续若想升级美术，只需用 GLB 重写 `PlayerView` / `EnemyView`，逻辑层、判定帧、UI 与音频都不用改。
- 只有一种敌人（吸血鬼）和两种招式；`timeline.ts` 的 `AttackType` 与 `enemy.ts` 的姿态分支可按同样模式扩展新招式或新皮肤。
- 已有四档单局难度（简单/普通/困难/地狱）与四档时长（30/60/120/300s）可选，没有做多局递增曲线；可在 `generateTimeline` 外层按局数缩放 `minCooldownMs` / `maxIdleMs`。
- 界面仅英文（面向海外用户）；若后续需要其他语种，可在 `src/platform/i18n.ts` 基于英文词典重新扩展。
- 结算页插屏广告用于 YouTube / Facebook / CrazyGames / Poki / Y8 / GameMonetize；GameDistribution 按 GD 规范改为用户手势触发：首次从菜单开始为 pre-roll、结算页「再来一局 / 回主菜单」为 mid-roll（不自动在结算页弹出）；激励视频按钮在 TapTap H5 宿主（`tap.createRewardedVideoAd` 可用）与 GameDistribution（`gdsdk.showAd('rewarded')` 且收到 `SDK_REWARDED_WATCH_COMPLETE`）的失败结算页提供「观看视频复活」（单局一次）；Facebook 插屏位 ID 待门户创建后回填 jsonc 并重新打包，否则 Facebook 包不会发起广告请求。
- 隐私政策/条款站点（`../privacy-site/`）等待 GitHub 公开仓库 `kvker/daodun-dog-pages` 创建后推送上线；门户后台登录、上传与审核需用户配合。

## 多语言文本配置（按构建加载，非游戏内切换）

- 文案源：`locales/en.json`、`locales/zh.json`（键完全一致，`npm run test` 校验）。
- `GAME_LOCALE=en|zh` 选择打包语言；`npm run build:taptap` / `package:taptap` 默认 `zh`，其余平台默认 `en`，可显式用 `GAME_LOCALE=en|zh` 覆盖。
- 构建插件把对应配置输出到 `dist/i18n.json`（开发/预览也可通过 `/i18n.json` 访问），游戏启动时 `loadLocaleConfig()` 读取并应用，未加载成功时回退到 `locales/en.json`。
- `scripts/taptap-shots.mjs` 使用中文 TapTap 构建生成 1920×1080 中文实机截图（`store/taptap/zh/`）。
- `scripts/taptap-promo.mjs` 用 HTML 排版 + Playwright 渲染 TapTap 16:9 宣传图（`store/taptap/zh/cover-1920x1080.jpg`、`store/taptap/cover-1920x1080.jpg`，1920×1080 JPEG <2MB）：主视觉底图 `store/raw/taptap-promo-hero-16x9.png`（gpt-image-2，提示词 `store/raw/taptap-promo-hero.prompt.txt`）+ 标题字标 + 装饰边框；**默认纯标题版**（TapTap 机审：宣传图除完整游戏标题外不能有多余文字），`--full` 为含眉标/副标题/印章/卖点卡的完整排版版（仅供其它允许卖点文字的渠道）；`zh`/`en` 单出，`--keep-png` 保留 PNG 母版到 `store/tmp/`。
- `scripts/wechat-cover.mjs` 生成微信小游戏「通用素材封面」：`store/wechat/cover-650x250.jpg`（650×250 直角 JPG ≤75KB，上传用）+ `store/wechat/cover-650x250@2x.png`（1300×500 母版）；底图 `store/raw/wechat-cover-hero.png`（提示词 `wechat-cover-hero.prompt.txt`），**纯画面无文字/图标/logo/暗色蒙版**（微信规范：左侧 216×250 辅助图形、右侧 434×250 主图形）。
