# 设计说明

## 1. 问题根因

- Tripo 重拓扑模型是单一整体网格，没有手臂/武器/披风分件；此前 `TripoPlayerView` / `TripoEnemyView` 只能移动整个 `rig` 节点，所以动作像“滑动的贴纸”。
- 首次绑定后发现两处问题：
  1. Cocos 导入的 glTF 带 `SkeletalAnimation` 组件，默认 `useBakedAnimation=true`，在没有动画 clip 时关节节点不参与实时蒙皮，旋转骨骼看不到效果；需要在 `prepareTripoModel` 中关闭 baked 模式。
  2. BOSS 分类规则把左侧长剑的连通组件（质心 x≈-0.7、y≈1.6）误分给 `head`，导致摆动手臂时剑留在原地；修正为头部分类限制 `|cx|<0.25` 后，剑与剑柄/护手一起绑定到 `armR`。
- BOSS 面部偏暗来自 BaseColor 贴图本身（苍白脸周围被黑发/暗紫头罩包围）以及运行时亮度不足；此前 `colorScale` 对整体观感提升有限。

## 2. 蒙皮绑定（`blender/tripo/rig_models.py`）

- 全部骨骼为竖直 +Y、roll=0 的单链节点，在 Cocos 中局部轴与角色坐标同向；程序直接用 `setRotationFromEuler` 设置弧度转角度。
- 玩家刀盾狗：在 Blender 中按顶点位置平滑权重分配（`smoothstep`）：
  - `body` 为根；`armDagger` / `armShield` 按 X 方向在 `0.30..0.44` 区间过渡，保证肩部平滑；`head` 在顶部 `y 0.76..0.92` 且 `|x|<0.4` 范围分配。
- BOSS 吸血鬼：按连通组件质心/包围盒分类：
  - `head`：`cy>1.25 && |cx|<0.25 && xspan<0.6 && yspan<0.78 && cz>-0.15`；
  - `armR`：`cx<-0.24 && cy>0.75 && cz>-0.03 && ...`（包含整把剑、金护手、右臂）；
  - `armL`：`cx>0.24 && cy>0.45 && cz>-0.03 && ...`；
  - `cape`：`cz<-0.08`；
  - 其余为 `body`。
- 导出 GLB 带 `skins`，Cocos 导入后生成 `SkinnedMeshRenderer` 与骨骼节点树。

## 3. 运行时骨骼控制（`tripoModel.ts` / `tripoPlayer.ts` / `tripoEnemy.ts`）

- `prepareTripoModel`：统一 layer；遍历节点关闭 `SkeletalAnimation.useBakedAnimation`；按名字收集骨骼；将 glTF 材质替换为 `builtin-unlit`（`USE_TEXTURE` + baseColor 贴图 +可选 `colorScale`）。
- 轴与符号（Cocos `Quat.fromEuler` 顺序下）：
  - X 轴：前后俯仰（正方向朝角色面向的 +Z 摆动）；Z 轴：左右摆动；Y 轴：扭转。
  - 玩家本地坐标经 group 旋转 180°，所以模型 +Z 指向敌人；BOSS 直接面向镜头/玩家。
- 玩家动作由根节点 + 4 根骨骼合成：待机（呼吸/身体微摆/头部转动）；举盾（`armShield` Z 抬起、X 前推，身体微蹲侧倾）；刺击（先回臂外展蓄力，再斜向上前方刺出；根节点前冲 + 躯干扭转）；短刀化解/连斩；盾格挡/盾击；受击与胜利。
- BOSS 动作由根节点 + 5 根骨骼合成：六种招式各自有持剑臂抬起/后引/横举/下沉的差异（按 X/Z 组合，例如突刺 X+0.95/Z+1.30 指向玩家、竖劈 X+1.15/Z+0.55 下劈、diagLeft/diagRight 左右上举后对侧挥落、sweepLeft/sweepRight 低位反向上撩）；同时联动躯干俯仰/扭转、头部看向、另一只爪臂平衡、披风滞后飘动。
- 反馈状态：blocked 时剑与手腕回弹、身体后坐；countered 时双臂上扬外甩、头后仰、披风炸开加抖动；staggered 时垂剑弓背垂头；玩家失败时仰头狂笑（肩/头/披风颤动）；玩家胜利时后仰张臂、披风炸开、旋转上浮缩小消散（修正了旧版消散分支被后面默认姿态覆盖的问题）。
- 标记跟随：玩家 `ShieldMarker` / `DaggerMarker` 挂到 `armShield` / `armDagger`（模型缩放 0.82，标记反向缩放 1/0.82 保持尺寸），`getShieldWorldPosition` 与光晕自然跟随骨骼；BOSS `BladeTip` 挂到 `armR`（局部偏移 `(-0.46, 0.729, 0.596)`），`getBladeTip` 与蓄力光球随剑尖移动；蓄力光效改为紧凑圆形光球（避免随骨骼旋转后被拉成巨大椭圆遮挡角色）。

## 4. BOSS 面部与体型

- 新增 `blender/tripo/grade_enemy_texture.py`：读取 GLB 的内嵌 BaseColor JPEG；整体 gamma 0.84、饱和度 1.10；脸部 UV 区域（`238,18 - 470,226`，1024²）用高斯羽化蒙版额外 gamma 0.72、饱和 1.22；重打包 GLB。
- 运行时 `colorScale [2.7, 2.55, 2.45]`；模型 `MODEL_SCALE=1.12`，阴影同步放大到 `2.3×1.65`。
- 结果：苍白脸、红眼、白色獠牙在暗夜背景中清晰可辨，披风与金饰仍保持暗紫/猩红层次，没有出现泛白过曝或破坏角色风格。

## 5. 兼容与回退

- 新资源仍位于 `assets/resources/models/player_tripo.glb` / `enemy_tripo.glb`，`GameRoot` 预加载路径不变。
- 每个视图保留失败回退到程序化 `PlayerView` / `EnemyView` 的分支；原有状态机时间参数未改。
- 不修改 `projects/game`。
