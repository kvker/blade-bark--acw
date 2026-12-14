# 风格与组织约定

以下约定来自当前工作区已有材料（`projects/game/`），无证据的领域规则不在此臆造。

## 语言与文案

- 文档、代码注释与界面主文案使用中文；标识符、协议字段、命令与外部 API 保留英文。
- 界面中英双语：中文为主时搭配英文小标（如 `格挡！` / `BLOCK!`）；代码注释用中文解释意图。
- 中文与英文、数字混排保留半角空格；中文正文使用全角标点。

## 代码与文件组织

- TypeScript 严格模式；逻辑与表现分离：`src/game/` 纯逻辑不依赖 DOM / Three.js，`src/render/` 只读快照与事件，不参与判定。
- 文件命名：类模块用 PascalCase（`GameRenderer.ts`、`GameEngine` 在 `engine.ts` 中），普通模块用小写短横/单词（`player.ts`、`enemy.ts`、`timeline.ts`、`sfx.ts`）。
- 测试与源码同目录：`src/game/*.test.ts`，用 Vitest。
- 可调参数集中在 `src/config.ts`（毫秒为单位），改默认值需同步 README 配置表。
- 工具脚本放 `scripts/*.mjs`；门户素材放 `store/`；临时截图放 `store/tmp/`（已忽略）。

## 工具与依赖

- 本机在境内网络，npm 安装使用 `--registry=https://registry.npmmirror.com`。
- 不引入外部字体、图片、音频或分析脚本；资产用 Canvas / 几何体 / WebAudio 程序化生成。
- 文档与变更同批校验：命令、脚本或配置变化时同步更新 `projects/game/README.md`、`projects/game/AGENTS.md` 与 `background/workspaces.md`。
