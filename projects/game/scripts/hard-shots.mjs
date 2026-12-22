#!/usr/bin/env node
/**
 * 难度卖点改版（2026-12-22）：「这游戏巨难！！！」高难向素材。
 *
 * 真实游戏画面（当前 main）：
 * - HELL 难度实机截图：三模式菜单（HELL + SWORDPLAY + BOSS HP 100）、经典/狂暴前摇、失败结算 DEFEATED、
 *   剑斗 HELL 224ms 破绽（显示 225ms）与普通 450ms 破绽、剑斗 3 心耗尽落败、破绽反击瞬间；
 * - 英文输出 `store/hard/*.png`（1920×1080 与 1080×1920）；中文输出 `store/hard/zh/*.png`（需 dist-taptap 为 zh 构建：
 *   `GAME_LOCALE=zh npm run build:taptap`，英文 `npm run build:taptap` 或 `GAME_LOCALE=en npm run build:taptap`）；
 * - TapTap 候选高难截图（4 张 1920×1080 JPG <2MB，替代/补充现有截图位用）：`store/hard/taptap/{en,zh}/screenshot-*.jpg`；
 * - 允许卖点文字的渠道用排版宣传图（itch 页面 / itch 封面等）：
 *   `store/hard/promo-brutally-hard-{en,zh}-1920x1080.jpg`、`store/hard/itch-cover-{en,zh}-630x500.png`。
 *
 * 规则红线（不要违反）：
 * - TapTap 16:9 宣传图机审只允许完整游戏标题（不加「巨难」等任何额外文字）→ 本脚本不动 store/taptap 与 store/taptap/zh 下的 cover-1920x1080.jpg，
 *   TapTap 只靠截图表达难度；
 * - 微信通用素材封面 650×250 不得有任何文字/logo/暗色蒙版 → 本脚本不动 `store/wechat/`；
 * - CrazyGames 封面/预览视频仅游戏标题 → 难度只靠 HELL 实机画面表达（见 scripts/hard-video.mjs）。
 *
 * 用法：先 `npm run build` + `npm run preview`（127.0.0.1:4173 英文 dist）；
 *      中文图需 `GAME_LOCALE=zh npm run build:taptap`；然后 `node scripts/hard-shots.mjs`。
 */
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const root = process.cwd();
const outDir = path.join(root, 'store', 'hard');
fs.mkdirSync(outDir, { recursive: true });
const exe = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ffmpeg = fs.existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const baseEn = process.argv.find((a) => a.startsWith('http')) ?? 'http://127.0.0.1:4173/';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
function serveDir(dir) {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
    const file = path.join(dir, rel);
    if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end('not found'); return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

// 中文截图：dist-taptap 是 zh 构建时启用（GAME_LOCALE=zh npm run build:taptap；语言写在 i18n.json 的 lang）
const distZh = path.join(root, 'dist-taptap');
let baseZh = null;
let zhServer = null;
try {
  const i18n = JSON.parse(fs.readFileSync(path.join(distZh, 'i18n.json'), 'utf8'));
  if (i18n.lang === 'zh-CN' || i18n.lang === 'zh') {
    const { server, port } = await serveDir(distZh);
    zhServer = server;
    baseZh = `http://127.0.0.1:${port}/`;
  }
} catch { /* 没有 dist-taptap 就跳过中文截图 */ }

const browser = await chromium.launch({ headless: true, executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-webgl'] });

async function withPage(base, { width, height, dpr = 1, mobile = false, locale = 'en-US' }, fn) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, locale, hasTouch: mobile, isMobile: mobile });
  const page = await ctx.newPage();
  await page.goto(`${base}?hard=${Date.now()}`, { waitUntil: 'load' });
  const expectedLang = locale.startsWith('zh') ? 'zh-CN' : 'en';
  await page.waitForFunction((lang) => !!window.__daodun && document.documentElement.lang === lang && !document.getElementById('screen-menu')?.classList.contains('is-hidden'), expectedLang);
  await page.waitForTimeout(550);
  await fn(page);
  await ctx.close();
}

