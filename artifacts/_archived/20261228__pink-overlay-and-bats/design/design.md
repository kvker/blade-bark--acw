# 设计说明

## 1. 全屏黑色蒙版（coverW / coverH）

- 根因：`designRoot` 按 `scale = min(visibleW / designW, visibleH / designH)` 等比缩放并居中；当可见视口宽高比与设计稿（390×844 / 844×390）不同（如 3:4 平板/桌面窗口、16:9/超宽横屏），设计矩形只占中间一部分，原 `MenuBg/ResultBg/PauseBg` 等只用 `designW×designH` 绘制，因此左右或上下露出的 3D 场景没有被压暗。
- 方案：在 `UiLayer` 增加
  - `coverW() = max(designW, width / scale)`
  - `coverH() = max(designH, height / scale)`
  其中 `width/height` 为 `view.getVisibleSize()`（设计分辨率单位），`scale` 为 `designRoot` 缩放；两者给出可见视口在 `designRoot` 本地坐标下的完整跨度。
- 统一应用到：
  - `MenuBg`（含底部深色带）、`PauseBg`、`ResultBg`、`LoadingBg`（节点尺寸与绘制矩形同步用 `coverW×coverH`）；
  - `Flash` / `Damage` 节点及每帧重绘矩形（全屏闪光/受击红屏）。
- 背景节点仍以设计中心 (W/2,H/2) 为基准绘制 `rect(-coverW/2, -coverH/2, coverW, coverH)`，因此设计内容、按钮、命中区与文本位置完全不变，只把蒙版向视口外延扩展。
- 覆盖尺寸在 `build()` 时按当前视口计算，旋转屏幕重建 UI 时自动刷新。

## 2. BOSS 击败蝙蝠剪影

- 原状：`Effects.spawnBats` 每只蝙蝠用 `makeMesh('sphere', color, 0)` 生成一个紫色球体，并做拉伸缩放，视觉上就是一批紫色气团；同时 `spawnVanishBurst` 用 14 个较大的紫色透明球体模拟烟雾，进一步强化「气团」观感。
- 新增 `assets/scripts/render/batMesh.ts`：
  - 按原 `projects/game/src/render/textures.ts` 的 `getBatTexture` 轮廓（canvas 96×96，翼展 ±42px）构造单闭合多边形：左耳 → 头顶 → 右耳 → 右翼上缘二次曲线 → 右翼 4 段锯齿 → 身体底部 → 左翼锯齿 → 左翼上缘 → 左耳外基；归一化为翼展 ±1、耳尖 y≈+0.405、翼底 y≈-0.29（y 向上）。
  - 使用耳切法三角化（支持凹多边形），正反两套三角形都写入同一 Mesh（避免背面剔除导致不同视角不可见），缓存复用。
- `Effects.spawnBats`：
  - 每只蝙蝠为独立 `Bat` 节点，`MeshRenderer` 使用 `getBatMesh()` 与独立透明 unlit 材质（`technique=1`，初始 alpha 236），颜色在 `[0xa070ff, 0x7f5bd8, 0x5a3aa8, 0x3a2468]` 中随机，形成深浅紫色剪影。
  - 动画沿用原版轨迹与节奏：在 BOSS 上方 x/y/z 随机分散出生（新增 y 偏移 -0.25..0.4 避免全部叠在一点），向四周/上方飞散，`flapScale` 对 X 轴缩放模拟扇翅（0.55..1.0），Z 轴随机滚转与摆动，`smoothstep(0.62,1,k)` 淡出，delay 0..0.3s、duration 0.8..1.35s。
  - 尺寸：网格宽 2（±1），节点缩放 `base*0.95`（base 0.26..0.46），实际翼展约 0.49..0.87 世界单位，与原版精灵尺寸相当且清晰可辨。
- `spawnVanishBurst`：球场烟雾从 count 14 / alpha 0.42 / size 0.5–1.1 收缩为 count 7 / alpha 0.24 / size 0.28–0.55、颜色更深；保留闪光、紫色圆环与 26 个火花，维持消散冲击感但不再用大紫球盖住蝙蝠。

## 3. 验证方式

- 宽屏截图：768×1024（3:4 竖屏）与 1280×720（16:9 横屏）下分别截取菜单与失败结算；同时保留 390×844 冒烟截图确认原布局未变。
- 胜利瞬间截图：将经典回合时长临时设为 900ms 触发胜利，在 BOSS 消散 420ms 与随后约 220ms 冻结截图；检查 `renderer.effects.root` 下 `Bat` 节点数（18）与蝙蝠剪影外观。
- 构建、123 项逻辑测试、30 项浏览器冒烟、`projects/game` 未改。
