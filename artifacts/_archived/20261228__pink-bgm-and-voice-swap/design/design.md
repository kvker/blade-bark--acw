# 设计说明

## 1. 失败人声替换

- 将 `~/Documents/开发/我的刀盾.mp3`（8,377 bytes，约 1.02s）复制覆盖 `projects/pink/assets/resources/audio/defeat_my_shield.mp3`，保留原 `audio-clip` meta 与资源路径，避免修改 `GameRoot` 加载路径；构建后校验资源内容与源文件 SHA-256 一致，并确认浏览器启动的失败人声 buffer 时长由 3.019s 变为约 1.02s。
- 仍由 `defeat` 事件 +0.14s 调用 `playDefeatSound()`：`Sfx.defeat()` + `DefeatVoice.playOneShot(...)`。

## 2. 背景音乐改为循环 mp3

- 复制 `~/Documents/开发/我的刀盾-比比拉布.mp3`（约 3.3MB，2:25，44.1kHz stereo）到 `assets/resources/audio/bgm_bibilabu.mp3`（文件内容不改动/不转码），由 Cocos 构建导入为 `audio-clip`。
- `GameRoot.onLoad` 与模型、UI 主题、失败人声一并预加载 `audio/bgm_bibilabu`（失败不阻塞启动，仅无 BGM 告警）。
- `boot` 创建 `Bgm` 子节点并挂 `AudioSource`：`playOnAwake=false`、`loop=true`、`volume=0.6`（压低背景音避免盖住受击/失败音效与「我的刀盾」人声）、`clip=bgmClip`。
- 移除 `Sfx` 内程序化 BGM（常量、`musicGain`、定时调度与所有合成方法），`Sfx` 只保留 WebAudio 音效与环境风声/低音氛围；避免两套 BGM 同时响。同步删除 `Sfx.setMusicEnabled/isMusicEnabled/isMusicRunning/scheduledBars`，改由 `GameRoot` 控制背景音乐。
- 播放状态机（`GameRoot`）：
  - `unlockAudio()` 包装 `sfx.unlock()`，首次用户手势时置 `bgmUnlocked=true`，再调用 `syncBgm()`；所有原本的 `sfx.unlock()` 手势调用点（选择、点击、开始、键盘、滑动等）改走 `unlockAudio()`；页面 `visibilitychange` 恢复可见仍只调用 `sfx.unlock()`，避免无手势触发 BGM。
  - `syncBgm()` 计算 `wantPlaying = bgmUnlocked && musicEnabled && !paused && !adPlaying`：
    - 需要播放且尚未 engaged → `source.play()` 并记录 `bgmEngaged=true`；
    - 处于游戏暂停标记且恢复 wantPlaying → `source.play()`（Cocos WebAudio 播放器从暂停的 currentTime 继续）；
    - 关闭 Music 或未解锁 → `source.stop()` 并清空 engaged/paused（再开启时从头播放）；
    - 游戏暂停/广告 → `source.pause()` 并记录 `bgmGamePaused=true`。
  - `toggleMusic()`：翻转 `musicEnabled` 后调用 `unlockAudio()`（含 `syncBgm()`）→ 关闭即 stop、开启即 play；仍调用 `sfx.click()`、写 `daodun-dog.music`、刷新菜单 UI。
  - `loadPreferences()` 不再调用 `sfx.setMusicEnabled`；初始 `musicEnabled` 由本地偏好决定，未解锁前不播放。
  - `pauseGame()` 在 `sfx.setPaused(true)` 后调用 `syncBgm()` 暂停 BGM；`dismissPause()` 在 `sfx.setPaused(false)` 后调用 `unlockAudio()` 恢复 BGM。
  - `onDestroy()` 停止 BGM source。
- 调试钩子 `getAudioState()`：
  - 保留 `state`、`unlocked`、`music`、`bars`、`defeatVoiceLoaded`、`defeatVoicePlays`；其中 `bars` 为兼容冒烟断言改为「BGM 正在播放 ? 1 : 0」，`music` 为 `bgmSource.playing`。
  - 新增 `musicEnabled`、`bgmLoaded`、`bgmLoop`、`bgmState`、`bgmTime`、`bgmDuration`、`bgmPaused`、`bgmEngaged`，便于验证循环/暂停/开关。

## 3. 验证方式

- SHA-256 对比资源与用户源文件。
- 构建后 `build/web-mobile/assets/resources/native/...mp3` 两份资源存在；浏览器请求 200。
- Chrome 无头手机视口真实触摸：
  - 初始 `bgmLoaded=true/bgmDuration≈145.24/bgmLoop=true`、`bgmState=0`（未解锁不播放）。
  - 首次触摸后 `bgmState=PLAYING`、`bgmTime` 随时间递增；instrumentation 检测 loop=true、duration≈145.24 的 AudioBufferSourceNode 启动。
  - 点击 Music 关闭：`bgmState=STOPPED`、`music=false`、`musicEnabled=false`；再次开启：恢复 PLAYING 且时间重新递增。
  - 开始对局并按 P 暂停：`bgmState=PAUSED`、暂停期间 `bgmTime` 不变；恢复倒计时后回到 PLAYING 且 `bgmTime` 继续递增；退出/重开流程不重启 BGM（继续）。
  - 经典/剑斗失败：新失败人声 buffer（duration≈1.02s）各启动一次，BGM 继续播放。
  - 无页面/控制台错误；冒烟 30 项通过（`bars>=1` 断言兼容）。
