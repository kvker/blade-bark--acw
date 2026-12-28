# 需求与完成标准（失败额外人声与顶部倒计时触底）

## 目标

处理用户对上一轮修复的两项反馈：
1. 失败音频缺少小游戏版里那份额外音频（`projects/wechat-minigame/assets/audio/defeat_my_shield.mp3`，玩家被击败后的「我的刀盾」人声）。
2. 场内顶部倒计时文字仍然触底（要求“要么背景高一点，要么字体再小”）。

## 范围与约束

- 修改限于 `projects/pink`（`UiLayer.ts`、`GameRoot.ts`、`assets/resources/audio/`、文档）与 ACW Artifact；`projects/game` 保持不动。
- 失败人声必须来自 `projects/wechat-minigame/assets/audio/defeat_my_shield.mp3`（同一文件），经典/狂暴/剑斗失败共用；不与现有合成失败音效、受击音效策略冲突。
- 倒计时牌保持原有设计坐标、水平居中与进度条逻辑，同时加高可见背景和/或缩小字体，确保竖屏与横屏数字上下都有清晰留白、不贴金边、不压 chips 或暂停按钮。
- 不修改测试断言；通过真实构建产物与浏览器 instrumentation 验证。

## 完成标准

- [ ] AC-1: `assets/resources/audio/defeat_my_shield.mp3` 引入 Pink（与 `projects/wechat-minigame` 文件一致，构建生成 `audio-clip` meta 并打包）；`GameRoot.onLoad` 预加载，失败时（`defeat` 事件 +0.14s）通过 `AudioSource.playOneShot` 与现有 `Sfx.defeat()` 一并播放；加载失败降级为仅合成音效。
- [ ] AC-2: 实际运行路径验证：`getAudioState()` 返回 `defeatVoiceLoaded=true`；经典与剑斗失败各触发一次 `defeatVoicePlays` 递增；页面出现 duration≈3.019s 的 AudioBufferSourceNode 启动；mp3 资源请求返回 200；无页面/控制台错误。
- [ ] AC-3: 顶部倒计时牌解决触底：考虑 `ar_name_plate` 透明留白，9-slice 节点加高至竖屏 60 / 横屏 52；Gotfridus 数字缩小至 24 / 18（单位 10 / 9）并上移 1px；进度条位于可见牌面下方；chips 位置不变且不重叠。
- [ ] AC-4: 竖屏与横屏截图确认数字在可见牌面内水平/垂直居中、上下留白均衡（约 8–8.5 设计像素），无触底/压金边；zoom 预览清晰可辨。
- [ ] AC-5: web-mobile 构建成功、123 项逻辑测试与 30 项浏览器冒烟全部通过且无错误；`projects/game` 未改；README/licenses/AGENTS 与 Artifact 更新，Review PASS 并归档。