const makeShot = (dir) => (page, name) => page.screenshot({ path: path.join(dir, name) });
const freeze = async (page) => {
  await page.evaluate(() => window.__daodun.setFreeze(true));
  await page.waitForTimeout(20);
};
const waitGoGone = async (page) => {
  await page.waitForFunction(() => document.getElementById('countdown')?.classList.contains('is-hidden'));
  await page.waitForTimeout(160);
};
const sel = (page, mode, difficulty, duration) =>
  page.evaluate(([m, d, dur]) => {
    window.__daodun.selectMode(m, true);
    window.__daodun.selectDifficulty(d, true);
    if (dur) window.__daodun.selectDuration(dur, true);
  }, [mode, difficulty, duration ?? null]);

/** 菜单：SWORDPLAY + HELL + BOSS HP 100（四行都可见：GAME MODE / DIFFICULTY / BOSS HP）。 */
async function captureMenu(page) {
  await sel(page, 'swordplay', 'hell', 300);
  await page.waitForTimeout(180);
}

/** 经典 / 狂暴：HELL 难度前摇中段定格（HUD 显示 HELL 徽标）。 */
async function captureWindup(page, mode, type, lead = 0.17) {
  await sel(page, mode, 'hell', 30);
  await page.evaluate((spec) => window.__daodun.debugPlay(spec), mode === 'frenzy' ? [{ type, startAt: 0.4 }, { type: 'thrust', startAt: 0.95 }] : [{ type, startAt: 0.4 }]);
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(([t, l]) => { const s = window.__daodun.getSnapshot(); return s.enemy.state === 'windup' && s.enemy.attack === t && s.elapsed >= s.enemy.hitAt - l; }, [type, lead]);
  await waitGoGone(page);
  await freeze(page);
}

/** 经典：HELL 难度被竖劈击败 → DEFEATED 结算（一刀致命）。 */
async function captureClassicDefeat(page) {
  await sel(page, 'classic', 'hell', 30);
  await page.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.5 }]));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', undefined, { timeout: 10000 });
  await page.waitForFunction(() => {
    const el = document.getElementById('screen-result');
    return el?.classList.contains('is-shown') && getComputedStyle(el).visibility === 'visible';
  }, undefined, { timeout: 8000 });
  await page.waitForTimeout(550);
  await freeze(page);
}

/** 剑斗：HELL 难度下 100 血档的招式方向提示（HELL 徽标 + 3 心 + BOSS 100/100）。 */
async function captureSwordCue(page, type = 'diagLeft') {
  await sel(page, 'swordplay', 'hell', 300);
  await page.evaluate((t) => window.__daodun.debugPlay([{ type: t, startAt: 0.8 }]), type);
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction((t) => { const s = window.__daodun.getSnapshot(); return s.enemy.state === 'windup' && s.enemy.attack === t; }, type);
  await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.elapsed >= s.enemy.hitAt - 0.14; });
  await waitGoGone(page);
  await freeze(page);
}

/** 剑斗：精准化解 → 硬直破绽（HELL 破绽 225ms / 普通 450ms），HUD 显示 STAGGER — 1 HIT! + 剩余时间条。 */
async function captureStagger(page, { difficulty = 'hell', type = 'diagLeft', dir = 'upLeft', weapon = 'blade', holdMs = 45 } = {}) {
  await sel(page, 'swordplay', difficulty, 300);
  await page.evaluate((t) => window.__daodun.debugPlay([{ type: t, startAt: 0.7 }]), type);
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction((t) => { const s = window.__daodun.getSnapshot(); return s.enemy.state === 'windup' && s.enemy.attack === t; }, type);
  // 精准窗口：普通 [hitAt-180, hitAt+60]ms；地狱 [hitAt-90, hitAt+30]ms
  const lead = difficulty === 'hell' ? 0.07 : 0.12;
  await page.waitForFunction((l) => { const s = window.__daodun.getSnapshot(); return s.elapsed >= s.enemy.hitAt - l; }, lead);
  await page.evaluate(([d, w]) => window.__daodun.swipe(d, w), [dir, weapon]);
  await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'staggered', undefined, { timeout: 1500 });
  await page.waitForTimeout(holdMs);
  await freeze(page);
}

