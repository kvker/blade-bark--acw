#!/usr/bin/env node
/**
 * 抖音小站投稿封面候选（竖版 1080×1920 PNG/JPG，≤10MB；9:16 供给，发布页会按 3:4 居中裁切展示）。
 *
 * 规范（douyin-interact-bridge-skill · references/container.md §4）：
 * - 供给 9:16（1080×1920）；名称/关键视觉/装饰按钮须在 3:4 居中裁切（y 240..1680）内完整可见；
 * - 名称距顶部、左右留边；装饰按钮靠下（本图放在 3:4 裁切内、距原图底部 > 76pt 的位置），文案 ≤4 字；
 * - 封面放在工程目录外：`store/douyin/`（不放进 projects/game/douyin/，避免打包进首包）。
 *
 * 底图：`store/keyart-9x16.png`（1080×1920 主视觉：血月古堡上的吸血鬼 vs 台阶下的刀盾狗）。
 * 用法：node scripts/douyin-cover.mjs [--variant full|classic|frenzy|swordplay|all]（默认 all）
 * 输出：store/douyin/cover[-<variant>]-1080x1920.png（投稿用）、.jpg（转 JPG 备选）、
 *       cover[-<variant>]-3x4-preview.png（3:4 居中裁切预览，检查名称/按钮/关键视觉完整）。
 * 变体（#35）：classic / frenzy / swordplay 为三个单模式子游戏各一套封面（小标题、钩子、装饰按钮不同）。
 */
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const bgFile = path.join(root, 'store', 'keyart-9x16.png');
if (!fs.existsSync(bgFile)) {
  console.error('找不到底图 store/keyart-9x16.png');
  process.exit(1);
}
const outDir = path.join(root, 'store', 'douyin');
fs.mkdirSync(outDir, { recursive: true });
const exe = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ffmpeg = fs.existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const bg = `data:image/png;base64,${fs.readFileSync(bgFile).toString('base64')}`;

const W = 1080;
const H = 1920;

/** 变体封面文案：eyebrow 小标题 / hook 难度钩子 / cta 装饰按钮（≤4 字）；prefix 为输出文件名前缀 */
const COVERS = {
  full: { eyebrow: '三模式 · 四档难度 · 一刀即败', hook: '这游戏巨难！！！', cta: '开始守夜', prefix: '' },
  classic: { eyebrow: '经典 · 一刀即败 · 看穿前摇', hook: '这游戏巨难！！！', cta: '开始守夜', prefix: 'classic-' },
  frenzy: { eyebrow: '狂暴 · 连段狂潮 · 以攻止攻', hook: '越斩越快！！！', cta: '迎战狂潮', prefix: 'frenzy-' },
  swordplay: { eyebrow: '剑斗 · 六路滑刀 · 破解硬直', hook: '一刀破局！！！', cta: '拔刀对决', prefix: 'swordplay-' },
};
const argv = process.argv.slice(2);
const vIdx = argv.indexOf('--variant');
const requested = (vIdx >= 0 ? argv[vIdx + 1] : argv.find((a) => a.startsWith('--variant='))?.slice('--variant='.length)) || 'all';
const targets = requested === 'all' ? Object.keys(COVERS) : COVERS[requested] ? [requested] : null;
if (!targets) {
  console.error(`未知 variant：${requested}（可选 full / classic / frenzy / swordplay / all）`);
  process.exit(1);
}

const browser = await chromium.launch({ headless: true, executablePath: exe });

