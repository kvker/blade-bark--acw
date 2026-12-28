# 执行摘要（失败额外人声与顶部倒计时触底）

完成时间：2026-12-28（UTC）

## 实际产出

- `projects/pink/assets/resources/audio/defeat_my_shield.mp3`（+ `audio.meta`、`defeat_my_shield.mp3.meta`）
  - 与 `projects/wechat-minigame/assets/audio/defeat_my_shield.mp3` 同文件（24,912 bytes）；Cocos 导入为 `audio-clip`。
- `projects/pink/assets/scripts/GameRoot.ts`
  - `onLoad` 增加 `resources.load('audio/defeat_my_shield', AudioClip, ...)` 预加载；加载失败仅告警并降级。
  - `boot` 创建 `DefeatVoice` 节点挂 `AudioSource`；新增 `playDefeatSound()`：保留 `sfx.defeat()` 并调用 `playOneShot` 播放人声，累加 `defeatVoicePlays`；`getAudioState()` 暴露 `defeatVoiceLoaded` / `defeatVoicePlays`。
- `projects/pink/assets/scripts/ui/UiLayer.ts`
  - 顶部计时牌：竖屏 `timerH 50→60`、横屏 `40→52`；数字字号 `26→24` / `20→18`，单位 `10.5→10` / `9.5→9`，标签 `y 0→+1`；进度条移到可见牌面下方（`-(timerH/2 - (L?5:6))`）；`timerCy`、chips 行与命中区不变。
- 文档：`projects/pink/README.md`（目录、预加载、倒计时与音频说明、已知限制）、`projects/pink/licenses/README.md`（失败人声来源与使用范围）、`projects/pink/AGENTS.md`（资源来源与调用约定）。

## 验证结果

| 检查 | 命令/动作 | 结果 |
| --- | --- | --- |
| Cocos web-mobile 构建 | `node projects/pink/scripts/build.mjs` | 成功，产出 `build/web-mobile/assets/resources/native/34/3452150f-b61c-47be-b8bb-00921c1d471c.mp3`（`execution/logs/build.log`） |
| 纯逻辑测试 | `node projects/pink/tests/run-logic.mjs` | 123 passed / 0 failed（`execution/logs/logic-tests.log`） |
| 浏览器冒烟 | `node projects/pink/tests/browser-smoke.mjs --out /tmp/pink-smoke-voice2` | 30 passed / 0 failed，无页面/控制台错误（`execution/logs/browser-smoke.log`、`screenshots/smoke/`） |
| 失败人声加载 | 页面 `getAudioState()` | 初始 `defeatVoiceLoaded=true`；mp3 请求返回 200（`execution/logs/voice-verify.log`） |
| 失败人声播放 | 包装 `AudioBufferSourceNode.prototype.start` 记录 >2.5s buffer | 经典失败：`defeatVoicePlays=1`，启动 duration 3.019s buffer 1 次；剑斗失败：`defeatVoicePlays=2`，再次启动 1 次；`outcome=defeat`，`errors=[]` |
| 顶部倒计时竖屏 | `screenshots/smoke/timer-portrait.png`、`screenshots/extra/timer-zoom-portrait.png` | 可见牌面约 y=17..54（设计像素），数字亮区 y=25.5..45.5，上下留白均约 8.5 设计像素，居中不触底 |
| 顶部倒计时横屏 | `screenshots/smoke/timer-landscape.png`、`screenshots/extra/timer-zoom-landscape.png` | 可见牌面约 y=8..39.5，数字 y=16..31，上下留白各约 8 设计像素，居中不触底 |
| 参考工程保护 | `git status --short projects/game` | 无输出（未改动） |

## 说明

- 上一轮已将结算统计框居中并补强程序化失败音；本轮补齐小游戏版额外人声，并同时保留程序化失败音作为叠加底音。
- 人声文件前约 1s 为人声、后约 2s 为静默，实测 3.019s 解码时长；结果卡在失败后约 1.08s 出现，听感上人声结束后自然接结算揭示音。
