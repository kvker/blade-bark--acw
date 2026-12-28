# 执行规格

1. 初始化 `projects/pink` Cocos 4 3D 工程骨架（copy PinK 创建模板与 superdog 工程配置参考）：package.json、settings、.pink、tsconfig、assets/scenes/main.scene、.gitignore。
2. 迁移纯逻辑：config.ts、game/*.ts（engine/swordplay/timeline/difficulty/best/rng/types）到 assets/scripts/game/；修复 localStorage 等非纯依赖；建立 Node 单测。
3. 移植渲染层为 Cocos：
   - materials/geometry：共享 primitive 网格 + unlit 材质 + 程序化网格（自定义 MeshUtils.createMesh）。
   - world：竞技场、月亮、城堡、枯树、墓碑、火把、雾/粒子、光效。
   - player / enemy：关节层级、动作姿态与事件（六招、格挡、刺击、受击、硬直、消失）。
   - effects：slash、spark、debris、charge、shockwave、flash 等。
   - GameRenderer：透视相机、shake/punch、menu/result 镜头混合、resize、投影。
4. 移植 UI 与交互：
   - layout 计算（竖屏/横屏、安全区）
   - 原生节点绘制菜单/规则卡/选择器/HUD/按键/飘字/倒计时/暂停/结算/加载
   - 输入统一：触摸/鼠标/键盘；双键点击、按住一次、剑斗左右起手滑动六向、按钮命中、暂停/恢复等。
5. 移植音频：Sfx 类（WebAudio）原样迁入，或预生成音频；静态分析确认 web-mobile 可用。
6. GameRoot 主循环：模式/偏好/最佳记录、加载/菜单/倒计时/对局/暂停/结算、事件→音效/渲染/飘字、平台生命周期（visibilitychange/blur）、调试钩子、seed。
7. 构建与验证：
   - 用 PinK 自带 Electron Node 运行 Cocos CLI `build --project projects/pink --platform web-mobile`。
   - Chrome 无头冒烟：启动本地静态服务器加载 build/web-mobile，验证各模式流程、操作、暂停、结算、无报错、截图。
   - 修复直到通过。
8. 文档：projects/pink/README.md；更新根/项目 AGENTS 路由（如适用）；Artifact execution 摘要与 review.json；归档。
