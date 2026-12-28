# 设计说明

## 1. UI 安全区与背景块增高

- **选项按钮**：
  - 竖屏 / 横屏分别使用水平 9-slice 边距 `BTN_INSETS=[12,5,12,5]` / `BTN_INSETS_LANDSCAPE=[16,5,16,5]`，选中态切 `ar_button_hover`、未选切 `ar_button_normal`。
  - Label 宽度从 `w-12` 收缩为安全宽度：横屏 `w-40`、竖屏模式 `w-32`、竖屏紧凑四列 `w-28`；配合 Cocos Label `Overflow.SHRINK`，不同设备字体度量下也不会越过金框；四列按钮名/副标题字号分别降为 10.4 / 6.8。
  - 竖屏按钮高 `rowH=44`（原 36/40），水平/垂直间距重新居中（名称 y=+5.2、副标题 y=-5.4）；行背景面板高 `buttonH+4`；DIFFICULTY/ROUND TIME 等分组标题放在行面板间隙中心（338.5 / 397.5）。
  - 横屏按钮高 32（`rowH=34`，`optH=rowH-2`），字号 10.5/7，名称/副标题 y=+3.6/-4.5；分组标题重定位到 173.5 / 230.5；命中区中心不变（烟测点击坐标继续有效）。
- **规则卡片**：竖屏高度 54 → 74、中心 y 181→180；横屏保持 42。徽章中心统一 `h/2 - 11 - badgeR`（竖屏 14、横屏 0），徽章与副标题距上下边约 8–9px 视觉间距；副标题 y=-18.5。说明文字 descY=119，规则卡与说明底板间距紧凑但不重叠。
- **规则条**：放弃带尖角/宝石的 `ar_name_plate`（长句会压到两端宝石且底边视觉偏低），改用 Nocturne `panel_inset`（insets=[10,8,10,8]、opacity 240），文字宽度 `pillW-44` 并用 SHRINK；竖屏 pillY=475 / pillH=30，横屏 pillY=291 / pillH=26；文字在矩形内框中水平/垂直居中。长句（如剑斗规则 “No clock — drain all 10 blood…”）在任何字体下都被限制在底板内。
- **菜单竖屏规则说明**：底板高 48、文字 9.5px/行高 12.5，增加深色描边。

## 2. BOSS 面部缺失修复（双面渲染）

- 根因：Tripo 原始 glTF 材质 `doubleSided=true`；`prepareTripoModel` 创建的 `builtin-unlit` 材质默认背面剔除。BOSS 面部/口腔由单层薄片三角面构成，背面剔除后区域缺失，透出脑后紫红披风与内衬（Blender 预览为双面渲染，因此预览完整）。
- 修复：`Material.initialize({ ..., states: { rasterizerState: { cullMode: gfx.CullMode.NONE } } })`。注意 `Material.overridePipelineStates()` 只对 `MaterialInstance` 生效（对基础 Material 仅 warn 不生效），必须在 initialize 时传入 `states`。
- 效果：BOSS 脸部完整呈现苍白脸、红眼、眉骨、鼻、嘴与獠牙、黑发；不再露底；玩家模型同样双面渲染（原 glTF 亦为 doubleSided）。

## 3. BOSS 刺击动作重做

- 旧问题：起手沿用举剑过头（armRX≈-35° 与劈砍同族），出招时手臂绕 Z 大角度横摆，整体呈现“上举→下劈/斜劈”的观感。
- 新动作（`TripoEnemyView`）：
  - 起手（windup `thrust`）：持剑手收到腰侧，`armR` 目标约 X=75°、Y=+10°、Z=+5°（叠加 idle 偏移），剑身水平指向前方玩家；`armR` 局部 z 平移 `-0.12×w` 继续向后蓄势；左爪前探、身体后倾拧转；剑尖蓄力光球位于身前。视觉上与劈砍的“高举过头”明显区分。
  - 出招（strike `thrust`）：`armR` 目标约 X=60°、Y=+20°、Z=+30°，剑尖保持指向玩家/地面目标；`armR` 局部 z 平移 `+0.26×s` 把手臂与剑整体向前送出，配合根节点 `rigZ+0.58` 突进与躯干前倾，形成直线“戳”出；格挡时手臂后弹（`-0.16*bn`、X/Z 回弹）。
  - 收招：随 `s` 衰减回到待机；`armR` 位置每帧按 rest + `armRShiftZ` 复位，不影响其他招式。
- 剑尖标记 `bladeTip` 仍是 `armR` 子节点，随剑前移/旋转，光球与火星位置自动对齐。

## 4. 兼容性

- 所有调整保持设计坐标、命中区中心与测试点击坐标不变。
- 未改动 `projects/game`、测试断言或游戏数值。
