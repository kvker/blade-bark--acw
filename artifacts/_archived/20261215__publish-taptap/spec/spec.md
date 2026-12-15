# 执行方案

1. 安装 `@taptap/cli`，运行 `taptap-cli version` / `overview` 检查登录态；若未登录，启动 `taptap-cli auth login` 获取授权链接并请用户完成。
2. 新增 `GAME_PLATFORM=web` 的 `dist-taptap` 构建与 `release/daodun-dog-taptap.zip`（顶层唯一文件夹 `blade-and-bark/` 内为 index.html 与 assets/），打包脚本校验目录结构与体积。
3. 生成 TapTap 素材：icon-1024（沿用）、3 张 16:9 实机截图（<2MB）、16:9 封面（<2MB，仅游戏名）、中文/英文文案。
4. 使用 CLI schema 与 dry-run 查询创建游戏/上传 H5/上传素材/提审参数，在授权可用时执行，否则记录最小待办。
5. 同步 `PUBLISHING.md`、`store/listing.md`、`my-ai-config/aksk/daodun-dog.jsonc` 并完成 Review。
