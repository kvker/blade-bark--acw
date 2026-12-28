# 设计说明（UI 主题更换）

## 1. 素材分工

| 素材 | 使用位置 |
| --- | --- |
| Ashen Relic | 菜单 logo 旁王冠、规则说明/规则牌底板（name_plate）、模式/难度/时长选项与主按钮（wide normal / hover）、音乐与暂停小按钮、经典 HUD 计时牌底板与图标、Boss 血条框/填充、生命宝珠、暂停/结算大面板、暂停/重试/主菜单按钮、Callout 之外的装饰（divider/crown/skull） |
| Nocturne | 菜单规则卡片后的行背景（已改回深色底板）、规则卡片内嵌框/HUD 小信息块/结算统计框（panel_inset）、次要按钮（button_secondary_normal）、计时条（progress_track / progress_fill） |
| Bevelwick Lite | 菜单顶部两张规则卡片面板（bw_gothui_panel_gothic） |
| Gotfridus | Logo、开始/暂停/结算主按钮、模式/难度/时长大数字、计时/统计数字、倒计时、Callout、操作 pads 标签等展示型文字 |
| 合成素材 | `ui_pad_strike.png` / `ui_pad_block.png` = Ashen Relic `action_button_blank` + `icon_sword` / `icon_shield`（PIL 合成，保持 200×200，用于底部 STRIKE / BLOCK 圆形按钮） |

## 2. 运行时主题加载与渲染（`assets/scripts/ui/theme.ts`）

- `GameRoot.onLoad` 在启动 `boot()` 前并行加载角色 Prefab、`ui/art/*` 的 24 张图片（逐 key `resources.load('ui/art/<key>', ImageAsset)`）与 `ui/fonts/Gotfridus`（`Font`）；任一失败仅 `console.warn`，`pending` 计数完成后仍启动，缺失的图片 `makeSkinSprite` 返回 null，对应位置退回原 Graphics 绘制。
- `makeSkinSprite(parent, key, w, h, opts)`：创建 `UITransform` + `Sprite`，先设置 `sizeMode=CUSTOM` 再赋 `SpriteFrame`，最后强制 `setContentSize(w,h)`（修正 Sprite 赋值时按纹理原始尺寸覆盖节点大小的坑）；支持：
  - `opts.insets = [left, top, right, bottom]` → `Sprite.Type.SLICED`，边距按设计像素给出，用来在保留金框/角饰的前提下适配窄按钮与竖屏小卡片；
  - `opts.fill` → `Sprite.Type.FILLED`（水平），更新 `fillRange` 实现 Boss 血条与计时条；
  - 默认 `setSiblingIndex(0)` 插到父节点最底层，确保文字/图标/图标子节点在皮肤之上；`back:false` 时置顶（如暂停骷髅图标）。
- 字体：`widgets.createLabel` 检测 `fontFamily === 'Gotfridus'` 并读取 `uiTheme.displayFont()`，成功则 `useSystemFont=false; label.font=font`，否则回退 `Georgia`。子文案与说明保持系统字体保证可读性。

## 3. 布局、居中与防溢出

- 保留 `UiLayer` 原设计坐标与 `hitRegions`：竖屏 390×844、横屏 844×390，所有按钮/点击区域尺寸与中心不变，因此既有 smoke 点击坐标继续有效。
- 关键间距修正（按 9-slice 纹理可见区重新校准）：
  - 选项按钮 `BTN_INSETS=[16,5,16,5]`，名称/副标题分两行，行高适配 36px（竖）/30px（横），文字都在钮面金框以内；`SWORDPLAY`、`NEW · PARRY & STRIKE` 不再顶边/压边。
  - 主按钮/次要按钮 `PRIMARY_INSETS=[30,8,30,8]`、`GHOST_INSETS=[22,8,22,8]`，保证 36–52px 高的按钮内有足够暗色填充区域容纳文字；暂停/结算/开始按钮文字不再压在上下描边上。
  - 菜单规则牌（name_plate）水平切片 `insets=[38,4,38,4]`；音乐小按钮 `[22,5,22,5]`；规则卡 `[14,9,14,9]`；小信息块（HUD chips/提示牌）统一在 28–34px 高的框内保留 ≥16px 文字区。
  - 经典 HUD 计时牌：王冠图标左侧，`28` 与单位 `s` 作为整体在牌面内水平居中（数字 x≈-4、单位 x≈20/15），进度条置于牌面内底部；计时牌高度 46/58 内数字字号 21/27。
  - 剑斗 HUD：Boss 血条按 1000×140 原比例加高到 28/34px 并保留 22px 边距切片，血填充与框同高（避免原 24px 压缩后只剩细线）；三颗心改为 28px 生命宝珠并在血条下方对齐；出招提示的武器牌加宽到 164×28，图标与文字按可见内容整体居中，`DAGGER · LEFT` 不再贴边。
  - 暂停卡片横屏高度 250→288，标题/提示/按钮按 28/28/10px 重新排布，第三颗按钮不再掉出卡片底；竖屏间距保持。
  - 结算统计面板 `statsH` 竖 74/横 56，使用 Nocturne 内嵌框 `insets=[12,10,12,10]`，数字与标签分上下两行居中，标签不再压在面板底边金线上；结算按钮/标题/副标题按测试/截图校对居中。
  - 菜单竖屏规则说明增加 358×(noteH+4) 深色圆角底板（透明度 168、金线 70）并给文字加深色描边，避免说明文字直接叠在 3D 场景/BOSS 脸上看不清；`MenuNote` 仍保持居中。
- 结算揭示延迟（`resultTimer`）改用 `uiDt`（真实帧间隔、上限 0.25s）而非被钳制的 `rawDt`，并在进入 `result` 时立即隐藏 HUD，低帧率设备/SwiftShader 冒烟下结果卡按真实时间出现，避免测试与体验被拖慢；该调整不改变任何战斗判定。

## 4. 保留的已知限制

- 未接入 itch.io 场景素材（墓园/城堡低模），仅替换 UI；3D 场景仍为原程序化世界。
- 9-slice 边距是按当前设计尺寸手动校准的近似值；若后续改动按钮/面板设计尺寸，需要同步调整 `UiLayer` 中常量与局部 `insets`。
- Gotfridus 为展示型哥特字体，小字号（≤8px）不用于正文/说明，说明类文案保留系统无衬线体。
