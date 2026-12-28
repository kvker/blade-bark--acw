# 需求与完成标准（Pink UI 主题更换）

## 目标

将《刀盾狗 · 暗夜拼刀》Pink 版的原有原生 Graphics 界面更换为 itch.io 免费/商用授权素材主题 UI：以 **Ashen Relic** 为主，结合 **Nocturne**、**Bevelwick Lite** 与 **Gotfridus** 字体；覆盖菜单、经典/剑斗 HUD、操作圆钮、暂停、结算、倒计时、Callout 与加载屏。保留原设计坐标、命中区域与玩法逻辑，不修改 `projects/game`。

## 范围与约束

- 修改限于 `projects/pink` 与相关 ACW 文档/Artifact；`projects/game` 保持不动。
- 素材仅使用已下载到 `~/Downloads/pink-itch-assets/` 的授权内容，保留许可文件与来源说明；将实际使用的 PNG/TTF 复制进 `assets/resources/ui/` 并由 `theme.ts` 运行时加载。
- 保留原有布局坐标与点击命中区（竖屏 390×844 / 横屏 844×390），现有浏览器冒烟点击坐标必须继续生效。
- 所有文字/图标需在对应背景块上水平或垂直居中，不能溢出背景块或压在装饰边线上；长文本、窄按钮、竖屏/横屏均需检查。
- 素材加载失败时回退到原 Graphics 皮肤，不得阻塞游戏启动。

## 完成标准

- [ ] AC-1: 接入 Ashen Relic / Nocturne / Bevelwick / Gotfridus 视觉主题：菜单（logo、规则卡、选项按钮、开始、音乐、规则牌）、经典 HUD（计时牌/进度条、三项统计）、剑斗 HUD（Boss 血条、宝珠心数、出招提示牌）、操作圆钮、暂停卡片与按钮、结算卡片/统计/按钮、倒计时、Callout、加载屏全部换肤。
- [ ] AC-2: `ui/theme.ts` 负责预加载、9-slice/FILLED 渲染与层级；缺图/加载失败可回退；许可文件（`licenses/`）与 README/AGENTS 文档同步记录素材来源与限制。
- [ ] AC-3: 文字与图标在背景块内居中且不溢出/不压边线：竖屏与横屏菜单、暂停、结算、经典/剑斗 HUD、出招提示牌均检查通过；低帧率下结算揭示不拖慢（`uiDt` 按真实帧间隔）。
- [ ] AC-4: web-mobile 构建成功；123 项逻辑测试与 30 项浏览器冒烟全部通过且无页面/控制台错误；截图证据覆盖竖屏/横屏菜单、经典/剑斗 HUD、暂停、结算（失败/胜利）、横屏暂停/结算/剑斗 HUD。
- [ ] AC-5: 文档与 Artifact 证据更新，Review PASS 并归档。