/** 剑斗：硬直中出手一击（+1 / 伤害计数）。 */
async function captureStrike(page) {
  await sel(page, 'swordplay', 'hell', 300);
  await page.evaluate(() => window.__daodun.debugPlay([{ type: 'diagLeft', startAt: 0.7 }]));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.enemy.state === 'windup' && s.enemy.attack === 'diagLeft'; });
  await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.elapsed >= s.enemy.hitAt - 0.07; });
  await page.evaluate(() => window.__daodun.swipe('upLeft', 'blade'));
  await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'staggered', undefined, { timeout: 1500 });
  await page.waitForTimeout(40);
  await page.evaluate(() => window.__daodun.swordTap('slash'));
  await page.waitForFunction(() => window.__daodun.engine.damageDealt >= 1, undefined, { timeout: 1500 });
  await freeze(page);
}

/** 剑斗：HELL 难度 100 血档连吃 3 招 → 3 心耗尽落败（BLOOD DEALT 0/100）。 */
async function captureSwordDefeat(page) {
  await sel(page, 'swordplay', 'hell', 300);
  await page.evaluate(() => window.__daodun.debugPlay([
    { type: 'chop', startAt: 0.6 },
    { type: 'thrust', startAt: 2.0 },
    { type: 'diagLeft', startAt: 3.4 },
  ]));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', undefined, { timeout: 15000 });
  await page.waitForFunction(() => {
    const el = document.getElementById('screen-result');
    return el?.classList.contains('is-shown') && getComputedStyle(el).visibility === 'visible';
  }, undefined, { timeout: 8000 });
  await page.waitForTimeout(550);
  await freeze(page);
}

const LANDSCAPE = { width: 1920, height: 1080 };
const PORTRAIT = { width: 540, height: 960, dpr: 2, mobile: true };

async function captureSet(base, dir, locale) {
  const shot = makeShot(dir);
  fs.mkdirSync(dir, { recursive: true });

  await withPage(base, { ...LANDSCAPE, locale }, async (p) => { await captureMenu(p); await shot(p, 'menu-hell-16x9.png'); });
  await withPage(base, { ...LANDSCAPE, locale }, async (p) => { await captureWindup(p, 'classic', 'chop'); await shot(p, 'classic-hell-chop-16x9.png'); });
  await withPage(base, { ...PORTRAIT, locale }, async (p) => { await captureWindup(p, 'classic', 'thrust'); await shot(p, 'classic-hell-thrust-9x16.png'); });
  await withPage(base, { ...LANDSCAPE, locale }, async (p) => { await captureWindup(p, 'frenzy', 'chop'); await shot(p, 'frenzy-hell-chop-16x9.png'); });
  await withPage(base, { ...LANDSCAPE, locale }, async (p) => { await captureClassicDefeat(p); await shot(p, 'classic-hell-defeat-16x9.png'); });
  await withPage(base, { ...PORTRAIT, locale }, async (p) => { await captureClassicDefeat(p); await shot(p, 'classic-hell-defeat-9x16.png'); });
  await withPage(base, { ...LANDSCAPE, locale }, async (p) => { await captureSwordCue(p, 'diagLeft'); await shot(p, 'swordplay-hell-cue-16x9.png'); });
  await withPage(base, { ...LANDSCAPE, locale }, async (p) => { await captureStagger(p, { difficulty: 'hell', holdMs: 42 }); await shot(p, 'swordplay-hell-stagger-16x9.png'); });
  await withPage(base, { ...PORTRAIT, locale }, async (p) => { await captureStagger(p, { difficulty: 'hell', type: 'thrust', dir: 'right', weapon: 'shield', holdMs: 42 }); await shot(p, 'swordplay-hell-stagger-9x16.png'); });
  await withPage(base, { ...LANDSCAPE, locale }, async (p) => { await captureStagger(p, { difficulty: 'normal', holdMs: 90 }); await shot(p, 'swordplay-normal-stagger-450ms-16x9.png'); });
  await withPage(base, { ...LANDSCAPE, locale }, async (p) => { await captureStrike(p); await shot(p, 'swordplay-hell-strike-16x9.png'); });
  await withPage(base, { ...LANDSCAPE, locale }, async (p) => { await captureSwordDefeat(p); await shot(p, 'swordplay-hell-defeat-16x9.png'); });
}

