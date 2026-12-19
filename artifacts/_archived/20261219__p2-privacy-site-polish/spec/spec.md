# 执行规格

1. 统一 header（6 页）：`<nav class="nav" aria-label="Site">` 含 5 个链接，顺序 Home / Privacy Policy / Terms of Use / Support / Data Deletion；当前页加 `aria-current="page"`（404 无当前页）。
2. 统一 footer（6 页，含 404）：
   ```html
   <footer>
     <span>© 2026 Blade & Bark. All rights reserved.</span>
     <span>Contact: <a href="mailto:zweizhao@foxmail.com">zweizhao@foxmail.com</a></span>
     <nav class="footer-nav" aria-label="Footer"> ...5 links... </nav>
   </footer>
   ```
3. index.html cards 增加 Support 卡片（放在 Terms of Use 与 Data Deletion 之间，或最后——按 Privacy/Terms/Support/Data Deletion 顺序）。
4. assets/style.css：
   - `.nav a`：`display:inline-flex; align-items:center; min-height:44px; padding: 0 2px;`
   - `.nav`：`gap: 0 18px;`
   - `footer`：改为纵向 flex（column，gap 4px），`.footer-nav { display:flex; flex-wrap:wrap; gap: 0 18px; }`，`.footer-nav a { display:inline-flex; align-items:center; min-height:36px; color: var(--muted); }`
   - `.hero::before` 增加径向/线性暗角；`.hero__body` 加 text-shadow；`.cards` minmax 240px → 210px 以在 920px 容器 4 卡一行。
   - `@media (max-width: 560px)`：`.site-header { padding: 10px 0 4px; gap: 0; }`；`.nav { gap: 0 14px; font-size: 13.5px; }`；`.eyebrow { font-size: 11px; letter-spacing: .14em; }`。
5. 验证：site-check 脚本更新（新增链接数、nav 项、命中高度、aria-current 断言）+ 截图对比；`git diff` 确认正文零改动。
