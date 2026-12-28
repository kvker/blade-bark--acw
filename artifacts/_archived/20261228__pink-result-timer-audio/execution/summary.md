# 执行摘要（结算统计/倒计时居中与失败音频）

完成时间：2026-12-28（UTC）

## 实际产出

- `projects/pink/assets/scripts/ui/UiLayer.ts`
  - 结算统计框：竖屏 statsH 74→84、横屏 56→60、内嵌框 insets `[12,8,12,8]`；数值/标签相对框中心对称（竖屏 +8/-16，横屏 +6/-9），内容上下居中。
  - 顶部计时牌：竖屏 timerH 50/中心 y36，横屏 timerH 40/中心 y24；王冠+数字+单位在牌面内水平/垂直居中；进度条移到牌面下方；chips 行 y 改为 91/66。
  - 新增 `clearCallouts()`，`setResult` 开始时清空场上飘字，避免击败 Callout 覆盖结算卡片。
- `projects/pink/assets/scripts/audio/sfx.ts`
  - `defeat()` 增益提升并加入高八度泛音、196Hz/293.66Hz 钟声、98→42Hz 下坠 saw 与低通噪声，解决手机小扬声器下低频听不清的问题（调用次数由 11 增至 18）。
- `projects/pink/assets/scripts/GameRoot.ts`
  - `handleEvents` 识别同一批事件是否已含 `sword_damage`；剑斗失败不再重复播放 `sfx.hit` 与重复飘字，仅保留一次受击反馈。
- `projects/pink/README.md`：补充结算/计时牌居中对齐与失败音频说明。

## 验证结果

| 检查 | 命令/动作 | 结果 |
| --- | --- | --- |
| Cocos web-mobile 构建 | `node projects/pink/scripts/build.mjs` | 成功（`execution/logs/build.log`） |
| 纯逻辑测试 | `node projects/pink/tests/run-logic.mjs` | 123 passed / 0 failed（`execution/logs/logic-tests.log`） |
| 浏览器冒烟 | `node projects/pink/tests/browser-smoke.mjs --out /tmp/pink-smoke-fix3` | 30 passed / 0 failed，无页面/控制台错误（`execution/logs/browser-smoke.log`、`screenshots/smoke/`） |
| 结算统计框 | `screenshots/extra/result-swordplay-defeat-{portrait,landscape}.png`、`smoke/result-defeat-classic.png` | 数值与标签组在统计框内上下居中；像素扫描内容中心与框中心偏差约 2px；无贴顶/贴底 |
| 顶部倒计时 | `screenshots/smoke/timer-{portrait,landscape}.png` | 28 s / 30 s 在牌面内水平/垂直居中，进度条位于牌面下方，chips 行不重叠 |
| 失败音频 | 页面 instrumentation：`__daodun.sfx` 包装 `hit`/`defeat` | classic/swordplay 均调用一次 `hit` 后调用 `defeat`（18 个 tone/noise），随后 `resultReveal(false)`；AudioContext=running |
| Callout 清理 | `smoke/result-defeat-classic.png`、`extra/result-swordplay-defeat-portrait.png` | 结算卡片上无残留 “Cleaved!”/“Your guard was broken” 飘字 |
| 参考工程保护 | `git status --short projects/game` | 无输出（未改动） |

## 说明

- 失败音频在原代码中实际有调用（不是事件未触发），本次主要解决可听度不足与剑斗失败重复 hit 音效遮蔽的问题，并增强失败提示音。
- 未修改游戏判定、数值、测试断言或 `projects/game`。
