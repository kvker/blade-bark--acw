# 执行摘要（替换失败人声与循环背景音乐）

完成时间：2026-12-28（UTC）

## 实际产出

- `projects/pink/assets/resources/audio/defeat_my_shield.mp3`：用用户提供的 `/Users/zweizhao/Documents/开发/我的刀盾.mp3` 覆盖（8,377 bytes，SHA-256 `86789b89…a3c4cf` 与源文件一致；解码时长约 0.952s，ffmpeg 容器时长约 1.02s）；保留原 `audio-clip` meta 与资源路径。
- `projects/pink/assets/resources/audio/bgm_bibilabu.mp3`（+ `bgm_bibilabu.mp3.meta`，uuid `8b38c770-f702-402d-a6e9-8dce98d5d55a`）：引入用户提供的 `/Users/zweizhao/Documents/开发/我的刀盾-比比拉布.mp3`（3,486,605 bytes，SHA-256 `c239a4ae…a2f239a` 与源文件一致；145.24s；不转码）；Cocos 构建输出到 `build/web-mobile/assets/resources/native/8b/8b38c770-f702-402d-a6e9-8dce98d5d55a.mp3`。
- `projects/pink/assets/scripts/audio/sfx.ts`：移除程序化 BGM（BGM 常量、`musicGain`/`musicTimer`/`musicNextTime`/`musicBar`、`startBgm/pumpMusic/scheduleMusicBar/musicVoice/organNote/choirNote/pluckNote/timpani/bellNote` 及 `setMusicEnabled/isMusicEnabled/isMusicRunning/scheduledBars`），只保留 WebAudio 音效与环境风声/低音氛围（706→405 行）；不再有双 BGM 叠加。
- `projects/pink/assets/scripts/GameRoot.ts`
  - `onLoad` 并行预加载 `audio/defeat_my_shield` 与 `audio/bgm_bibilabu`（音频就绪计数 2，失败仅告警对应降级，不阻塞启动）。
  - `boot` 创建 `Bgm` 节点并挂 `AudioSource`（`playOnAwake=false`、`loop=true`、`volume=0.6`、`clip=bgmClip`）；保留 `DefeatVoice` 节点。
  - 新增 `unlockAudio()`（包装 `sfx.unlock()` + `bgmUnlocked=true` + `syncBgm()`），替换所有手势调用点的 `sfx.unlock()`；`visibilitychange` 恢复可见处仍只调用 `sfx.unlock()` 避免无手势起播。
  - 新增 `syncBgm()` 状态机：首次手势且 `musicEnabled` 时 `play()`；关闭 Music `stop()`、再开启从头 `play()`；游戏暂停 `pause()`、恢复时从暂停位置 `play()`；`onDestroy()` 停止 BGM。
  - `toggleMusic` 移除 `sfx.setMusicEnabled`（改为 `musicEnabled` 翻转 → `unlockAudio()` → 写偏好与刷新 UI）；`loadPreferences` 不再调用 `sfx.setMusicEnabled`；`pauseGame` 调 `syncBgm()` 暂停；`dismissPause` 经 `unlockAudio()` 恢复。
  - `getAudioState()` 保留 `state/bars/unlocked/music/defeatVoiceLoaded/defeatVoicePlays`，新增 `musicEnabled/bgmLoaded/bgmLoop/bgmState/bgmTime/bgmDuration/bgmPaused/bgmEngaged`；`bars` 在 BGM 正在播放时为 1（兼容冒烟断言）。
- 文档：`projects/pink/README.md`、`AGENTS.md`、`licenses/README.md` 更新资源来源、BGM 循环/开关/暂停行为、`Sfx` 范围与调试状态字段。

## 验证结果

| 检查 | 命令/动作 | 结果 |
| --- | --- | --- |
| 文件一致性 | `shasum -a 256` 对比源文件与 Pink 资源 | 失败人声与 BGM 均与用户提供文件 SHA-256 完全一致 |
| Cocos web-mobile 构建 | `node scripts/build.mjs` | 成功；产出两份 mp3（`execution/logs/build.log`） |
| 纯逻辑测试 | `node tests/run-logic.mjs` | 123 passed / 0 failed（`execution/logs/logic-tests.log`） |
| 浏览器冒烟 | `node tests/browser-smoke.mjs --out /tmp/pink-smoke-final2` | 最终 30 passed / 0 failed，无页面/控制台错误（`execution/logs/browser-smoke.log`）。说明：前一次运行在 SwiftShader 下剑斗精准化解 12s 轮询超时（27/30），重跑 30/30 通过；失败记录留档 `browser-smoke-run1-flaky.log` |
| BGM 初始/解锁 | 无头 Chrome 手机视口 + 真实触摸（`execution/logs/voice-bgm-verify.log`） | 初始 `bgmLoaded=true/bgmLoop=true/bgmDuration=145.24/bgmState=0/music=false`；首次触摸后 `bgmState=1`、`music=true`、`bars=1`、`bgmTime` 0.71→1.21 递增；AudioBufferSourceNode 启动 duration=145.195、loop=true 的 buffer；mp3 请求 200 |
| BGM Music 开关 | 点击菜单 MUSIC 按钮 | 关闭：`bgmState=3`（STOPPED）、`music=false`、`musicEnabled=false`、`bars=0`、`bgmTime=0`、localStorage=`0`；再次开启：`bgmState=1`、`bgmTime` 重新递增、localStorage=`1` |
| BGM 初始偏好 `music=0` | 重载前写入 `daodun-dog.music=0` 后触摸并开启（`execution/logs/music-off-pref.log`） | 触摸后保持 `bgmEngaged=false`、`bgmState=0`、`music=false`；点击 MUSIC 才启动 `bgmState=1`、`music=true` |
| BGM 暂停/恢复 | 经典对局按 P 暂停，`resumeGame()` 恢复 | 暂停：`bgmState=2`、`bgmPaused=true`、`music=false`，0.6s 内 `bgmTime` 保持 3.25 不变；恢复：`bgmState=1`、`bgmPaused=false`，`bgmTime` 3.56→4.06 继续递增 |
| 失败人声替换 | 经典/剑斗失败 instrumentation | `defeatVoicePlays` 1→2；每次失败触发一次 duration=0.952s、loop=false 的 AudioBufferSourceNode（新短人声），无旧 3.019s buffer；BGM 在结算期间保持 PLAYING（`bars=1`）；`errors=[]` |
| 参考工程保护 | `git status --short projects/game` | 无输出（未改动） |

## 说明

- 新失败人声为 0.952s 解码时长，短于 1.08s 结算延迟，不会拖尾；`Sfx.defeat()` 合成底音保留叠加。
- BGM 循环由 Cocos `AudioPlayerWeb` 的 `loop=true` WebAudio buffer source 实现（无缝隙重复）；音量为 0.6 以让受击/失败音效与「我的刀盾」人声保持清晰。
- 旧 `projects/wechat-minigame` 的 `defeat_my_shield.mp3` 不再被 Pink 使用，Pink 资源已替换为用户提供文件。
