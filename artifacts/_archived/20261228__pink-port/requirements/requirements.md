# 需求与完成标准

## 目标

在 `projects/pink` 新建 Cocos Creator 4.0.0-beta.4（Pink）3D 工程，完整复刻 `projects/game` 的「刀盾狗 · 暗夜拼刀（Blade & Bark）」玩法、界面、程序化 3D 表现与音效，并可通过 Cocos CLI 构建 `web-mobile` 版本运行；`projects/game` 保持只读参考。

## 范围与约束

- 保留 `projects/game` 全部内容不修改。
- 目标平台仅 `web-mobile`（Cocos / Pink），不要求其他平台 SDK（YouTube/Facebook 等）接入；保留 Web 下的本地存档与调试钩子。
- 原生 Cocos 3D + 原生 Cocos UI：不依赖 Three.js、DOM 界面或外部 CDN。
- 复用原纯逻辑代码（`src/config.ts`、`src/game/*`）；保持规则/数值一致。
- 界面英文单语，移动端优先；保留隐藏键盘调试与调试钩子 `window.__daodun`。
- 依赖本机 PinK 自带的 Cocos 4.0.0-beta.4 引擎/CLI；不新增 npm 运行依赖。

## 设计摘要（L2）

- 工程结构：`projects/pink`（Cocos 工程）：
  - `assets/scenes/main.scene`：Canvas + UI Camera + `GameRoot` 组件。
  - `assets/scripts/game/`：复用纯逻辑引擎、时间线、难度/时长、配置、最佳记录与类型。
  - `assets/scripts/render/`：Cocos 3D 世界/角色/特效/镜头（由 Three.js 表现层移植）。
  - `assets/scripts/ui/`：Cocos 原生 UI 菜单/HUD/暂停/结算/飘字与输入布局。
  - `assets/scripts/audio/`：WebAudio 合成音效/BGM（与 `projects/game/src/audio/sfx.ts` 对齐，web-mobile 可用）。
  - `assets/scripts/platform/`：Web 本地存储与生命周期适配（不含平台 SDK）。
  - `assets/scripts/GameRoot.ts`：状态机与主循环。
  - `tests/`：纯逻辑测试与 web-mobile 浏览器冒烟测试。
- 验证：复用/迁移规则测试；Cocos CLI 构建 web-mobile；Chrome 无头冒烟覆盖菜单、三模式、难度/时长切换、开始、倒计时、操作、暂停、结算与最佳记录、英文界面与无控制台错误。

## 完成标准

- [ ] AC-1: `projects/pink` 是可被 PinK/Cocos 打开与构建的 Cocos Creator 4 3D 工程（场景、入口脚本、设置与元数据完整），`projects/game` 无修改。
- [ ] AC-2: 复用原纯逻辑（经典/狂暴/剑斗引擎、时间线、四难度 × 四档时长/血量、最佳记录、偏好持久化），逻辑单测全部通过。
- [ ] AC-3: 原生 Cocos 3D 场景与角色表现完整移植：哥特场景、刀盾狗与吸血鬼程序化模型及动画、六种剑斗招式、击打/格挡/抢攻/受击/击败特效、镜头与屏幕反馈。
- [ ] AC-4: 原生 Cocos UI 与输入完整复刻：标题菜单、三模式选择、四难度、四档时长/BOSS HP、音乐开关、规则卡；经典/狂暴 HUD 与剑斗 HUD；底部双键与剑斗六向滑动；倒计时、暂停/继续/重开/回主菜单、结算/重试/回菜单与最佳记录；英文单语与移动端布局。
- [ ] AC-5: 音效与 BGM 完整可用：菜单/倒计时/敌人前摇/攻击/格挡/抢攻/受击/结算等音效与哥特 BGM、静音与暂停联动（WebAudio）。
- [ ] AC-6: Cocos CLI 构建 `web-mobile` 成功且无脚本编译错误；构建产物可在浏览器运行。
- [ ] AC-7: 无头 Chrome 手机视口冒烟测试通过：菜单、模式/难度/时长切换、开局、倒计时、触控/滑动/键盘输入、暂停恢复、结算重开、调试钩子、无页面/控制台错误。
- [ ] AC-8: 调试钩子 `window.__daodun`（selectMode/getMode/start/pause/resume/home/state 等）与 `?seed=` 保留；英文界面无中文字符。
- [ ] AC-9: `projects/pink/README.md` 记录启动、构建、测试与已知限制；执行摘要与验证证据写入本 Artifact。

## Review 计划

- 逐项核对 AC-1~AC-9，运行逻辑测试、Cocos 构建与浏览器冒烟，记录证据路径与结果到 `review/review.json`。
