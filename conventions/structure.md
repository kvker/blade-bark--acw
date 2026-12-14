# 目录结构与职责

## 工作区结构

```text
mine-daodun--acw/
├── AGENTS.md              # 工作区路由与约束
├── README.md              # 人类概览
├── background/            # 稳定背景（overview / workspaces / AGENTS）
├── conventions/           # 长期规范（含本文件、style-guide 与通用流程文件）
├── artifacts/             # 任务状态与归档（index.json + _archived/）
├── projects/
│   ├── AGENTS.md
│   └── game/              # 游戏交付物工作单元
└── .agents/
    ├── recipes.json       # 从项目声明的动作探测结果
    └── skills/            # 运行期 Skills
```

## 工作单元职责

| 工作单元 | 职责 | 入口 |
| --- | --- | --- |
| `projects/game` | 刀盾狗 · 暗夜拼刀 H5 游戏本体：源码、测试、脚本、门户素材与上传包 | `projects/game/AGENTS.md`、`projects/game/README.md` |

## 职责边界

- **ACW 承载上下文**：计划、方案、TODO、排期、进度、评审记录与任务状态归 `artifacts/`（任务级）或 `background/` / `conventions/`（长期稳定内容）。
- **`projects/` 只承载交付物**：`projects/{unit}` 只写交付物本体及强相关变更（代码、测试、构建配置、随交付物演进的 README 与工作单元级 AGENTS.md）；不得在 `projects/` 子目录新建 TODO、plan、roadmap 一类宏观计划文件。
- 完整边界规则见 [scope](scope.md)。
