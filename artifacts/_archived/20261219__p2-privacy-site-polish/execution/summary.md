# 执行摘要

## 改动清单

- `projects/privacy-site/{index,privacy,terms,support,data-deletion,404}.html`
  - header 导航统一为 5 项：Home / Privacy Policy / Terms of Use / Support / Data Deletion；各页当前项保留 `aria-current="page"`（404 无当前项）。
  - footer 统一为：版权 + 邮箱联系 + `<nav class="footer-nav" aria-label="Footer">` 同 5 项链接；404 页新增同款页脚。
  - `index.html` 新增 Support 卡片（位于 Terms of Use 与 Data Deletion 之间）。
  - P1 ② 已定稿的正文段落、meta、日期零改动（正文 diff 仅 P1 文本 + 上述结构/卡片）。
- `projects/privacy-site/assets/style.css`
  - `.nav a`：`display:inline-flex; align-items:center; min-height:44px; padding:0 2px;`；`.nav { gap: 0 18px; }`。
  - `footer` 改为纵向 flex（column，gap 6px）；新增 `.footer-nav`（flex wrap，gap 0 18px）与 `.footer-nav a`（min-height 36px）。
  - `.hero::before` 改为径向暗角（左下更深）+ 顶部/底部线性遮罩；`.hero__body` 加 text-shadow；`.cards` minmax 240px → 210px（桌面 4 卡一行）。
  - `@media (max-width: 560px)`：header 紧凑（gap 0，padding 12px 0 4px）、导航 13.5px / gap 14px、hero min-height 300px、eyebrow 11px / letter-spacing 0.14em、h1 clamp(30px, 9vw, 44px)、页脚 gap 16px。

## 验证证据（execution/p2-check.txt）

- 6 页 × 390/320/1024：`bad=0`；无横向溢出、无断链、导航 5 项/页脚 5 项/当前页标记全部符合。
- 导航链接命中高度 44px（390/320/1024 全部）；页脚链接 36px；390/320 下导航 2 行、1024 下 1 行；首页卡片 390/320 单列 4 行、1024 一行 4 列。
- 390 hero：eyebrow 高 19px、41..349，卡片 20..370（两侧各留 21px）；320：41..279 vs 20..300。
- 截图：`tmp/recon/p2-index-390.png`（全页）、`p2-index-320.png`、`p2-404-390.png`、`p2-privacy-footer-390.png` 等；hero 底部/左侧暗角明显、白字对比度提升。
- `git diff` 复核：privacy/terms/data-deletion/support 正文除 P1 改动外无变化；index 仅新增 Support 卡片 + 页脚 + 导航。

## 备注

- P2 #6/#7/#9 按 @BB负责人 安排暂缓（等「举盾动作化」改动落地，避免 main.ts/locales/style.css 冲突）。
- support.html 的 “Hold Shield” 操作说明在盾改点按后需同步（@BBPublish负责人 已记着再审一次）。
