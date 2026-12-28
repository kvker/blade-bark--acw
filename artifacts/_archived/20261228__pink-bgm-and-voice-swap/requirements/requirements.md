# 需求与完成标准（替换失败人声与循环背景音乐）

## 目标

1. 用 `/Users/zweizhao/Documents/开发/我的刀盾.mp3` 替换 Pink 当前的失败人声 `defeat_my_shield.mp3`。
2. 用 `/Users/zweizhao/Documents/开发/我的刀盾-比比拉布.mp3` 作为循环播放的背景音乐（替代原程序化合成 BGM「血月守夜」）。

## 范围与约束

- 修改限于 `projects/pink`（资源、`audio/sfx.ts`、`GameRoot.ts`、文档）与 ACW Artifact；`projects/game` 保持不动。
- 新失败人声内容必须与用户提供的 `/Users/zweizhao/Documents/开发/我的刀盾.mp3` 字节一致；失败时仍由 `defeat` 事件 +0.14s 触发，并保留合成失败音效叠加与结算节奏。
- 背景音乐内容必须与用户提供的 `/Users/zweizhao/Documents/开发/我的刀盾-比比拉布.mp3` 字节一致，以 `loop=true` 循环播放；遵循现有「Music」开关及其 `daodun-dog.music` 持久化偏好；游戏暂停时暂停、恢复时继续；首次用户手势后才开始播放（符合浏览器自动播放策略）；不修改既有 UI 命中区/布局/玩法判定。
- 不修改测试断言；通过真实构建产物与浏览器 instrumentation 验证。

## 完成标准

- [ ] AC-1: `projects/pink/assets/resources/audio/defeat_my_shield.mp3` 已替换为用户提供的 `我的刀盾.mp3`（SHA-256 与源文件一致，约 1.02s）；失败时仍触发一次人声播放且工程构建正常。
- [ ] AC-2: `projects/pink/assets/resources/audio/bgm_bibilabu.mp3` 已引入用户提供的 `我的刀盾-比比拉布.mp3`（SHA-256 一致，约 145.24s），由 `GameRoot.onLoad` 预加载为 `AudioClip`，通过 `AudioSource`（`loop=true`、`playOnAwake=false`）在首次手势后循环播放；原 `Sfx` 程序化 BGM 不再启动（避免双 BGM 叠加）。
- [ ] AC-3: 背景音乐受 Music 开关与暂停控制：关闭 Music 时停止、开启时重新播放；暂停游戏时暂停、恢复/继续/重新开始/回主菜单后恢复；暂停时不再继续播放；`daodun-dog.music=0` 初始不播放。
- [ ] AC-4: 浏览器验证：页面 `getAudioState()` 显示 `bgmLoaded=true`、`bgmLoop=true`、`bgmDuration≈145.24`；首次触摸后 `bgmState=PLAYING` 且 `music=true`、`bars>=1`；存在 duration≈145.24s 且 loop=true 的 WebAudio source 启动；`bgm_bibilabu.mp3` 请求 200；暂停状态 PAUSED、恢复后继续播放；失败音效（新文件约 1.02s）与新 BGM 可共存，无页面/控制台错误。
- [ ] AC-5: web-mobile 构建成功、123 项逻辑测试与 30 项浏览器冒烟全部通过且无错误；`projects/game` 未改；README/licenses/AGENTS 与 Artifact 更新，Review PASS 并归档。
