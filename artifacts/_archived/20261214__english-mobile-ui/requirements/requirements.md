# 需求与完成标准

## 目标

把「刀盾狗 · 暗夜拼刀」从双语界面改为**完全英文单语**、**100% 面向移动端**的界面，彻底移除游戏内中文文案与键盘 / Enter 操作说明，同时保证玩法、难度、音效、结算、平台合规与测试全部不回归。

## 范围

- 修改：`projects/game/index.html`、`src/platform/i18n.ts`、`src/main.ts`、`src/style.css`、测试与截图脚本、`store/` 门户素材、项目与工作区文档（README / AGENTS / background）。
- 不修改：`src/game/` 判定引擎与难度倍率、`src/render/` 场景与角色、`src/audio/sfx.ts`、YouTube Playables 接入契约。

## 约束

- 游戏运行时的全部用户可见文案与无障碍标签只允许英文；HTML 初始文案、页面标题、meta、aria-label 均不得出现中文。
- 视觉风格、布局、配色、动效与难度选择保持不变；主标题改为英文品牌 `BLADE & BARK`，保留金橙渐变与哥特排版气质。
- 移除菜单中的 Enter / 键盘操作说明与按钮上的键位角标（A / D）；界面不展示任何桌面操作提示。指针 / 触控交互保持完整，隐藏的键盘绑定可保留作为调试与可访问性回退，但不在文档中作为玩家操作说明。
- 音效、暂停（平台 `onPause`/`onResume`）、静音联动、`Esc` 处理、SDK 加载顺序与相对路径等 Playables 合规项不得回归。
- 内部开发者文档（README、AGENTS、background、注释）继续使用中文，但需同步为“英文单语界面、移动端”口径。

## 方案概述（L2 简要设计）

1. `i18n.ts` 收敛为单一英文词典 `TEXT`：移除中文表、语言检测与双语副标；保留 `t(key)` 接口，删除 `Lang`/`resolveLang`/`setLang`/`getLang`/`tSub`。
2. `main.ts` 移除语言初始化与 `getPlatformLanguage` 调用，直接把 `t()` 绑定到英文；飘字只渲染主标题，不渲染双语副标；`applyI18n()` 仍负责所有 `data-i18n` 与 aria 标签。
3. `index.html` 默认文案全部改成英文：`lang="en"`、英文 title / description / favicon 外无中文注释；菜单主视觉改为 `BLADE & BARK`（`logo__main`），印章文字改为拉丁字母 `VIGIL`；删除 `.menu__hint`（点击开始 / Enter 说明）与两个 `.pad__key` 键位角标；HUD 单位 `s`。
4. `style.css` 适配英文长标题与四档难度文案（主标题自适应字号、窄屏不溢出）；删除 `.pad__key` / `.menu__hint` / `.menu__hint` 响应式规则 / `.callout__sub` 等不再使用的样式，保留移动端响应式与触控优化。
5. 测试与脚本：`scripts/e2e.mjs` 改为英文断言并新增“全界面无中文（含 aria/title/meta）”扫描；`scripts/shots.mjs`、`scripts/store-shots.mjs` 生成英文画面；重新生成 `store/` 英文封面与玩法截图（替换旧的中文封面命名）；重新构建并打包 `release/daodun-dog-playable.zip`。
6. 文档同步：`projects/game/README.md`、`projects/game/AGENTS.md`、`background/overview.md`、`background/workspaces.md`、根 `README.md` 更新为英文单语界面、移动端与测试口径。

## 完成标准

- [ ] AC-1: 游戏全部运行时界面（加载、菜单、难度、HUD、操作按钮、倒计时、飘字、暂停、胜利 / 失败结算）以及页面 title / meta / aria-label / lang 均为英文，渲染 DOM 中不存在任何中文字符。
- [ ] AC-2: 主标题切换为英文品牌 `BLADE & BARK`（含 `VIGIL` 印章），无中文标题或中文装饰字；`<html lang="en">`；在 320×568、390×844、844×390、1280×720 等尺寸下无溢出或裁切。
- [ ] AC-3: 菜单不再出现 Enter / 键盘操作说明，操作按钮不再显示 A / D 键位角标；触控 / 鼠标操作（开始、刺击、按住盾挡、难度选择、暂停恢复、重开、返回标题）全部正常。
- [ ] AC-4: 玩法与四档难度（简单 ×2 / 普通 ×1 / 困难 ×0.75 / 地狱 ×0.5）、一刀即败判定、音效触发、偏好记忆与分难度最佳记录均无回归。
- [ ] AC-5: 单元测试（31 条）、类型检查、生产构建、英文端到端测试（含无中文扫描与难度流程）全部通过；`release/daodun-dog-playable.zip` 已更新且打包前检查通过。
- [ ] AC-6: `store/` 门户素材更新为英文界面（无旧中文封面残留）；README、AGENTS、background 等文档已同步为英文单语、移动端口径。
