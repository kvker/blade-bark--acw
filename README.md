# 刀盾狗 · 暗夜拼刀 — AI Context Workspace

本工作区用于围绕游戏项目「刀盾狗 · 暗夜拼刀（Blade & Bark）」与 AI 协作。它是一个领域无关的 AI Context Workspace（ACW）实例：`background/`、`conventions/`、`artifacts/` 承载上下文与任务状态，`projects/` 只放实际交付物。

## 工作单元

| 工作单元 | 说明 |
| --- | --- |
| [projects/game](projects/game/) | 可发布到 YouTube Playables 的 3D 反应拼刀 H5 游戏：Vite + TypeScript + Three.js、程序化低多边形角色与场景、纯逻辑判定引擎、WebAudio 合成音效、英文单语移动端界面、单测与端到端脚本、上传压缩包 |
| [projects/pink](projects/pink/) | Pink / Cocos Creator 4.0.0-beta.4 移植版（web-mobile）：原生 Cocos 3D 与 UI、复用纯逻辑与 WebAudio、Cocos CLI 构建与逻辑/浏览器冒烟测试 |

游戏怎么玩、怎么配置、怎么构建与上传，见 [projects/game/README.md](projects/game/README.md)；Pink 移植版的构建与测试见 [projects/pink/README.md](projects/pink/README.md)。

## 目录结构

```text
mine-daodun--acw/
├── AGENTS.md              # 工作区路由与约束
├── README.md              # 本文件
├── background/            # 稳定背景：定位、工作单元清单
├── conventions/           # 长期规范、工作流与记忆
├── artifacts/             # 任务计划、决策、进度与归档
├── projects/
│   ├── AGENTS.md          # projects 职责说明
│   ├── game/              # 原 H5 游戏交付物（独立工作单元）
│   └── pink/              # Pink / Cocos 移植工程（独立工作单元）
└── .agents/
    ├── recipes.json       # 从 package.json 探测到的命令
    └── skills/            # 运行期 Skills：an-task / an-task-split / an-recipes / an-refresh / an-review / an-archive
```

## 快速开始

```bash
# 玩游戏 / 开发
cd projects/game
npm install --registry=https://registry.npmmirror.com
npm run dev            # http://127.0.0.1:5173
npm run check          # 类型检查 + 37 条单测 + 生产构建
npm run package        # 生成 release/daodun-dog-playable.zip

# 端到端 / 截图冒烟（需先启动 dev 或 preview）
npm run e2e
npm run shots
```

```bash
# Pink / Cocos 版（web-mobile）
cd projects/pink
node scripts/build.mjs          # 构建 -> build/web-mobile/
node scripts/serve.mjs          # http://127.0.0.1:4173/
node tests/run-logic.mjs        # 123 项纯逻辑测试
node tests/browser-smoke.mjs    # 30 项浏览器冒烟
```

## 运行期 Skills

初始化完成后（首次使用前需退出并重启 OpenCode / Codex 以加载运行期 Skills）：

| Skill | 用途 |
| --- | --- |
| `$an-task` | 按风险选择 L0–L3 并执行任务 |
| `$an-task-split` | 拆分过大的任务 |
| `$an-recipes` | 探测或刷新工作区可执行动作 |
| `$an-refresh` | 根据工作区现状刷新背景知识 |
| `$an-review` | 按完成标准检查任务 |
| `$an-archive` | 归档已完成或已取消任务 |

## 工作流

```text
raw → requirements → design → spec → execution → review → archive
```

阶段、生命周期状态与归档门禁见 [conventions/workflow.md](conventions/workflow.md)；流程轻重见 [conventions/flow-policy.md](conventions/flow-policy.md)。核心原则：事实驱动、简单优先、上下文与交付物职责分离。
