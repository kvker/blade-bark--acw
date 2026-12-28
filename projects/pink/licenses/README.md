# 第三方素材许可与来源（projects/pink）

本项目是私有游戏项目；以下素材仅作为《刀盾狗 · 暗夜拼刀》游戏成品的一部分使用，不再单独分发或作为素材包转售。原始许可全文见同目录对应文件。

| 素材包 | 作者 / 来源 | 本项目使用内容 | 许可要点 | 许可文件 |
| --- | --- | --- | --- | --- |
| **Ashen Relic — Metroidvania UI Pack** | ALXM369 (itch.io) | 面板（large / medium）、按钮（wide normal / hover、small normal）、name plate、divider、等级/难度图标（sword / shield / crown / skull）、Boss 血条框与填充、生命宝珠、圆形动作按钮；并以其 `action_button_blank` + `icon_sword` / `icon_shield` 合成 `ui_pad_strike.png` / `ui_pad_block.png` | 可用于商业/非商业游戏，可修改/调色/缩放并随成品分发；不得作为独立素材包再分发；署名欢迎非必需 | `AshenRelic_LICENSE.txt` |
| **Nocturne — Dark Fantasy UI Frames v1.2** | Mayklayn (itch.io) | `panel_inset`（规则卡片/HUD 小信息块/结算统计框）、`button_secondary_normal`（次要按钮）、`progress_track` / `progress_fill`（计时条） | 可用于任意游戏/应用，可修改；不得单独再分发素材文件；署名欢迎非必需 | `Nocturne_LICENSE.txt` |
| **Bevelwick Dark Fantasy / Gothic RPG UI Kit Lite 0.1.0** | Adrian Kasprzyk (itch.io) | `bw_gothui_panel_gothic`（菜单规则卡片面板） | 可用于个人/商业游戏，可修改；不得单独再分发/转售素材；署名欢迎非必需 | `Bevelwick_LICENSE.txt` |
| **Gotfridus** | GGBotNet (ggbot.net) | `Gotfridus.ttf`（标题、按钮、计时/统计数字、倒计时、Callout 字体） | SIL Open Font License 1.1（保留字体名 Gotfridus） | `Gotfridus_OFL.txt` |
| **`defeat_my_shield.mp3`（「我的刀盾」失败人声）** | 用户提供 `~/Documents/开发/我的刀盾.mp3`（已替换原 `projects/wechat-minigame` 版本） | 被击败时叠加播放的人声（约 1.02s） | 仅随游戏成品使用，不再单独分发或作为素材包转售 | 无独立许可文件（用户提供） |
| **`bgm_bibilabu.mp3`（循环背景音乐）** | 用户提供压缩版 `~/Downloads/我的刀盾-比比拉布_converted.mp3`（替换原 `~/Documents/开发/我的刀盾-比比拉布.mp3`） | 首次手势后循环播放的背景音乐（2:25，284KB / 8kHz mono，volume 0.1） | 仅随游戏成品使用，不再单独分发或作为素材包转售 | 无独立许可文件（用户提供） |

素材文件位置：`assets/resources/ui/art/`（PNG）、`assets/resources/ui/fonts/Gotfridus.ttf`、`assets/resources/audio/defeat_my_shield.mp3` 与 `assets/resources/audio/bgm_bibilabu.mp3`；UI 素材运行时由 `assets/scripts/ui/theme.ts` 预加载为 `ImageAsset` / `Font`，通过 `SpriteFrame.createWithImage` 与 9-slice 渲染；失败人声与 BGM 由 `GameRoot.onLoad` 预加载为 `AudioClip`，分别经 `AudioSource.playOneShot` 与循环 `AudioSource` 播放。
