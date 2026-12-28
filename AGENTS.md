# AI Context Workspace

本工作区是游戏项目「刀盾狗 · 暗夜拼刀（Blade & Bark）」的 AI 协作上下文，交付物为可发布到 YouTube Playables 的 3D 反应拼刀 H5 游戏。

## 工作单元路由

| 工作单元 | 路径 | 职责 | 入口文档 |
| --- | --- | --- | --- |
| `game` | [projects/game](projects/game/) | 刀盾狗 H5 游戏：Vite + TypeScript + Three.js 源码、单测、端到端脚本、门户素材与上传包 | [projects/game/AGENTS.md](projects/game/AGENTS.md)、[projects/game/README.md](projects/game/README.md) |
| `pink` | [projects/pink](projects/pink/) | Pink/Cocos Creator 4.0.0-beta.4 移植工程（web-mobile）：纯逻辑复用、原生 Cocos 3D/UI 复刻、构建/测试脚本 | [projects/pink/AGENTS.md](projects/pink/AGENTS.md)、[projects/pink/README.md](projects/pink/README.md) |

## 目录职责与边界

| 目录 | 用途 |
| --- | --- |
| [background](background/) | 稳定且可刷新的工作区背景，任务默认只读；见 [background/AGENTS.md](background/AGENTS.md) |
| [conventions](conventions/) | 长期约定、工作流规范与优化记录；见 [conventions/AGENTS.md](conventions/AGENTS.md) |
| [artifacts](artifacts/) | 任务状态：计划、待办、决策、进度与检查证据；见 [artifacts/AGENTS.md](artifacts/AGENTS.md) |
| [projects](projects/) | 具体业务交付物根目录；见 [projects/AGENTS.md](projects/AGENTS.md) |
| `.agents/skills/` | 运行期 AI Context Workspace Skills |

- **ACW 与 `projects/` 职责边界**：计划、方案、TODO、排期、进度、评审记录和任务状态属于 ACW（任务级写 `artifacts/`，长期稳定内容写 `background/` 或 `conventions/`）；`projects/` 只承载具体业务交付物及其强相关文档。完整规则见 [scope](conventions/scope.md)。
- **敏感文件**：不主动读取或输出 `.env`、`secrets/`、credentials、密钥、token 等敏感文件，除非用户明确授权且任务必要。
- `projects/game/` 内已有自己的 [AGENTS.md](projects/game/AGENTS.md)，进入该目录前先读它。

## 必读规范

开始任务前按需读取：

| 规范 | 用途 |
| --- | --- |
| [principles](conventions/principles.md) | AI Context Workspace 核心原则 |
| [scope](conventions/scope.md) | ACW 与 `projects/` 的职责边界 |
| [structure](conventions/structure.md) | 实际目录结构与工作单元职责 |
| [style-guide](conventions/style-guide.md) | 命名、文件组织与格式约定 |
| [workflow](conventions/workflow.md) | 标准工作流与状态契约 |
| [flow-policy](conventions/flow-policy.md) | L0–L3 流程轻重判断 |
| [document](conventions/document.md) | 文档编写规范 |
| [rules](conventions/rules.md) | 长期规则的感知与沉淀 |
| [memories](conventions/memories/AGENTS.md) | 已确认的长期对话规则索引 |

## 任务状态

活跃 Artifact 的唯一索引是 [artifacts/index.json](artifacts/index.json)。根 `AGENTS.md` 不复制动态任务状态。字段契约见 [workflow](conventions/workflow.md)。

## 运行期 Skills

| Skill | 用途 |
| --- | --- |
| `$an-task` | 按风险选择 L0–L3 并执行任务；任何进入执行态的需求都必须先经过它分流 |
| `$an-task-split` | 将过大的任务拆分为可独立推进的子任务 |
| `$an-recipes` | 探测工作区可用的命令和检查动作（当前动作清单见 `.agents/recipes.json`） |
| `$an-refresh` | 根据工作区现状刷新背景知识 |
| `$an-review` | 按完成标准检查任务并给出结论 |
| `$an-archive` | 在满足门禁后归档已完成、已接受复核或已取消任务 |

### `$an-task` 触发与规模规则

- 用户明确下达“开始吧”“开始做”“实现”“动手”“开工”等进入执行态的指令时，无论此前讨论多少轮，都**必须先经 `$an-task` 分流**。
- 小改动只允许不创建 Artifact，不允许跳过分流；预计变更涉及 3 个以上文件或跨前后端时至少使用 L2。

## AI 行为约束

- 禁止自行脑补未提及的需求、功能或业务逻辑。
- 所有背景知识必须来自实际材料或用户明确输入；从工作区材料反推的信息要标注来源，无法确认的信息标记为“待确认”。
- 当任务需要访问某个目录时，先检查该目录及其相关父级路径中的 `AGENTS.md`（如存在），再读取或修改其中的文件。不要为此主动遍历无关目录。

