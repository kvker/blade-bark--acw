# 需求与完成标准 — 剑斗 SWORDPLAY 新模式

## 来源与目标

- Raft 任务 `#bladebark:#11`（来源 `#bladebark:390f1f15` 智深 msg=390f1f15「进来沟通下游戏大版本变更方向」→ BB负责人 交前端接手）。
- 目标：在 `feat/swordplay-mode` 分支上为 Blade & Bark 新增独立玩法模式「剑斗 SWORDPLAY」（拼刀/格挡节奏新玩法），经典 / 狂暴玩法不受影响；开发完成并经智深试玩迭代 5 轮后批准发布（2026-12-20 08:14Z msg=8541f5f9「OK 可以发布了」），由 @BB前端开发 完成开发/构建侧交付，@BBPublish负责人 执行各平台发布。

## 范围

- 主项目 `projects/game`：`src/game/swordplay.ts`（SwordplayEngine）、`src/game/types.ts`、`src/game/timeline.ts`（`generateSwordplayTimeline`）、`src/config.ts`（`config.swordplay`）、`src/main.ts`（模式入口/手势/HUD/事件/结算）、`src/render/{enemy,player,GameRenderer}.ts`、`src/audio/sfx.ts`、`index.html`、`src/style.css`、`locales/{en,zh}.json`（105 键）、`scripts/e2e.mjs`、`README.md`、`PUBLISHING.md`、`APPSTORE.md`、`ios/`（版本号）、`release/`（9 平台 zip）。
- 不触碰经典/狂暴玩法逻辑与数值（旧单测 / 旧 e2e 不回归）。

## 迭代记录（2026-12-20，智深试玩反馈）

- 迭代 1（05:35Z 接手，分支 `de67eb8` / `4bf0544`）：阶段 1 剑斗模式骨架、5 招式方向化解、硬直、HUD、e2e 13 项。
- 迭代 2（05:45Z，msg 21e47c1d / 4b5b3d2f / e9dfc607）：6 招分 3 剑 3 盾五五开、必须从正确一侧键区起手、HUD 武器提示 + 对应侧键高亮（`873bce7`）。
- 迭代 3（06:51Z，msg e65944ec「硬直时候只能攻击一次，其他暂时功能OK」）：硬直只能攻击 1 次、HUD 简化为 ×1 / STAGGER — 1 HIT!（`c3bbfbe`）。
- 迭代 4（07:38Z，msg a7171005「硬直内攻击 BOSS 那一下怎么看起来是我被打」）：命中改为玩家出击 → 敌人受击（`754794d`）。
- 迭代 5（08:00Z，msg 60ea34b4 + 截图）：「菜单 GAME MODE 溢出、FRENZY 也改上下结构」→ 三选项上下结构 + 溢出修复 + `text-size-adjust`（`d1b85cd`）。
- 发布（08:14Z，msg 8541f5f9）：开发/构建侧交付——合并 main（`60744e2` / `0e1c325`）、PUBLISHING 玩法记录、9 平台 zip、e2e:platforms、iOS 1.2.0 / Build 5 上传（Delivery UUID `2e635e26-77e7-42d7-9fbd-4b2cbd9ccc46`）。

## 完成标准

- [x] AC-1: 菜单新增模式入口 SWORDPLAY，可与 CLASSIC / FRENZY 切换并持久化；经典/狂暴规则与默认表现不变（旧单测、旧 e2e 不回归）
- [x] AC-2: 敌人 6 种招式（thrust/chop/diagLeft/diagRight/sweepLeft/sweepRight），按武器分 3 剑 3 盾、出招五五开；方向箭头 ↖ ↑ ↗ → ↙ ↘ + 武器提示 + 对应侧键位高亮；起手动作可区分
- [x] AC-3: 必须从正确一侧键区起手（左半短刀化解剑招 / 右半盾牌化解盾招）并朝箭头方向拖动；「武器 + 方向」都对才判定精准/普通/失败三档；方向对但用错一侧（武器错）算拦截失败，到命中帧掉 1 心；方向错/太晚同样掉心
- [x] AC-4: 只有精准化解造成敌人硬直；每次硬直只能攻击 1 次（短刀 / 盾击 1 格伤害），命中后硬直立即结束、敌人短收招后按原间隔进入下一招，同一次硬直再点无效；打空敌人 10 格血获胜；玩家 3 心掉光失败（阶段 1 不接激励复活）
- [x] AC-5: 剑斗专属 UI：入口说明、左右 1/4 键位布局、敌人血条、玩家心数、出招方向箭头与武器提示、精准化解/命中飘字与音效、硬直提示（×1 / STAGGER — 1 HIT! + 剩余时间条）、结算页（精准化解/攻击次数/最佳记录分桶 swordplay-normal）
- [x] AC-6: 引擎判定单元测试（src/game/swordplay.test.ts 等）全部通过；npm run typecheck、npm test、浏览器 e2e（经典/狂暴/剑斗全部流程）通过
- [x] AC-7: 阶段 1 改动只在 feat/swordplay-mode 分支开发验证、先不发布；后续经智深 2026-12-20 08:14Z 批准统一发布，已 fast-forward 合入 main 并推送
- [x] AC-8: 出招按武器分类、剑招 / 盾招各 50%（先 50/50 抽类别再类内等概率）；原「横扫 ↓」拆为左下斜扫 sweepLeft ↙ + 右下斜扫 sweepRight ↘ 两种盾招
- [x] AC-9: 化解判定必须「武器 + 方向」都对；用错一侧键区（例如盾招从左半起手）不化解（reason=weapon），到命中帧掉 1 心
- [x] AC-10: HUD 箭头旁显示武器提示（DAGGER · LEFT / SHIELD · RIGHT）并高亮正确一侧键位；单测 / e2e / README / artifact 文档同步更新
- [x] AC-11: 迭代 3：每次硬直只能攻击 1 次（掉 1 格血后硬直立即结束、同硬直再点无效、敌人恢复并进入下一招）；HUD 硬直提示简化为 ×1 / STAGGER — 1 HIT! + 剩余时间条；单测 / e2e / README / artifact 同步；其他玩法数值不变
- [x] AC-12: 迭代 4：硬直内攻击表现为「玩家出击 → 敌人受击」（被打断的招式清零 enemy.attack=null/result=countered、敌人受击后仰击退、玩家短刀前刺/盾击前撞、金色命中闪光 + 顿帧 + 敌人头顶 +1，无红屏/受击）；单测 / e2e / README / artifact 同步；玩法逻辑与数值不变
- [x] AC-13: 迭代 5：菜单 GAME MODE 三选项统一上下结构（FRENZY 补说明 2:00 · COMBO RUSH）；修掉 SWORDPLAY 溢出/截断，320/360/390 与横屏 844×390 完整在屏幕内；关闭移动端字号放大（text-size-adjust: 100%）；e2e 同步；玩法逻辑不动
- [x] AC-14: 发布交付（智深 msg 8541f5f9「OK 可以发布了」）：feat/swordplay-mode 合入 main 并推送（60744e2、0e1c325）；PUBLISHING.md 补剑斗玩法更新记录；合并后 main 上 npm run package:all 重打 9 平台 release zip 且 npm run e2e:platforms 通过；iOS 1.2.0 / Build 5 基于 main 的 dist-ios 归档导出 ipa、altool validate/upload 成功并给出 Delivery UUID；artifact 归档
