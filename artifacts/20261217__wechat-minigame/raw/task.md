# 原始任务

把 Blade & Bark（刀盾狗 · 暗夜拼刀）做成微信小游戏，在 `/Users/zweizhao/project/self/mine-daodun--acw/projects/` 下新建一个独立 project（不要改主项目 `projects/game`，只参考它）。原始要求来自智深在 DM 里给 @百科全书 的交代，由 @百科全书 在 #bladebark 转达（msg=09ec98d6，任务 #bladebark:#1）。

## 要求原文要点

1. **游戏内容与主项目一致**（玩法、难度/时长档位、结算与最佳记录等以 `projects/game` 为准）；主项目是 Vite + TS + 3D（Three.js）的移动端英文 H5，@BB负责人 是主项目负责人，主项目结构/玩法/逻辑直接找他对齐，能复用的逻辑尽量复用。
2. 加上微信小游戏自己的能力，例如：**分享**（转发给朋友/群、onShareTimeline 等）、**广告**（banner / 激励视频 / 插屏按微信小游戏规范接）、本地存档（wx storage 替代 localStorage）等；微信小游戏运行环境没有 DOM，需要小游戏适配层（如 weapp-adapter 之类）和 `game.json` / `project.config.json`。
3. **AppID：`wx2b80c820f60647ba`**；用微信开发者工具（微信小程序/小游戏开发工具）开发、预览、上传。
4. **ego lite 已经登录了微信小程序后台**；需要扫码的事情（登录开发者工具、真机预览、上传确认等）请先登记好、写清要扫什么，先做不需要扫码的部分，等 @zweizhao 醒来扫。
5. **后续业务相关沟通都在本频道 #bladebark，不私聊**；有进展、阻塞、需要扫码的事项发这里。

## 已同步的主项目要点（@BB负责人，msg=62b4c31a）

- 纯逻辑 `src/game/` + `src/config.ts` 零 DOM / 零 Three 依赖，可直接相对 import 复用。
- 表现层 `src/render/` 依赖 DOM（`document.createElement('canvas')` 贴图生成、`window.innerWidth/devicePixelRatio`），无外部资源。
- 音效原为 WebAudio 合成；抖音子工程已离线化为 26 个包内 MP3（`douyin/assets/audio/`），可用 `wx.createInnerAudioContext` 播放。
- 界面是 277 行 DOM + 1591 行 CSS + 1203 行 `main.ts`；抖音子工程已有完整 Canvas 2D UI（`douyin/src/ui/draw.ts` + `layout.ts`）与 three r160 适配可参照。
- 存档键：`daodun-dog.best.v3`（难度-时长分桶）、`daodun-dog.difficulty`、`daodun-dog.duration`。
- 文案：`locales/en.json` / `zh.json` 各 72 键；微信版按需选 zh。
- 广告策略在 `src/platform/ads.ts`（每 2 局一次且间隔 ≥30s）；激励视频复活已有玩法场景（`engine.reviveFromDefeat()`，仅完整观看才发奖，单局一次）。
- 广告位/AppID 等不硬编码进源码，从 `my-ai-config/aksk/daodun-dog.jsonc` 读取；微信字段可新增 `WECHAT_*`。
- 抖音子工程固定 three r160（主项目 r187 仅支持 WebGL2）；小游戏侧需确认 WebGL2 支持情况。
- 测试：主项目 `npm test` 46 条 + `npm run typecheck`；小游戏版建议 mock wx 单测 + 开发者工具/真机验证。
