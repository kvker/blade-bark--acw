# 执行摘要（Pink 角色蒙皮骨骼与动作/面部修复）

完成时间：2026-12-28（UTC）

## 实际产出

### 资源与流水线
- `projects/pink/assets/resources/models/player_tripo.glb`（1,474,424 bytes）：在原有 Tripo 24,851 三角面网格上增加 `body / head / armDagger / armShield` 4 根蒙皮骨骼（原 1,168,844 bytes 未绑定版）。
- `projects/pink/assets/resources/models/enemy_tripo.glb`（1,473,104 bytes）：对 BaseColor 贴图做整体 + 面部区域校色，并增加 `body / head / armR / armL / cape` 5 根蒙皮骨骼（原 1,118,488 bytes 未绑定版）。
- 新增 `projects/pink/blender/tripo/rig_models.py`：Blender 后台绑定骨骼与导出带 skin 的 GLB（玩家按平滑权重；BOSS 按连通组件 + 修正长剑误分给 head 的规则）。
- 新增 `projects/pink/blender/tripo/grade_enemy_texture.py`：GLB 内嵌 BaseColor 的 gamma/饱和度与脸部区域提亮。
- 修复 `process_player.py` / `process_enemy.py` 在未传 preview 参数时的 `sys.argv` 越界 bug（现在可省略第三个预览参数）。

### 运行时代码
- `assets/scripts/render/tripoModel.ts`：新增 `TripoBones` / `setBoneEuler`；`prepareTripoModel` 关闭 `SkeletalAnimation.useBakedAnimation`、收集骨骼、替换 unlit 贴图材质并支持 `colorScale`。
- `assets/scripts/render/tripoPlayer.ts`：保留根节点位移/受击/胜利逻辑，新增 4 骨骼驱动（举盾、蓄力斜刺、短刀化解、盾格挡、盾击、连斩、受击、胜利）；`ShieldMarker` / `DaggerMarker` 挂到手臂骨骼并补偿 0.82 缩放。
- `assets/scripts/render/tripoEnemy.ts`：保留状态机时序与根节点位移，新增 5 骨骼驱动（六种招式差异化持剑/躯干/头/爪/披风动作、格挡回弹、受击后仰、硬直垂剑、狂笑、胜利消散）；`BladeTip` 挂到 `armR`；修复旧版消散姿态被默认姿态覆盖的问题；蓄力光效改紧凑圆形光球；模型放大 1.12×、阴影放大、材质 `colorScale [2.7, 2.55, 2.45]`。

### 文档
- 更新 `projects/pink/README.md`、`projects/pink/AGENTS.md`、`projects/pink/blender/README.md`、`projects/pink/blender/tripo/README.md`（含骨骼命名、绑定方式、校色参数、重生成命令与限制）。

## 验证结果

| 检查 | 命令/动作 | 结果 |
| --- | --- | --- |
| Cocos web-mobile 构建 | `node projects/pink/scripts/build.mjs` | 成功（`execution/logs/build.log`） |
| 纯逻辑测试 | `node projects/pink/tests/run-logic.mjs` | 123 passed / 0 failed（`execution/logs/logic-tests.log`） |
| 浏览器冒烟 | `node projects/pink/tests/browser-smoke.mjs --out /tmp/pink-smoke-final` | 30 passed / 0 failed，无页面/控制台错误（`execution/logs/browser-smoke.log`、`execution/screenshots/smoke/`） |
| 玩家攻击/举盾截图 | freeze 单帧（`anim-player`、`anim-frozen`） | 蓄力、刺出、收招、举盾各阶段清晰；背视角可见短刀（`screenshots/player-attack-and-block.png`、`classic-block-and-counter.png`） |
| BOSS 六招截图 | swordplay 逐招 freeze：windup/strike/recover | 六种招式剑与手臂、披风动作明显不同（`screenshots/enemy-six-windups.png`、`enemy-six-strikes.png`） |
| 剑斗化解/盾击 | 完美拼刀+短刀斩、完美盾挡+盾击 | 命中掉血 10→9，动画正常（`screenshots/swordplay-parry-slash-bash.png`） |
| 胜利与消散 | 自动剑斗 10 次完美化解+斩击直至 BOSS 归零 | `DUEL WON`；BOSS 张臂消散，刀盾狗举刀盾庆祝（`screenshots/victory-vanish-and-dog-celebrate.png`） |
| 面部可读性 | 竖屏/横屏/经典/剑斗/结算截图 | 苍白脸、红眼、獠牙清晰；披风与金饰层次保留（`screenshots/smoke/`、`enemy-face-bright-windup.png`） |
| 参考工程保护 | `git status --short projects/game` | 无输出（未改动） |

## 关键决策

- 不重新消耗 Tripo credits，用 Blender 程序化轻量骨架 + 运行时骨骼姿态解决动作僵硬；不引入完整动画 clip 与 IK。
- 剑（属于 armR）的误分类通过限制 head 的 `|cx|<0.25` 修复；否则挥剑时只有手臂动、剑留在原地。
- Cocos 的 baked animation 默认会忽略实时关节旋转，必须在 `prepareTripoModel` 中显式 `useBakedAnimation=false`。
- 留存旧版消散逻辑的缺陷并顺手修复：原 `TripoEnemyView` 在 vanish 分支设置 rig 变换后又被后面的默认姿态覆盖，导致敌人几乎瞬间消失；现在完整播放旋转/放大/骨骼张臂消散。
- 蓄力光球去掉随骨骼旋转的扁长椭圆条（会被透视放大成遮挡角色的大圆盘），改为紧凑圆形光球。

## 剩余限制

- 骨骼权重来自程序化规则，关节大角度弯曲时会有一定拉伸；没有完整美术骨骼/动画 clip/IK。
- 仅使用 baseColor unlit 贴图，未启用 Normal/ORM PBR 光照与实时阴影。
- Tripo 模型本身姿态是标准站姿；动作由代码程序化驱动，不是手工 K 帧动画。
- itch.io 免费 UI / 场景素材仍已下载评估但尚未接入。