const promoOnly = process.argv.includes('--promo-only');
console.log('capture: en →', path.relative(root, outDir));
if (!promoOnly) await captureSet(baseEn, outDir, 'en-US');

let zhDir = null;
if (baseZh) {
  zhDir = path.join(outDir, 'zh');
  console.log('capture: zh →', path.relative(root, zhDir));
  if (!promoOnly) await captureSet(baseZh, zhDir, 'zh-CN');
} else {
  console.warn('dist-taptap 不是中文构建（GAME_LOCALE=zh npm run build:taptap），跳过中文截图');
}

// TapTap 候选高难截图（1920×1080 JPG <2MB）：1-hell-chop / 2-hell-defeat / 3-hell-stagger / 4-hell-menu
function toJpeg(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const r = spawnSync(ffmpeg, ['-y', '-i', src, '-q:v', '3', '-vf', 'scale=1920:1080', '-pix_fmt', 'yuvj420p', dest], { stdio: 'ignore' });
  if (r.status !== 0) throw new Error('ffmpeg failed: ' + dest);
  return fs.statSync(dest).size;
}
const tapNames = [
  ['classic-hell-chop-16x9.png', 'screenshot-1-hell-chop.jpg'],
  ['classic-hell-defeat-16x9.png', 'screenshot-2-hell-defeat.jpg'],
  ['swordplay-hell-stagger-16x9.png', 'screenshot-3-hell-stagger.jpg'],
  ['menu-hell-16x9.png', 'screenshot-4-hell-menu.jpg'],
];
for (const [locale, dir] of promoOnly ? [] : [['en', outDir], ...(zhDir ? [['zh', zhDir]] : [])]) {
  for (const [src, name] of tapNames) {
    const dest = path.join(outDir, 'taptap', locale, name);
    const size = toJpeg(path.join(dir, src), dest);
    console.log(`taptap/${locale}/${name} ${(size / 1024).toFixed(1)} KiB`);
  }
}

// ---------- 排版宣传图（允许卖点文字的渠道：itch 页面 / itch 封面等） ----------
const dataUrl = (file) => `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;

function promoHtml(locale, dir, W, H) {
  const zh = locale === 'zh';
  const c = zh
    ? {
        badge: '地狱难度 · HELL',
        l1: '这游戏',
        l2: '巨难！！！',
        sub: '前摇 280 毫秒 · 破绽 225 毫秒 · 一刀即败',
        foot: '刀盾狗 · 暗夜拼刀　｜　三模式　｜　四档难度：简单 → 地狱',
        cap1: '落败 DEFEATED',
        cap2: '破绽 · 225 毫秒',
      }
    : {
        badge: 'HELL DIFFICULTY',
        l1: 'THIS GAME IS',
        l2: 'BRUTALLY HARD!!!',
        sub: '280 ms wind-ups · 225 ms stagger · one hit ends the night',
        foot: 'BLADE & BARK　·　3 MODES　·　4 DIFFICULTIES (EASY → HELL)',
        cap1: 'DEFEATED',
        cap2: 'STAGGER · 225 ms',
      };
  const bg = dataUrl(path.join(dir, 'classic-hell-chop-16x9.png'));
  const s1 = dataUrl(path.join(dir, 'classic-hell-defeat-16x9.png'));
  const s2 = dataUrl(path.join(dir, 'swordplay-hell-stagger-16x9.png'));
  return `<!doctype html>
