# 执行摘要

## 前置动作

- 按用户要求先完成 Git 基线提交：`a18d42d08d0e6af29d7935ae00bb9b055ac8db46`（`main`，`feat: 完成刀盾狗暗夜拼刀 H5 游戏与四档难度`），工作区由非 Git 目录初始化为 Git 仓库，无远端、未推送。

## 实际产出

- `projects/game/src/platform/i18n.ts`：重写为英文单语词典 `TEXT` + `t(key)`，删除中文表、语言检测、双语副标与切换 API；新增 `logoMain`、`logoSeal`、`canvasAria`、`calloutImpaled`、`calloutShieldBroken`、`calloutSliced`、`resultVictoryEyebrow`、`resultDefeatEyebrow` 等键。
- `projects/game/index.html`：`lang="en"`、英文 title / meta / 注释 / 默认文案；主标题改为 `BLADE & BARK`，印章改为拉丁 `VIGIL`；删除 `.menu__hint`（点击开始 / Enter 说明）与两个 `.pad__key` 键位角标；HUD 单位 `s`、aria-label 全部英文。
- `projects/game/src/main.ts`：移除 `getLang`/`resolveLang`/`setLang`/`tSub` 与 `getPlatformLanguage` 调用；`applyI18n` 直接绑定英文；飘字只渲染英文主标题；结算 eyebrow/title/sub/best 行改为英文键与 `N / s` 格式；隐藏键盘绑定保留，不展示在界面。
- `projects/game/src/style.css`：`.logo__zh` / `.logo__en` 改为 `.logo__main` 英文品牌标题（自适应 `clamp(1.9rem, 9.8vw, 4.4rem)`，`max-height: 720px` 下 `clamp(1.85rem, 9.2vw, 3.9rem)`）；`.logo__seal` 改为 `left: calc(100% + 8px)` + 拉丁字体；删除 `.menu__hint`、`.pad__key`、`.callout__sub` 及其响应式/媒体规则。
- `projects/game/src/platform/youtube.ts`：移除不再使用的 `getPlatformLanguage` 接口与函数。
- `projects/game/scripts/e2e.mjs`：改为英文断言，新增 `collectUiText` / `checkNoCjk`，覆盖菜单、暂停、对局 HUD 与飘字、胜利 / 失败结算；校验菜单无 Enter / 键盘说明与 `.pad__key`；保留四档难度、隐藏键盘回退与触控全流程。
- `projects/game/scripts/shots.mjs`、`scripts/store-shots.mjs`：去掉 `--lang` 与双语素材，英文界面截图，输出 `store/cover-16x9.png`、`store/cover-9x16.png`、`store/gameplay-chop-16x9.png`、`store/gameplay-block-9x16.png`、`store/gameplay-counter-9x16.png`。
- `projects/game/store/`：删除 6 张旧中文 / 双语封面与截图，生成 5 张英文门户素材。
- 重新构建 `dist/` 并打包 `release/daodun-dog-playable.zip`（173.7 KiB，根目录 `index.html` + `assets/`）。
- 文档同步：`projects/game/README.md`、`projects/game/AGENTS.md`、`README.md`、`background/overview.md`、`background/workspaces.md`。

## 关键决策

- 方案选择：不做运行期语言切换，直接英文单语，避免海外环境被本地 no-op SDK 或浏览器语言影响；`<html lang="en">` 与全部 meta / aria 固定英文。
- 飘字取消双语副标，只保留大号英文主标题；结算最佳行格式为 `NORMAL · PERSONAL BEST · BLOCKS x · COUNTERS y · SURVIVED zs`。
- 键盘绑定保留为隐藏回退（调试、可访问性与 e2e 复用），但菜单、按钮、暂停、结算等所有可见界面不出现 Enter / 键盘提示与 A / D 角标；游戏操作说明与文档均以触控 / 移动端为主。
- 旧中文封面文件直接删除并替换为英文命名素材，避免门户误用过期图片。

## 检查结果

- `npm run check`：`tsc --noEmit` 通过；Vitest 3 个测试文件 31 条全部通过；Vite 构建成功（`dist/index.html` 13.21 kB、CSS 26.36 kB、JS 650.50 kB / gzip 168.57 kB）。
- CJK 扫描：`index.html`、`dist/index.html`、`dist/assets/style-*.css`、`dist/assets/index-*.js` 四者中文字符（含全角标点）计数均为 0。
- `node scripts/e2e.mjs http://127.0.0.1:4173/`：桌面、手机触控与难度流程三个分组全部通过，包括 8 项无中文扫描（菜单、暂停、对局 HUD 与飘字、胜利 / 失败结算等）。
- 响应式布局测量（修复窄屏标题与印章溢出后）：320×568、390×844、844×390、1280×720、1920×1080 均 `overflowX=false`、主标题与 `VIGIL` 印章完全位于视口内；界面已人工截图复核。
- `npm run package`：打包前检查通过，`release/daodun-dog-playable.zip` 173.7 KiB。

## 偏离 spec

- 无功能偏离；额外移除了 `youtube.ts` 中已无调用者的 `getPlatformLanguage`。
