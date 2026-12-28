# 执行摘要（Pink UI 主题更换）

完成时间：2026-12-28（UTC）

## 实际产出

### 主题资源
- `projects/pink/assets/resources/ui/art/`（24 张 PNG）：从已下载的 itch.io 素材中按实际用途筛选接入：
  - Ashen Relic（ALXM369）：`ar_panel_large`、`ar_panel_medium`、`ar_button_normal`、`ar_button_hover`、`ar_button_small_normal`、`ar_name_plate`、`ar_divider`、`ar_icon_sword`、`ar_icon_shield`、`ar_icon_crown`、`ar_icon_skull`、`ar_boss_frame`、`ar_boss_fill`、`ar_orb_full`、`ar_orb_empty`、`ar_action_blank`
  - Nocturne（Mayklayn）：`noct_inset`、`noct_secondary_normal`、`noct_progress_track`、`noct_progress_fill`
  - Bevelwick Lite（Adrian Kasprzyk）：`bw_panel`
  - 合成素材：`ui_pad_strike.png`、`ui_pad_block.png`（Ashen Relic `action_button_blank` + 对应图标）
- `projects/pink/assets/resources/ui/fonts/Gotfridus.ttf`（GGBotNet，OFL 1.1）：用于 Logo、主按钮、倒计时、Callout、计时/统计数字、选项主标题、Pads 标签等展示字体。
- `projects/pink/licenses/`：`AshenRelic_LICENSE.txt`、`Nocturne_LICENSE.txt`、`Bevelwick_LICENSE.txt`、`Gotfridus_OFL.txt` 与来源说明 `README.md`。

### 运行时代码
- 新增 `projects/pink/assets/scripts/ui/theme.ts`：预加载全部 UI 图片与 Gotfridus 字体；`makeSkinSprite` 支持 SIMPLE / SLICED（设计像素 insets）/ FILLED（进度条）；缺图回退返回 null，不阻塞启动。
- `widgets.ts`：`createLabel` 支持 `fontFamily: 'Gotfridus'`（字体资源加载成功时替换系统字体，否则回退 Georgia）。
- `GameRoot.ts`：`onLoad` 并行等待角色模型与主题素材后启动；`updateUi` 增加 `uiDt` 参数，结算揭示延迟按真实帧间隔推进，并在进入 `result` 时立即隐藏 HUD（避免低帧率设备/SwiftShader 下结算卡延迟）。
- `UiLayer.ts`：主要界面全部换肤并保持原设计坐标/命中区：
  - 菜单：Gotfridus Logo + 王冠、Bevelwick 规则卡、深色背板规则说明、Ashen 选项按钮（选中 teal hover / 未选 gold normal）、name_plate 规则牌、teal hover 主按钮、small normal 音乐按钮；
  - 经典 HUD：name_plate 计时牌 + 进度条（Nocturne）、crown 图标、Nocturne 暗色小信息块（BLOCKS / COUNTERS / 难度）；
  - 剑斗 HUD：Ashen Boss 血条框/填充、三颗生命宝珠（full/empty）、加宽的 name_plate 出招提示牌、暗色横幅连击框；
  - 操作圆钮：合成圆形剑/盾按钮 + 金色高亮环与 pulse；暂停按钮改为圆形动作按钮 + 绘制暂停图标；
  - 暂停/结算：Ashen 面板（medium/large）+ 骷髅图标；主按钮 hover、次要按钮 Nocturne secondary；统计框 Nocturne inset，数字 Gotfridus；
  - 倒计时与 Callout：Gotfridus 描边大字；加载屏 divider + crown；
  - 对齐：所有文字/图标按可见背景块居中（选项按钮、计时牌数字/单位、出招提示牌、暂停/结算按钮、统计值/标签、开始按钮文字+箭头），并修正各窄控件 9-slice 边距避免文字压边或溢出。

### 文档
- `projects/pink/README.md`：目录结构、UI 主题章节（素材来源/加载/布局/结算揭示）、已知限制更新。
- `projects/pink/AGENTS.md`：补 `ui/theme.ts` 与 `licenses/README.md` 阅读项。
- `projects/pink/licenses/README.md`：素材来源、使用范围与许可摘要。

## 验证结果

| 检查 | 命令/动作 | 结果 |
| --- | --- | --- |
| Cocos web-mobile 构建 | `node projects/pink/scripts/build.mjs` | 成功（`execution/logs/build.log`） |
| 纯逻辑测试 | `node projects/pink/tests/run-logic.mjs` | 123 passed / 0 failed（`execution/logs/logic-tests.log`） |
| 浏览器冒烟 | `node projects/pink/tests/browser-smoke.mjs --out /tmp/pink-smoke-final-ui` | 30 passed / 0 failed，无页面/控制台错误（`execution/logs/browser-smoke.log`、`screenshots/smoke/`） |
| 竖屏界面 | 冒烟截图 01-menu / 04-classic-counter / 05-pause / 06-result-defeat / 08-swordplay-hit | 文字均在背景块内居中，无压边/溢出；菜单规则说明有深色底板；升级后的 Boss 血条/宝珠/出招提示牌/圆形按钮显示正常 |
| 横屏界面 | `screenshots/extra/landscape-pause.png`、`landscape-result.png`、`landscape-swordplay.png`、`smoke/09-landscape-menu.png`、`smoke/10-landscape-game.png` | 横屏菜单/暂停/结算/剑斗 HUD 均无溢出；暂停第三按钮在卡片内；结算统计标签在框内 |
| 胜利结算 | 自动剑斗 10 次完美化解+斩击（`extra/victory-result.png`） | `DUEL WON` 标题、10/10 统计、较长最佳记录文案均在一行/框内，无溢出 |
| 垂直/水平居中 | 检查截图：选项按钮名称/副标题、计时牌 28 s、出招提示牌 DAGGER · LEFT、开始按钮文字+箭头、暂停/结算按钮、统计值/标签 | 内容分别在对应背景块内水平/垂直居中 |
| 参考工程保护 | `git status --short projects/game` | 无输出（未改动） |

## 备注

- 之前提出的 BOSS 刺击动作偏劈砍、刀盾盾挡应推到前面两项动画调整不在本次 UI 更换范围内，仍未修改。
- 冒烟测试中结果揭示/剑斗硬直窗口对 SwiftShader 帧率敏感：已通过 `uiDt` 真实时间推进结算揭示、立即隐藏结果阶段 HUD、剔除未使用 UI 贴图减少加载量后稳定通过；测试代码未改动。
