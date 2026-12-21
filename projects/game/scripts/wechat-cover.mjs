#!/usr/bin/env node
/**
 * 微信小游戏「通用素材封面」650×250（13:5 超宽横幅）—— 概念主视觉（纯画面，无任何文字/图标/logo）。
 *
 * 微信《小游戏-游戏配图设计规范》/后台「运营素材管理 → 通用素材封面」要求：
 * - 650×250 px 直角矩形 JPG/JPEG，< 80KB（本脚本压到 ≤ 75KB 留余量），1 张；
 * - 左 216×250 为辅助图形展示区、右 434×250 为主要图形展示区（主要图形居中或靠右，左侧要有辅助元素平衡）；
 * - ⚠️ 不可出现游戏 icon、logo、slogan、游戏名等任何文字；不要纯实机截图；不要自带暗色蒙版（微信会叠黑色蒙版）；
 * - 不放手机外框。
 *
 * 底图：`store/raw/wechat-cover-hero.png`（gpt-image-2 生成 1536×1024：右侧刀盾狗持剑盾 vs 吸血鬼，
 * 左侧为暗夜墓园墓碑/十字架/雾/余烬等辅助元素；提示词 `store/raw/wechat-cover-hero.prompt.txt`）。
 * 渲染：HTML 2x 画布 1300×500 → PNG 母版 `store/wechat/cover-650x250@2x.png` → ffmpeg lanczos 缩到 650×250
 * JPEG `store/wechat/cover-650x250.jpg`（上传微信后台用这张，自动压到 ≤75KB）。
 *
 * 用法：node scripts/wechat-cover.mjs
 */
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const heroFile = [
  path.join(root, 'store', 'raw', 'wechat-cover-hero.png'),
  path.join(root, 'store', 'keyart-16x9.png'),
].find((p) => fs.existsSync(p));
if (!heroFile) {
  console.error('找不到主视觉底图：store/raw/wechat-cover-hero.png');
  process.exit(1);
}
const heroDataUrl = `data:image/png;base64,${fs.readFileSync(heroFile).toString('base64')}`;
const exe = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ffmpeg = fs.existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';

// 2x 画布（母版 1300×500，成品 650×250）
const W = 1300;
const H = 500;
const MAX_BYTES = 75 * 1024; // 后台硬限 80KB，留 5KB 余量

// 纯画面：主视觉铺满，不加任何文字/图标/蒙版/边框；右侧 2/3 是刀盾狗 vs 吸血鬼，左侧 1/3 是墓园/墓碑/雾/余烬。
// object-position 纵向 25%：让吸血鬼发顶与刀盾狗脚掌都尽量完整落在 250px 高画幅内。
const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #0b0a1c; }
  .cover { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; }
  .hero { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 25%;
    filter: saturate(1.10) contrast(1.05) brightness(1.04); }
</style>
</head>
<body>
  <div class="cover"><img class="hero" src="${heroDataUrl}" alt=""></div>
</body>
</html>`;

const outDir = path.join(root, 'store', 'wechat');
fs.mkdirSync(outDir, { recursive: true });
const png2x = path.join(outDir, 'cover-650x250@2x.png');
const jpg = path.join(outDir, 'cover-650x250.jpg');

const browser = await chromium.launch({ headless: true, executablePath: exe });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: 'zh-CN' });
const page = await ctx.newPage();
await page.setContent(html, { waitUntil: 'load' });
await page.waitForTimeout(200);
await page.screenshot({ path: png2x });
await ctx.close();
await browser.close();

// 缩到 650×250 并按质量从高到低尝试，直到 JPEG ≤ 75KB
let usedQ = null;
for (const q of [2, 3, 4, 5, 6, 7, 8]) {
  const r = spawnSync(ffmpeg, ['-y', '-i', png2x, '-vf', 'scale=650:250:flags=lanczos', '-q:v', String(q), '-pix_fmt', 'yuvj420p', jpg], { stdio: 'ignore' });
  if (r.status !== 0) throw new Error('ffmpeg convert failed');
  usedQ = q;
  if (fs.statSync(jpg).size <= MAX_BYTES) break;
}
const jpgSize = fs.statSync(jpg).size;
if (jpgSize > 80 * 1024) throw new Error(`JPEG 仍大于 80KB：${jpgSize} B`);
console.log(`master: ${path.relative(root, png2x)} ${(fs.statSync(png2x).size / 1024).toFixed(1)} KiB (1300×500)`);
console.log(`upload: ${path.relative(root, jpg)} ${(jpgSize / 1024).toFixed(1)} KiB (650×250, q=${usedQ}, hero: ${path.relative(root, heroFile)})`);