<html lang="${zh ? 'zh-CN' : 'en'}">
<head><meta charset="utf-8"><style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #07040b; }
  body { font-family: "PingFang SC", "Avenir Next", "Helvetica Neue", sans-serif; color: #fff; }
  .poster { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; isolation: isolate; }
  .bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 40%; filter: saturate(1.15) contrast(1.08) brightness(.82); }
  .scrim { position: absolute; inset: 0;
    background:
      linear-gradient(90deg, rgba(7,4,12,.96) 0%, rgba(7,4,12,.90) 36%, rgba(7,4,12,.58) 56%, rgba(7,4,12,.18) 78%, rgba(7,4,12,.42) 100%),
      linear-gradient(0deg, rgba(7,4,12,.92) 0%, rgba(7,4,12,0) 30%),
      linear-gradient(180deg, rgba(7,4,12,.72) 0%, rgba(7,4,12,0) 26%); }
  .vignette { position: absolute; inset: 0; box-shadow: inset 0 0 220px 50px rgba(0,0,0,.78); }
  .frame { position: absolute; inset: 26px; border: 1px solid rgba(255, 196, 110, .28); }
  .frame::before, .frame::after { content: ""; position: absolute; width: 46px; height: 46px; border: 2px solid rgba(255, 196, 110, .75); }
  .frame::before { left: -2px; top: -2px; border-right: none; border-bottom: none; }
  .frame::after { right: -2px; bottom: -2px; border-left: none; border-top: none; }

  .left { position: absolute; left: 88px; top: 92px; width: 1010px; }
  .badge { display: inline-flex; align-items: center; gap: 12px; padding: 10px 22px; border-radius: 999px;
    background: rgba(170, 22, 28, .88); border: 1.5px solid rgba(255, 120, 96, .85); color: #ffe1d6;
    font-weight: 800; font-size: 28px; letter-spacing: .14em; box-shadow: 0 8px 26px rgba(0,0,0,.55), 0 0 26px rgba(255, 60, 40, .35); }
  .badge::before { content: ""; width: 12px; height: 12px; border-radius: 50%; background: #ff5a3c; box-shadow: 0 0 12px #ff5a3c; }
  .l1 { margin-top: 34px; font-family: ${zh ? '"PingFang SC", "Heiti SC", sans-serif' : '"Avenir Next Condensed", "Arial Narrow", Impact, sans-serif'};
    font-weight: 900; font-size: ${zh ? 104 : 80}px; line-height: 1.02; letter-spacing: ${zh ? '.06em' : '.04em'}; color: #fff3df;
    text-shadow: 0 4px 0 rgba(20,6,4,.85), 0 12px 34px rgba(0,0,0,.85); }
  .l2 { font-family: ${zh ? '"PingFang SC", "Heiti SC", sans-serif' : '"Avenir Next Condensed", "Arial Narrow", Impact, sans-serif'};
    font-weight: 900; font-size: ${zh ? 200 : 124}px; line-height: .98; letter-spacing: ${zh ? '.01em' : '.005em'};
    background: linear-gradient(180deg, #fff8cf 0%, #ffd94d 34%, #ff9d1f 66%, #e0341c 100%);
    -webkit-background-clip: text; background-clip: text; color: transparent;
    filter: drop-shadow(0 6px 0 rgba(34,8,4,.9)) drop-shadow(0 16px 38px rgba(0,0,0,.8)) drop-shadow(0 0 34px rgba(255,110,30,.35));
    padding-right: 10px; margin-top: 4px; white-space: nowrap; }
  .sub { margin-top: 28px; font-weight: 700; font-size: ${zh ? 42 : 32}px; letter-spacing: ${zh ? '.06em' : '.03em'}; color: #ffe9c9;
    text-shadow: 0 2px 0 rgba(12,6,10,.9), 0 6px 20px rgba(0,0,0,.9); }
  .sub i { font-style: normal; color: #ffc44d; }
  .foot { position: absolute; left: 88px; bottom: 62px; font-weight: 700; font-size: ${zh ? 27 : 24}px; letter-spacing: ${zh ? '.08em' : '.16em'};
    color: #d7cfe6; text-shadow: 0 2px 10px rgba(0,0,0,.9); }

  .shots { position: absolute; right: 66px; top: 92px; width: 720px; display: flex; flex-direction: column; gap: 34px; }
  .shot { position: relative; border-radius: 14px; overflow: hidden; border: 2.5px solid rgba(255, 196, 110, .78);
    box-shadow: 0 22px 60px rgba(0,0,0,.75), 0 0 0 6px rgba(12,8,20,.55); transform: rotate(1.4deg); background: #000; }
  .shot:nth-child(2) { transform: rotate(-1.4deg); }
  .shot img { display: block; width: 100%; height: auto; }
  .shot figcaption { position: absolute; left: 14px; bottom: 14px; padding: 8px 18px 7px; border-radius: 8px;
    background: rgba(150, 20, 22, .92); border: 1.5px solid rgba(255, 140, 110, .8); color: #ffe6da;
    font-weight: 900; font-size: ${zh ? 24 : 22}px; letter-spacing: .12em; box-shadow: 0 6px 18px rgba(0,0,0,.6); }
</style></head>
<body>
  <div class="poster">
    <img class="bg" src="${bg}" alt="">
    <div class="scrim"></div>
    <div class="vignette"></div>
    <div class="frame"></div>
    <div class="left">
      <div class="badge">${c.badge}</div>
      <div class="l1">${c.l1}</div>
      <div class="l2">${c.l2}</div>
      <div class="sub">${c.sub}</div>
    </div>
    <div class="shots">
      <figure class="shot"><img src="${s1}" alt=""><figcaption>${c.cap1}</figcaption></figure>
      <figure class="shot"><img src="${s2}" alt=""><figcaption>${c.cap2}</figcaption></figure>
    </div>
    <div class="foot">${c.foot}</div>
  </div>
</body></html>`;
}

function itchCoverHtml(locale, dir) {
  const zh = locale === 'zh';
  const bg = dataUrl(path.join(dir, 'classic-hell-chop-16x9.png'));
  const c = zh
    ? { l1: '这游戏', l2: '巨难！！！', foot: '刀盾狗 · 暗夜拼刀' }
    : { l1: 'THIS GAME IS', l2: 'BRUTALLY HARD!!!', foot: 'BLADE & BARK' };
  return `<!doctype html>
<html lang="${zh ? 'zh-CN' : 'en'}">
<head><meta charset="utf-8"><style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 630px; height: 500px; overflow: hidden; background: #07040b; }
  body { font-family: "PingFang SC", "Avenir Next", "Helvetica Neue", sans-serif; color: #fff; }
  .poster { position: relative; width: 630px; height: 500px; overflow: hidden; isolation: isolate; }
  .bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 38%; filter: saturate(1.15) contrast(1.08) brightness(.85); }
  .scrim { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(7,4,12,.82) 0%, rgba(7,4,12,.42) 42%, rgba(7,4,12,.88) 100%), linear-gradient(90deg, rgba(7,4,12,.78) 0%, rgba(7,4,12,.1) 70%); }
  .vignette { position: absolute; inset: 0; box-shadow: inset 0 0 90px 18px rgba(0,0,0,.8); }
  .box { position: absolute; left: 34px; top: 30px; right: 34px; }
  .l1 { font-family: ${zh ? '"PingFang SC", "Heiti SC", sans-serif' : '"Avenir Next Condensed", "Arial Narrow", Impact, sans-serif'};
    font-weight: 900; font-size: ${zh ? 40 : 34}px; letter-spacing: .05em; color: #fff3df; text-shadow: 0 2px 0 rgba(20,6,4,.9), 0 6px 16px rgba(0,0,0,.9); }
  .l2 { font-family: ${zh ? '"PingFang SC", "Heiti SC", sans-serif' : '"Avenir Next Condensed", "Arial Narrow", Impact, sans-serif'};
    font-weight: 900; font-size: ${zh ? 84 : 68}px; line-height: .98; white-space: nowrap;
    background: linear-gradient(180deg, #fff8cf 0%, #ffd94d 34%, #ff9d1f 66%, #e0341c 100%);
    -webkit-background-clip: text; background-clip: text; color: transparent;
    filter: drop-shadow(0 3px 0 rgba(34,8,4,.92)) drop-shadow(0 8px 18px rgba(0,0,0,.85)); }
  .foot { position: absolute; left: 34px; bottom: 28px; font-weight: 800; font-size: 21px; letter-spacing: ${zh ? '.1em' : '.2em'}; color: #ffe1b0; text-shadow: 0 2px 10px rgba(0,0,0,.95); }
</style></head>
<body><div class="poster">
  <img class="bg" src="${bg}" alt="">
  <div class="scrim"></div><div class="vignette"></div>
  <div class="box"><div class="l1">${c.l1}</div><div class="l2">${c.l2}</div></div>
  <div class="foot">${c.foot}</div>
</div></body></html>`;
}

const promoBrowserCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
for (const [locale, dir] of [['en', outDir], ...(zhDir ? [['zh', zhDir]] : [])]) {
  // 16:9 排版宣传图
  const p1 = await promoBrowserCtx.newPage();
  await p1.setContent(promoHtml(locale, dir, 1920, 1080), { waitUntil: 'load' });
  await p1.evaluate(() => document.fonts.ready);
  await p1.waitForTimeout(250);
  const png = path.join(outDir, `.promo-${locale}.png`);
  await p1.screenshot({ path: png });
  await p1.close();
  const jpg = path.join(outDir, `promo-brutally-hard-${locale}-1920x1080.jpg`);
  const r = spawnSync(ffmpeg, ['-y', '-i', png, '-q:v', '3', '-pix_fmt', 'yuvj420p', jpg], { stdio: 'ignore' });
  fs.rmSync(png);
  if (r.status !== 0) throw new Error('ffmpeg promo failed');
  console.log(`promo ${locale}: ${path.relative(root, jpg)} ${(fs.statSync(jpg).size / 1024).toFixed(1)} KiB`);

  // itch 封面 630×500（2x 渲染后缩）
  const ctx2 = await browser.newContext({ viewport: { width: 630, height: 500 }, deviceScaleFactor: 2 });
  const p2 = await ctx2.newPage();
  await p2.setContent(itchCoverHtml(locale, dir), { waitUntil: 'load' });
  await p2.evaluate(() => document.fonts.ready);
  await p2.waitForTimeout(200);
  const big = path.join(outDir, `.itch-${locale}-2x.png`);
  await p2.screenshot({ path: big });
  await ctx2.close();
  const cover = path.join(outDir, `itch-cover-${locale}-630x500.png`);
  const r2 = spawnSync(ffmpeg, ['-y', '-i', big, '-vf', 'scale=630:500:flags=lanczos', cover], { stdio: 'ignore' });
  fs.rmSync(big);
  if (r2.status !== 0) throw new Error('ffmpeg itch cover failed');
  console.log(`itch cover ${locale}: ${path.relative(root, cover)} ${(fs.statSync(cover).size / 1024).toFixed(1)} KiB`);
}
await promoBrowserCtx.close();

// ---------- 各平台尺寸派生（候选素材，BBPublish 换素材位用）：全部来自 HELL 真实实机截图 ----------
function derive(src, dest, w, h, { jpg = false, q = 3 } = {}) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const args = ['-y', '-i', src, '-vf', `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`, ...(jpg ? ['-q:v', String(q), '-pix_fmt', 'yuvj420p'] : []), dest];
  const r = spawnSync(ffmpeg, args, { stdio: 'ignore' });
  if (r.status !== 0) throw new Error('ffmpeg derive failed: ' + dest);
  return fs.statSync(dest).size;
}
const S = (f) => path.join(outDir, f);
const derived = [
  // Y8：standard 760×570 / widescreen 1280×720 / promo 1920×1080·1080×1920·760×570
  [S('classic-hell-chop-16x9.png'), S('y8/standard-1.png'), 760, 570, false],
  [S('swordplay-hell-stagger-16x9.png'), S('y8/standard-2.png'), 760, 570, false],
  [S('classic-hell-defeat-16x9.png'), S('y8/standard-3.png'), 760, 570, false],
  [S('classic-hell-chop-16x9.png'), S('y8/widescreen-1.png'), 1280, 720, false],
  [S('swordplay-hell-stagger-16x9.png'), S('y8/widescreen-2.png'), 1280, 720, false],
  [S('classic-hell-defeat-16x9.png'), S('y8/widescreen-3.png'), 1280, 720, false],
  [S('promo-brutally-hard-en-1920x1080.jpg'), S('y8/promo-landscape.png'), 1920, 1080, false],
  [S('swordplay-hell-stagger-9x16.png'), S('y8/promo-portrait.png'), 1080, 1920, false],
  [S('swordplay-hell-cue-16x9.png'), S('y8/promo-gamecard.png'), 760, 570, false],
  // GameMonetize：512×384 / 512×512 / 512×340
  [S('classic-hell-chop-16x9.png'), S('gamemonetize/image-512x384.jpg'), 512, 384, true],
  [S('swordplay-hell-stagger-16x9.png'), S('gamemonetize/image-512x512.jpg'), 512, 512, true],
  [S('classic-hell-defeat-16x9.png'), S('gamemonetize/image-512x340.jpg'), 512, 340, true],
  // GameDistribution：gd-1280x720 / 1280x550 / 512x384 / 512x512 / 200x120
  [S('classic-hell-chop-16x9.png'), S('gamedistribution/gd-1280x720.jpg'), 1280, 720, true],
  [S('classic-hell-defeat-16x9.png'), S('gamedistribution/gd-1280x550.jpg'), 1280, 550, true],
  [S('swordplay-hell-stagger-16x9.png'), S('gamedistribution/gd-512x384.jpg'), 512, 384, true],
  [S('menu-hell-16x9.png'), S('gamedistribution/gd-512x512.jpg'), 512, 512, true],
  [S('classic-hell-chop-16x9.png'), S('gamedistribution/gd-200x120.jpg'), 200, 120, true],
  // 微信小游戏详细推广图（候选，纯实机无额外文字）：横版 3 张 1280×720 / 竖版 3 张 720×1280
  [S('classic-hell-chop-16x9.png'), S('wechat/promo-landscape-1.jpg'), 1280, 720, true, 4],
  [S('swordplay-hell-stagger-16x9.png'), S('wechat/promo-landscape-2.jpg'), 1280, 720, true, 4],
  [S('classic-hell-defeat-16x9.png'), S('wechat/promo-landscape-3.jpg'), 1280, 720, true, 4],
  [S('classic-hell-thrust-9x16.png'), S('wechat/promo-portrait-1.jpg'), 720, 1280, true, 4],
  [S('swordplay-hell-stagger-9x16.png'), S('wechat/promo-portrait-2.jpg'), 720, 1280, true, 4],
  [S('classic-hell-defeat-9x16.png'), S('wechat/promo-portrait-3.jpg'), 720, 1280, true, 4],
];
for (const [src, dest, w, h, jpg, q] of derived) {
  const size = derive(src, dest, w, h, { jpg, q });
  console.log(`derived ${path.relative(outDir, dest)} ${(size / 1024).toFixed(1)} KiB`);
}

await browser.close();
if (zhServer) zhServer.close();
console.log('done: store/hard/');
