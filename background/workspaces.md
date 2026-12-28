# 工作单元清单

## game

- **路径**：`projects/game`
- **类型**：纯前端 H5 3D 游戏（Vite 8 + TypeScript 7 + Three.js 0.187 + Vitest 5；无后端、无外部运行时资产）
- **内容**：
  - `src/game/`：纯逻辑引擎、随机时间线、四档难度与四档时长（30/60/120/300s）配置组合、类型、广告策略与 37 条单测。
  - `src/render/`：场景、角色、粒子、特效与渲染调度（Three.js 程序化建模）。
  - `src/audio/sfx.ts`：WebAudio 合成音效。
  - `src/platform/`：YouTube Playables SDK 封装与英文单语 i18n（`i18n.ts` 为唯一文案源）。
  - `src/main.ts` / `src/style.css` / `index.html`：输入、UI 状态机与样式。
  - `scripts/`：打包检查、截图、门户素材、端到端冒烟脚本。
  - `store/`：英文门户封面与玩法截图（5 张 PNG：`cover-16x9.png`、`cover-9x16.png`、`gameplay-chop-16x9.png`、`gameplay-block-9x16.png`、`gameplay-counter-9x16.png`，菜单含四档难度选择）。
  - `release/daodun-dog-playable.zip`：可直接上传 Playables Portal 的产物。
  - `README.md`（规则、配置、技术方案、合规对照）、`AGENTS.md`（工作单元约定）。
- **可执行动作**（来自 `projects/game/package.json`，详见 `.agents/recipes.json`）：
  - `npm run dev` / `npm run build` / `npm run preview`
  - `npm run test` / `npm run typecheck` / `npm run check`
  - `npm run e2e` / `npm run shots` / `npm run package`
- **来源**：`projects/game/README.md`、`projects/game/package.json`、`.agents/recipes.json`。
- **备注**：`projects/game/AGENTS.md` 提供工作单元级入口说明；`projects/AGENTS.md` 是 `projects/` 目录级说明。


## pink

- **路径**：`projects/pink`
- **类型**：Pink（Cocos Creator `4.0.0-beta.4`）3D 工程，目标平台 `web-mobile`。
- **内容**：
  - `assets/scripts/game/`、`config.ts`、`audio/sfx.ts`、`render/{easing,layout,palette,swordHitReact}.ts`：直接复用 `projects/game` 的纯逻辑与 WebAudio 合成。
  - `assets/scripts/render/`：Cocos 3D 世界、刀盾狗/吸血鬼模型与动画、特效、相机；`builtin-unlit` 纯色 + primitive 网格 + 自定义挤出/旋转体/曲面网格。
  - `assets/scripts/ui/`：原生 Cocos UI（菜单、三模式/四难度/四档时长或血量、经典/剑斗 HUD、双键、倒计时、暂停、结算、飘字）。
  - `assets/scripts/GameRoot.ts`：状态机、输入、偏好/最佳记录、`window.__daodun` 调试钩子。
  - `scripts/{build.mjs,serve.mjs,cocos-cli.cjs}` 与 `tests/{run-logic.mjs,browser-smoke.mjs,logic/*}`：构建、静态服务、123 项纯逻辑测试与 30 项浏览器冒烟。
- **可执行动作**：
  - `node scripts/build.mjs`（Cocos CLI web-mobile 构建，使用 PinK 内置 Electron Node）
  - `node scripts/serve.mjs`
  - `node tests/run-logic.mjs`
  - `node tests/browser-smoke.mjs --out <dir>`
- **来源**：`projects/pink/README.md`、`projects/pink/AGENTS.md`、`artifacts/20261228__pink-port/`。
- **备注**：`projects/game` 保持不动，作为原版参考与发布基线；Pink 版仅支持 web-mobile，不接入各门户平台 SDK/广告。