for (const variant of targets) {
  const cv = COVERS[variant];
  const html = `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #07040b; }
  body { font-family: "PingFang SC", "Hiragino Sans GB", "Helvetica Neue", sans-serif; color: #fff; }
  .poster { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; isolation: isolate; }
  .bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 50%; }
  .scrim-top { position: absolute; inset: 0 0 auto 0; height: 700px;
    background: linear-gradient(180deg, rgba(7,4,14,.95) 0%, rgba(7,4,14,.82) 34%, rgba(7,4,14,.46) 68%, rgba(7,4,14,0) 100%); }
  .scrim-bottom { position: absolute; inset: auto 0 0 0; height: 420px;
    background: linear-gradient(0deg, rgba(7,4,14,.94) 0%, rgba(7,4,14,.62) 42%, rgba(7,4,14,0) 100%); }
  .vignette { position: absolute; inset: 0; box-shadow: inset 0 0 180px 40px rgba(0,0,0,.62); pointer-events: none; }
  .top { position: absolute; left: 64px; right: 64px; top: 292px; text-align: center; }
  .eyebrow { display: inline-block; padding: 10px 26px; border-radius: 999px;
    border: 2px solid rgba(248, 205, 128, .72); background: rgba(24, 12, 22, .62); color: #ffe1a8;
    font-weight: 700; font-size: 30px; letter-spacing: .16em; text-shadow: 0 2px 8px rgba(0,0,0,.8); }
  h1 { margin-top: 22px; font-family: "Songti SC", "STSong", Georgia, serif; font-weight: 900;
    font-size: 96px; line-height: 1.08; letter-spacing: .05em;
    background: linear-gradient(180deg, #fff7e2 0%, #ffe0a0 30%, #f6b24a 62%, #d9862a 100%);
    -webkit-background-clip: text; background-clip: text; color: transparent;
    filter: drop-shadow(0 4px 0 rgba(40,16,4,.82)) drop-shadow(0 10px 26px rgba(0,0,0,.85)); }
  .hook { margin-top: 18px; font-weight: 900; font-size: 88px; line-height: 1; letter-spacing: .02em;
    background: linear-gradient(180deg, #fff6c8 0%, #ffd84a 36%, #ff9c1f 68%, #e2331b 100%);
    -webkit-background-clip: text; background-clip: text; color: transparent;
    filter: drop-shadow(0 5px 0 rgba(36,8,4,.92)) drop-shadow(0 12px 28px rgba(0,0,0,.85)) drop-shadow(0 0 28px rgba(255,100,30,.4)); }
  .cta { position: absolute; left: 50%; top: 1540px; transform: translateX(-50%);
    width: 400px; height: 96px; border-radius: 999px; display: flex; align-items: center; justify-content: center; gap: 16px;
    background: linear-gradient(180deg, #ffe19a 0%, #ffb24a 55%, #ff9330 100%);
    border: 3px solid rgba(255,246,214,.82); box-shadow: 0 14px 34px rgba(0,0,0,.6), 0 0 34px rgba(255,170,70,.45); }
  .cta span { color: #1b1208; font-weight: 900; font-size: 42px; letter-spacing: .18em; padding-left: .18em; }
  .cta svg { width: 44px; height: 44px; }
</style></head>
<body>
  <div class="poster">
    <img class="bg" src="${bg}" alt="">
    <div class="scrim-top"></div>
    <div class="scrim-bottom"></div>
    <div class="vignette"></div>
    <div class="top">
      <div class="eyebrow">${cv.eyebrow}</div>
      <h1>刀盾狗 · 暗夜拼刀</h1>
      <div class="hook">${cv.hook}</div>
    </div>
    <div class="cta">
      <span>${cv.cta}</span>
      <svg viewBox="0 0 24 24" fill="none" stroke="#1b1208" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>
    </div>
  </div>
</body></html>`;

  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: 'zh-CN' });
  const page = await ctx.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const png = path.join(outDir, `cover-${cv.prefix}1080x1920.png`);
  const jpg = path.join(outDir, `cover-${cv.prefix}1080x1920.jpg`);
  const preview = path.join(outDir, `cover-${cv.prefix}3x4-preview.png`);
  await page.screenshot({ path: png });
  await ctx.close();

  // 3:4 居中裁切预览（1080×1440，对应 y 240..1680），核对名称 / 关键视觉 / 装饰按钮完整
  let r = spawnSync(ffmpeg, ['-y', '-i', png, '-vf', 'crop=1080:1440:0:240', preview], { stdio: 'ignore' });
  if (r.status !== 0) throw new Error('ffmpeg 3:4 preview failed');
  r = spawnSync(ffmpeg, ['-y', '-i', png, '-q:v', '2', '-pix_fmt', 'yuvj420p', jpg], { stdio: 'ignore' });
  if (r.status !== 0) throw new Error('ffmpeg jpg failed');
  for (const f of [png, jpg, preview]) {
    console.log(`${path.relative(root, f)} ${(fs.statSync(f).size / 1024 / 1024).toFixed(2)} MiB`);
  }
}
await browser.close();
