# 设计说明

## 1. 失败额外人声（dodge shield voice）

- 来源：`projects/wechat-minigame/assets/audio/defeat_my_shield.mp3`，24,912 bytes，约 3.08s（前约 1.0s 为「我的刀盾」人声，随后约 2.0s 静默；与约 1.08s 后的结算揭示自然衔接）。小游戏侧在 `defeat` 事件 +0.14s 调用 `audio.defeat()` 播放该文件。
- Pink 接入：
  - 复制到 `assets/resources/audio/defeat_my_shield.mp3`，由 Cocos 导入为 `AudioClip`（`audio.meta` + `defeat_my_shield.mp3.meta`，uuid `3452150f-b61c-47be-b8bb-00921c1d471c`）。
  - `GameRoot.onLoad` 在原有模型、UI 主题预加载之外并行 `resources.load('audio/defeat_my_shield', AudioClip, ...)`；四项全部就绪才启动，加载失败只告警并降级为现有合成音效，不阻塞启动。
  - `boot` 在根节点下创建 `DefeatVoice` 子节点并挂 `AudioSource`（`playOnAwake=false`、`loop=false`、`volume=1`）。
  - `defeatStingTimer` 归零时调用新增 `playDefeatSound()`：先 `sfx.defeat()`（现有合成失败音效保留），再 `defeatVoiceSource.playOneShot(defeatVoiceClip, 1)` 播人声，并累加 `defeatVoicePlays`。
  - 经典/狂暴/剑斗共用 `defeat` 事件→`defeatStingTimer`→`playDefeatSound()` 链路，三种模式均生效；人声约 1s 即结束，结算卡片出现后可立即重开，不需要额外 stop。
- 调试钩子：`getAudioState()` 增加 `defeatVoiceLoaded` 与 `defeatVoicePlays`，供自动化与排查确认人声是否加载/播放。

## 2. 顶部倒计时不触底

- 根因：`ar_name_plate` 纹理 460×96，不透明区域为 y=14..81（上下各约 15% 透明留白）；9-slice `insets=[36,8,36,8]`（横屏 6）会把透明边缘压进节点高度，实际可见牌面明显小于 `timerH`。上一轮 `timerH=50/40` 时数字字号 26/20，Gotfridus 数字视觉高度几乎占满可见牌面，底部贴到金边。
- 方案（加高背景 + 略微缩小字体）：
  - 节点 `timerH`：竖屏 50→60、横屏 40→52（中心 `timerCy` 保持 36/24）。
  - 数字字号：竖屏 26→24、横屏 20→18；单位 10.5→10、9.5→9；标签 y 从 0 调到 +1（Gotfridus 字形视觉略偏下），label 高度保持足够（34/26）避免 SHRINK 意外缩放。
  - 皇冠保持 20/16 并在 y=0 居中。
  - 进度条：宽度不变（`timerW-36`），位置改为 `-(timerH/2 - (L ? 5 : 6))`，贴在可见牌面下方 3px 左右，竖屏设计 y≈60、横屏 y≈45；chips 行保持 91/66，不重叠。
- 预期：竖屏可见牌面约 y 17..55，数字约 y 25.5..46，上下各约 8–8.5 设计像素留白；横屏同理。实际用截图列扫描验证。

## 3. 验证方式

- 构建：`node projects/pink/scripts/build.mjs`；确认 `build/web-mobile/assets/resources/native/...mp3` 产出。
- 浏览器验证：Chrome 无头 + 手机视口；通过真实触摸解锁音频，对 `AudioBufferSourceNode.prototype.start` instrumentation，检查 duration≈3.019s 的人声 buffer 是否在经典/剑斗失败时各启动一次；检查 mp3 请求 200、无页面/控制台错误。
- 截图：冒烟测试输出 04-classic-counter（竖屏）与 10-landscape-game（横屏），并放大生成 zoom 预览；按列扫描像素测上下留白。
