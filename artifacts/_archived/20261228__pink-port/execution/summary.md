# 执行摘要

完成时间：2026-12-28

## 目标

在 `projects/pink` 新建 Pink（Cocos Creator 4.0.0-beta.4）3D 工程，完整复刻 `projects/game` 的「刀盾狗 · 暗夜拼刀」玩法、原生 Cocos 3D 表现、原生 Cocos UI、音效与测试，可构建 `web-mobile` 并在浏览器运行；`projects/game` 保持不动。

## 实际产出

- `projects/pink/`（Cocos Creator 4.0.0-beta.4 3D 工程，`web-mobile`）：
  - `assets/scenes/main.scene`：Canvas + UI Camera + `GameRoot` 组件。
  - `assets/scripts/game/`、`config.ts`：从 `projects/game` 复用的纯逻辑（经典/狂暴/剑斗引擎、时间线、难度/时长/血量、最佳记录、类型）。
  - `assets/scripts/render/`：Cocos 3D 世界/镜头/刀盾狗/吸血鬼/特效；新增 `geometry.ts` 提供挤出多边形（鸢形盾、八角星徽、叶形短刀）、旋转体狗耳、曲面披风与四边形高领；`builtin-unlit` 纯色材质。
  - `assets/scripts/ui/`：原生 Cocos UI（Label + Graphics）——加载屏、菜单（三模式、四难度、四档时长/BOSS HP、音乐开关、规则卡）、经典/狂暴 HUD、剑斗 HUD（BOSS 血条刻度、3 心、出招箭头与武器提示、破绽面板）、底部双键、倒计时、飘字、暂停、结算、闪光与受击红屏；竖屏 390×844 / 横屏 844×390 双布局等比适配。
  - `assets/scripts/audio/sfx.ts`：复用原 WebAudio 合成音效 + 哥特 BGM。
  - `assets/scripts/GameRoot.ts`：状态机、触控/鼠标/键盘输入、偏好/最佳记录持久化、自动暂停、`window.__daodun` 调试钩子、`?seed=`。
  - `assets/scripts/platform/i18n.ts`：英文单语词典（由 `locales/en.json` 生成）。
  - `build-templates/web-mobile/index.ejs`：英文标题/meta/favicon 页面模板。
  - `scripts/{build.mjs,serve.mjs,cocos-cli.cjs}`：Cocos CLI 构建（PinK 内置 Electron Node 包装，解决 Commander 在 Electron 下 argv 偏移）、静态服务。
  - `tests/`：`run-logic.mjs` + `vitest-shim.cjs` + `logic/*.test.ts`（123 项纯逻辑测试）；`browser-smoke.mjs`（30 项真实构建产物浏览器冒烟 + 截图）。
  - `README.md`、`AGENTS.md`。
- 工作区文档同步：根 `AGENTS.md` 工作单元表、根 `README.md`、`background/workspaces.md` 增加 `pink` 工作单元；`projects/game` 无任何改动。

## 关键决策与实现说明

- **等级 L2**：多文件跨层新工程，有明确验收标准与可执行检查。
- **范围按用户确认**：完整复刻、`projects/game` 只读参考、先做 `web-mobile`、方案 A（原生 Cocos 3D + 原生 UI）、在 `main` 分支处理。
- **构建链**：系统 Node 24 与 Cocos CLI 原生模块 ABI 不匹配，构建统一走 `scripts/build.mjs`，用 PinK 内置 Electron Node；`cocos-cli.cjs` 修正 Electron 下 `process.defaultApp` 导致 Commander 把 CLI 路径误当子命令的问题。
- **UI 坐标**：固定宽度 720 设计分辨率（`FIXED_WIDTH`）；UI 采用独立设计稿坐标（竖屏 390×844 / 横屏 844×390），按可见尺寸等比缩放居中，旋转/改变视口时自动重建并保留游戏状态。
- **3D 视觉**：初版截图为纯色 primitive 拼装，随后升级为自定义挤出盾牌/星徽/短刀、旋转体狗耳、曲面披风与高领、毛色层次、火把/雾气/云层弱化、投影阴影片等；未引入外部资源。
- **测试**：逻辑测试使用本机 Cocos 引擎自带 TypeScript 转译到临时目录 + 极简 vitest 兼容层执行，不新增 npm 依赖；浏览器冒烟自启静态服务并用 CDP 触控验证真实点击与六向滑动。

## 与 spec 的偏差 / 补充

- spec 中写“逻辑测试全部通过”，实际复制并运行原项目的 7 个纯逻辑测试文件（best/difficulty/engine/frenzy/swordplay/timeline/swordHitReact）共 123 项；未复制平台广告/TapTap/GameDistribution 测试（Pink web-mobile 版不接入平台 SDK/广告，无对应模块）。
- 未实现各 Web 门户平台 SDK、广告与激励复活（web-mobile 目标不要求）。
- 原版 Three.js 的 Canvas 贴图光晕/纹理与 PBR 光照阴影未逐像素复刻，用纯色几何体与自定义网格近似；已记录在 `projects/pink/README.md` 已知限制。
- 浏览器冒烟中剑斗胜利（10 次精准化解 + 10 次命中）做过一次人工脚本验证（23.4s 内 10/10 victory），未纳入固定 30 项冒烟以控制时长；固定冒烟覆盖精准化解 + 破绽命中与统计。

## 验证结果

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 纯逻辑测试 | `node projects/pink/tests/run-logic.mjs` | 123 passed / 0 failed（`logic-tests.log`） |
| Cocos 构建 | `node projects/pink/scripts/build.mjs` | 成功，输出 `projects/pink/build/web-mobile/`（`build.log`） |
| 浏览器冒烟 | `node projects/pink/tests/browser-smoke.mjs --out artifacts/.../screenshots` | 30 passed / 0 failed，无页面/控制台错误（`browser-smoke.log`、`screenshots/01..10*.png`） |
| 剑斗完整胜利 | 临时 CDP 脚本 | 10 次精准化解 / 10 次命中 / BOSS 0 血 victory（人工记录，非固定脚本） |
| `projects/game` 未修改 | `git status --short projects/game` | 0 项变更 |
