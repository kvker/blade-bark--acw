# 执行摘要（UI 溢出/间距、BOSS 面部与刺击修复）

完成时间：2026-12-28（UTC）

## 实际产出

### UI 修复（`assets/scripts/ui/UiLayer.ts`）
- **NORMAL / 四列按钮溢出**：选项按钮改用安全文字宽度 + `Label.Overflow.SHRINK` 兜底：竖屏四列 `w-28`、竖屏三列 `w-32`、横屏全部 `w-40`；四列名称/副标题字号 10.4 / 6.8；竖屏选项按钮的 9-slice 水平边距缩小为 12（横屏 16），文字始终位于金框内。
- **文字压边/贴底**：竖屏选项按钮高度增至 44（原 36/40），名称/副标题重新垂直居中（y=+5.2 / -5.4）；行背景面板高度 = 按钮高 + 4；分组标题移到行间隙中心（338.5 / 397.5）。横屏按钮高 32（原 30），名称/副标题 y=+3.6 / -4.5，分组标题 173.5 / 230.5。
- **规则卡片**：竖屏高度 54→74、中心 180；徽章居中公式 `h/2 - 11 - badgeR`，上下约 8–9px 间距；横屏保持 42 且同样公式；副标题 y=-18.5。
- **规则条**：由带尖角宝石的 `ar_name_plate` 改为 Nocturne `panel_inset`（矩形内嵌框，insets=[10,8,10,8]），文字宽度 `pillW-44` 并 SHRINK；竖屏 pillY=475 / pillH=30，横屏 pillY=291 / pillH=26；长句（如 “No clock — drain all 10 blood…”、“One hit ends it all…”）完整居中、不贴底、不压边。
- **竖屏规则说明**：深色底板 48 高、文字 9.5px / 行高 12.5，上下留白一致并描边。

### BOSS 面部修复（`assets/scripts/render/tripoModel.ts`）
- 根因是 `builtin-unlit` 材质默认背面剔除，而 Tripo 原始材质为 doubleSided，BOSS 面部/口腔薄片三角面被裁掉，透出脑后紫红披风与内衬。
- 修复：`mat.initialize({ effectName: 'builtin-unlit', technique: 0, defines: { USE_TEXTURE: true }, states: { rasterizerState: { cullMode: gfx.CullMode.NONE } } })`（`overridePipelineStates` 仅对 MaterialInstance 生效，因此必须放到 initialize 的 states 中）。
- 效果：BOSS 苍白脸、红眼、眉毛、鼻、嘴与獠牙完整显示，无露底/穿帮。

### BOSS 刺击动作（`assets/scripts/render/tripoEnemy.ts`）
- 起手（windup thrust）：持剑手收至腰侧，`armR` 目标约 X=75° / Y=+10° / Z=+5°，剑身水平指向玩家；`armR` 本地 z 平移 `-0.12×w` 后拉；左爪前探、身体后倾拧转；不再举剑过头（与劈砍起手明显区分）。
- 出招（strike thrust）：`armR` 目标约 X=60° / Y=+20° / Z=+30°，保持剑尖指向玩家；`armR` 本地 z 平移 `+0.26×s` 前送，叠加根节点 `rigZ+0.58` 突进与躯干前倾，形成直线“戳”出；被格挡时手臂/剑沿反方向回弹。
- `armR` 位置每帧基于 rest + `armRShiftZ` 复位，不影响其他招式；`bladeTip` 仍挂在 `armR` 下随剑前移。

### 文档
- `projects/pink/README.md`：更新 BOSS 描述（双面渲染、突刺动作）与 UI 布局安全区/间距说明。
- `projects/pink/blender/tripo/README.md`：补充 `cullMode=NONE` 的原因与 `TripoEnemyView` 刺击/双面材质说明。

## 验证结果

| 检查 | 命令/动作 | 结果 |
| --- | --- | --- |
| Cocos web-mobile 构建 | `node projects/pink/scripts/build.mjs` | 成功（`execution/logs/build.log`） |
| 纯逻辑测试 | `node projects/pink/tests/run-logic.mjs` | 123 passed / 0 failed（`execution/logs/logic-tests.log`） |
| 浏览器冒烟 | `node projects/pink/tests/browser-smoke.mjs --out /tmp/pink-smoke-fix` | 30 passed / 0 failed，无页面/控制台错误（`execution/logs/browser-smoke.log`、`screenshots/smoke/`） |
| 竖屏菜单 | `screenshots/extra/menu-portrait.png`、`smoke/01-menu.png` | NORMAL/STANDARD 完整位于金框内；规则卡与按钮上下有明显留白；规则条文字居中不贴底 |
| 横屏菜单 | `screenshots/extra/landscape-menu.png`、`smoke/09-landscape-menu.png` | SWORDPLAY/NEW · PARRY & STRIKE 与 “No clock…” 规则条全部在底板内，无左右溢出 |
| BOSS 面部 | `screenshots/extra/boss-face-after-double-sided.png`、`smoke/08-swordplay-hit.png` | 面部完整（苍白脸/红眼/獠牙），无缺失、不透出披风 |
| BOSS 刺击 | `screenshots/extra/boss-thrust-windup-strike-recover.png` | 起手腰侧水平持剑前指、出招手臂/剑前送突进、收招复位；与劈砍起手（举剑过头）明显区分 |
| 其他界面回归 | `smoke/04-classic-counter.png`、`05-pause.png`、`06-result-defeat.png` 等 | 正常，无新增溢出或错位 |
| 参考工程保护 | `git status --short projects/game` | 无输出（未改动） |

## 说明

- 无新增第三方素材；仍使用既有的 Ashen Relic / Nocturne / Bevelwick / Gotfridus 许可。
- 面部修复和刺击动作均为运行时材质/骨骼姿态修改，不需要重新生成或重新绑定 GLB。
