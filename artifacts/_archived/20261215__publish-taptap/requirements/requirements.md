# TapTap H5 发布准备与提交

## 目标
将 Blade & Bark 作为 H5 游戏提交到 TapTap：准备符合 TapTap 目录结构的 H5 压缩包、中英文配置化文本、中文素材与文案，使用 TapTap CLI 完成资料/资质/包体与提审。

## 完成标准
- [x] AC-1: 安装并登录 TapTap CLI，记录 developerId/appId 到 my-ai-config。
- [x] AC-2: 产出符合 TapTap H5 要求的压缩包（顶层唯一 blade-and-bark/ 含 index.html 与 i18n.json），archive_preflight violations=[]，已上传并绑定主包位。
- [x] AC-3: 产出 TapTap 图标/截图/16:9 宣传图与中文提交资料；支持 GAME_LOCALE 配置化多语言并从 i18n.json 加载。
- [x] AC-4: 通过 taptap-cli 创建 H5 游戏草稿、上传包体与素材、补全必填资料与资质（适龄 12+、AI 声明、隐私声明）、设置平台正式上线并提交审核。
- [x] AC-5: 更新文档与 my-ai-config 并完成 Review。
