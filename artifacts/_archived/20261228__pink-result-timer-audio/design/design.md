# 设计说明

## 1. 结算统计框垂直居中

- 原布局：数值 y=statsY+16（竖屏），标签 y=statsY-statsH/2+18，数值贴近上边金线、标签贴近下边金线，中间空隙大。
- 新布局：
  - 竖屏 statsH=74→84，横屏 56→60；Nocturne 内嵌框 `insets=[12,8,12,8]`。
  - 数值与标签相对框中心对称分布：竖屏 valueDy=+8 / labelDy=-16（字号 27/8），横屏 +6 / -9（字号 20/7）。
  - 扣除上下 8px 金边后，内容块上下留白基本相等（竖屏约 16/14 px，横屏约 9/10 px），截图用像素扫描确认内容中心与框中心偏差约 2px 以内。
  - 卡片其余元素位置保持原设计，命中区不变。

## 2. 顶部倒计时牌

- 原布局：数字 y=+7/5、单位 y=+3/1、进度条在牌面内底部；数字接近上沿、视觉偏上。
- 新布局：
  - 竖屏 timerH 58→50、中心 y 42→36；横屏 timerH 46→40、中心 y 30→24。
  - 王冠、数字（26/20）、单位（10.5/9.5）全部以牌面中心 y=0 垂直居中；数字与单位 x 组合居中（-4 / +19 或 +14）。
  - 计时进度条移到牌面正下方（竖屏 y=-(timerH/2+7)，横屏 -(timerH/2+5)，高 6/5），chips 行相应下移（91/66），避免顶到数字。
  - 倒计时进度填充、紧急变红逻辑不变。

## 3. 失败音频

- 实测确认原代码路径实际会调用 `sfx.defeat()`（classic/swordplay 失败均触发；之前主要是听感问题 + 剑斗重复 hit 音效）：
  - 原 `defeat()` 仅 130–392Hz 低频、增益 0.14/0.08/0.16，在手机扬声器/BGM 下容易被淹没。
  - 新 `defeat()`：旋律保留（392→130.81Hz），主音增益 0.22、加入高八度泛音 0.075 与低八度 0.1，另加 196Hz 丧钟、293.66Hz 钟声、98→42Hz 下坠 saw 与 0.6s 低通噪声；共 18 个 tone/noise 事件，小扬声器可辨。
- `GameRoot.handleEvents`：剑斗失败时引擎同一帧推入 `sword_damage` + `player_hit` + `defeat`，原逻辑 `sword_damage` 与 `player_hit` 各播放一次 `sfx.hit` 并各弹一次 Callout；新增 `hasSwordDamage` 批内判断，`player_hit` 不再重复播声音/闪烁/飘字，只负责隐藏操作键。
- `UiLayer.clearCallouts()`：`setResult` 开始时清空未消散的 Callout；修复低帧率下（`uiDt` 结算提前于飘字结束）击败提示盖在结算卡片上的问题。

## 4. 验证

- 通过页面 instrumentation 确认 classic / swordplay 失败时调用序列为 enemyStrike → hit（单次）→ defeat（18 个 tone/noise）→ resultReveal(false)，AudioContext 为 running。
- 截图确认结算统计框（竖/横屏）与计时牌（竖/横屏）文字居中、无贴边/溢出。
