# 执行摘要（全屏蒙版与 BOSS 击败蝙蝠）

完成时间：2026-12-28（UTC）

## 实际产出

- `projects/pink/assets/scripts/ui/UiLayer.ts`
  - 新增 `coverW()` / `coverH()`：按可见视口 `width / scale`、`height / scale` 取覆盖尺寸。
  - `MenuBg`（含底部深色带）、`PauseBg`、`ResultBg`、`LoadingBg`、`Flash`/`Damage` 节点及每帧重绘都改用覆盖尺寸；原有设计坐标、内容布局、按钮命中区不变。
- `projects/pink/assets/scripts/render/batMesh.ts`（+ `.meta`）
  - 新增蝙蝠剪影网格：按原 `projects/game` 的 `getBatTexture` 轮廓（身体 + 双耳 + 锯齿双翼）构造闭合多边形并耳切三角化，双面三角形兜底，缓存 Mesh。
- `projects/pink/assets/scripts/render/effects.ts`
  - `spawnBats` 由球体粒子改为 `Bat` 节点 + `getBatMesh()` + 独立透明 unlit 材质；18 只深浅紫色蝙蝠剪影，带 y 起点分散、扇翅、滚转摆动与淡出。
  - `spawnVanishBurst` 球体烟雾收缩为 7 个、alpha 0.24、尺寸 0.28–0.55、颜色更深；保留闪光/圆环/火花。
- 文档：`projects/pink/README.md`、`AGENTS.md` 补充全屏蒙版与蝙蝠网格说明（同时更新音频段）。

## 验证结果

| 检查 | 命令/动作 | 结果 |
| --- | --- | --- |
| Cocos web-mobile 构建 | `node scripts/build.mjs` | 成功（`execution/logs/build.log`） |
| 纯逻辑测试 | `node tests/run-logic.mjs` | 123 passed / 0 failed（`execution/logs/logic-tests.log`） |
| 浏览器冒烟 | `node tests/browser-smoke.mjs --out /tmp/pink-smoke-final2` | 30 passed / 0 failed，无页面/控制台错误（`execution/logs/browser-smoke.log`）。前一次运行在 SwiftShader 下剑斗精准化解轮询超时（27/30），重跑通过；留档 `browser-smoke-run1-flaky.log` |
| 宽屏竖屏 768×1024 | `screenshots/wide-768x1024-menu.png`、`wide-768x1024-result.png` | 3:4 比例（可见视口比设计稿更宽）下菜单与失败结算的深色蒙版覆盖到左右边缘，无未压暗露边；设计内容居中、命中区不受影响 |
| 宽屏横屏 1280×720 | `screenshots/wide-1280x720-menu.png`、`wide-1280x720-result.png` | 16:9（比 844×390 更高）下菜单与结算蒙版覆盖到上下边缘，全屏压暗 |
| 原始手机比例 390×844 | `projects/pink/tests/browser-smoke.mjs` 输出（menu/result/game） | 布局与命中区保持原样，30 项冒烟通过 |
| 胜利蝙蝠 | `screenshots/victory-bats-1.png`、`victory-bats-2.png`、`victory-bats-zoom.png`、`execution/logs/overlay-bats-verify.log` | 胜利后 420ms 检查 `activeBatNodes=18`；截图可见清晰双耳+锯齿翼蝙蝠剪影成群向上散开并扇翅，不再是球体气团；`errors=[]` |
| 胜利结算 | `screenshots/victory-result.png` | 胜利结算正常显示，无页面错误 |
| 参考工程保护 | `git status --short projects/game` | 无输出（未改动） |

## 说明

- 3D 场景本身仍铺满 canvas；本次只扩展 UI 压暗层的覆盖范围，不改变相机取景或 3D 渲染分辨率。
- 蝙蝠网格按原版 `getBatTexture` 轮廓还原，不同宽高比下由相机正常透视缩放；不透明深紫/亮紫混合色块在夜色背景上清晰可辨。
- 一次冒烟失败为已知 SwiftShader 帧率超时抖动，与本次改动无关；最终连续通过 30/30 并记录日志。
