# 执行摘要

完成时间：2026-12-28

## 目标

针对用户反馈修复 Pink 版的三项问题：文字对齐/溢出、剑斗提示箭头方向与配色一致性、3D 模型与场景观感，并保证既有功能与测试不回归。

## 实际产出

- `projects/pink/assets/scripts/ui/widgets.ts`：修正 `UITransform` 锚点设置；Label 改为单行 `Overflow.SHRINK`、换行 `Overflow.CLAMP`，消除溢出与左对齐失效。
- `projects/pink/assets/scripts/ui/UiLayer.ts`：
  - 重写菜单布局（竖屏 390×844 / 横屏 844×390 居中列，行标题居中置于选项条上方，去除左侧竖排标签造成的偏移/裁切；动态 tagline 两侧短线；调整 seal/note/pill/start/music 位置与宽度）。
  - 规则卡徽章/文字对齐与尺寸修正；HUD 计数 chip 图标/文案/数值分列修正；结算 NEW BEST 独立一行；暂停遮罩加深；按钮文字统一 SHRINK。
  - `SWORD_CUE_ROTATION` 修正为 Cocos 逆时针方向（up=90, upRight=45, right=0, downRight=-45, down=-90, downLeft=-135, left=180, upLeft=135）；提示条增加武器图标，箭头/图标/文字/对应键位高亮共用同一武器色（blade 暖金 0xffd58a、shield 冷蓝 0xbfe8ff，与原版 `style.css` 一致）。
- `projects/pink/assets/scripts/render/shading.ts`（新增）：面法线 + 主光/补光/轮廓光烘焙顶点色；`cocos.ts` 将 primitive 网格展开为平面三角形并写入 `colors`，opaque 材质启用 `USE_VERTEX_COLOR`；`geometry.ts` 为挤出/旋转体/披风/四边形及新增扇形分块顶点色竞技场地面生成顶点色。
- `projects/pink/assets/scripts/render/world.ts` / `player.ts` / `enemy.ts`：暗色哥特天空/地面/城堡/树/墓碑配色，紫色低多边形祭坛地面，火把光晕与雾气收敛，狗耳/头部/盾牌/披风/阴影比例与细节优化。
- `projects/pink/README.md`：同步渲染说明与已知限制。
- 测试与证据：`node tests/run-logic.mjs`（123 项）、`node scripts/build.mjs`、`node tests/browser-smoke.mjs`（30 项）；截图含 10 张冒烟图 + 额外 390×844 / 844×390 / 1280×720 视口与剑斗双武器提示验证截图。

## 关键决策与说明

- 剑斗颜色：核对原版 `projects/game/src/style.css`，原版即 dagger/blade 暖金（#ffd58a）、shield 冷蓝（#bfe8ff）；此前观感错乱的主因是 Cocos 旋转正方向与 CSS 相反，导致箭头指向反了；本次修正方向并增加武器图标与键位同色高亮，保证箭头、文字、图标、键位一致。
- 3D 质感：未能启用 `builtin-standard`（项目构建未打包该 effect，动态初始化报 passes 为空），改为纯 `builtin-unlit` + 烘焙顶点色平面明暗（类似原版 flatShading 折纸低多边形），无外部资源。
- 文字修复：之前 `Overflow.NONE` 使 Label 忽略内容框对齐；改为 SHRINK/CLAMP 后左对齐/居中生效，长文本按框宽自动缩放/换行。

## 验证结果

| 检查 | 命令/动作 | 结果 |
| --- | --- | --- |
| 纯逻辑测试 | `node projects/pink/tests/run-logic.mjs` | 123 passed / 0 failed（`logic-tests.log`） |
| Cocos 构建 | `node projects/pink/scripts/build.mjs` | 成功（`build.log`） |
| 浏览器冒烟 | `node projects/pink/tests/browser-smoke.mjs --out artifacts/20261228__pink-visual-fix/execution/screenshots` | 30 passed / 0 failed，无页面/控制台错误（`browser-smoke.log`） |
| 多视口人工截图 | 390×844 / 844×390 / 1280×720 | 菜单、剑斗/经典 HUD、暂停、结算文字对齐无溢出；见 `screenshots/` 与 `screenshots/extra/` |
| 剑斗提示方向/配色 | 截图 `extra/ui-sword-cue.png`（chop→↑ 金色 DAGGER · LEFT，左键高亮）、`extra/final-sword-shield-cue.png`（thrust→→ 蓝色 SHIELD · RIGHT，右键高亮） | 方向与配色正确一致 |

## 剩余限制

- 仍为 `builtin-unlit` + 顶点色烘焙明暗，无实时动态灯光/实时阴影/Cavas 贴图光晕（与原版 Three.js PBR 渲染仍有差异）。
- 仅支持 `web-mobile`；未接入原各门户平台 SDK/广告/复活。
- `projects/game` 保持未修改。
