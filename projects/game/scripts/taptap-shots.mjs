#!/usr/bin/env node
/** 为 TapTap 生成实机截图（1920×1080，JPEG < 2MB）。
 * `node scripts/taptap-shots.mjs`（默认 zh）：简体中文界面 → store/taptap/zh/，需先 GAME_LOCALE=zh npm run build:taptap；
 * `node scripts/taptap-shots.mjs en`：英文界面 → store/taptap/，需先 npm run build:taptap（默认 en）。 */
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist-taptap');
const locale = process.argv[2] === 'en' ? 'en' : 'zh';
const outDir = locale === 'en' ? path.join(root, 'store', 'taptap') : path.join(root, 'store', 'taptap', 'zh');
fs.mkdirSync(outDir, { recursive: true });
const exe = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ffmpeg = fs.existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };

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

const { server, port } = await serveDir(dist);
const browser = await chromium.launch({ headless: true, executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-webgl'] });
async function withPage(fn) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: locale === 'en' ? 'en-US' : 'zh-CN' });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/?shots=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForFunction((lang) => !!window.__daodun && document.documentElement.lang === lang && !document.getElementById('screen-menu')?.classList.contains('is-hidden'), locale === 'en' ? 'en' : 'zh-CN');
  await page.waitForTimeout(700);
  await fn(page);
  await ctx.close();
}
const shot = async (page, name) => {
  const png = path.join(outDir, `${name}.png`);
  const jpg = path.join(outDir, `${name}.jpg`);
  await page.screenshot({ path: png });
  const r = spawnSync(ffmpeg, ['-y', '-i', png, '-q:v', '3', '-pix_fmt', 'yuvj420p', jpg], { stdio: 'ignore' });
  if (r.status !== 0) throw new Error('ffmpeg convert failed');
  fs.rmSync(png);
  console.log(name, (fs.statSync(jpg).size / 1024).toFixed(1), 'KiB');
};
const waitGoGone = async (page) => {
  await page.waitForFunction(() => document.getElementById('countdown')?.classList.contains('is-hidden'));
  await page.waitForTimeout(200);
};

// 4-menu：剑斗模式选中，展示 GAME MODE / 难度 / BOSS 血量三行
await withPage(async (p) => {
  await p.evaluate(() => window.__daodun.selectMode('swordplay', true));
  await p.waitForTimeout(150);
  await shot(p, 'screenshot-4-menu');
});

// 1-chop：经典竖劈前摇
await withPage(async (p) => {
  await p.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
  await p.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await p.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.75 && window.__daodun.getSnapshot().enemy.state === 'windup');
  await waitGoGone(p);
  await p.evaluate(() => window.__daodun.setFreeze(true));
  await p.waitForTimeout(20);
  await shot(p, 'screenshot-1-chop');
});

// 2-victory：剑斗结算（DUEL WON / BLOOD DEALT 满血档）
await withPage(async (p) => {
  await p.evaluate(() => window.__daodun.selectMode('swordplay', true));
  await p.evaluate(() => window.__daodun.debugPlay([{ type: 'diagLeft', startAt: 0.5 }]));
  await p.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await p.evaluate(() => {
    const engine = window.__daodun.engine;
    engine.enemyHp = 1;
    engine.damageDealt = window.__daodun.config.swordplay.enemyHp - 1;
  });
  await p.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.enemy.state === 'windup' && s.enemy.attack === 'diagLeft'; });
  await p.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.elapsed >= s.enemy.hitAt - 0.09; });
  await p.evaluate(() => window.__daodun.swipe('upLeft', 'blade'));
  await p.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'staggered', undefined, { timeout: 1500 });
  await p.evaluate(() => window.__daodun.swordTap('slash'));
  await p.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', undefined, { timeout: 4000 });
  await p.waitForFunction(() => document.getElementById('screen-result')?.classList.contains('is-shown'), undefined, { timeout: 8000 });
  await p.waitForTimeout(450);
  await p.evaluate(() => window.__daodun.setFreeze(true));
  await p.waitForTimeout(20);
  await shot(p, 'screenshot-2-victory');
});

// 3-defeat：经典失败结算
await withPage(async (p) => {
  await p.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
  await p.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', undefined, { timeout: 15000 });
  await p.waitForFunction(
    () => !document.getElementById('screen-result')?.classList.contains('is-hidden') && document.getElementById('screen-result')?.classList.contains('is-shown'),
    undefined,
    { timeout: 15000 },
  );
  await p.waitForTimeout(500);
  await p.evaluate(() => window.__daodun.setFreeze(true));
  await p.waitForTimeout(20);
  await shot(p, 'screenshot-3-defeat');
});

await browser.close();
server.close();
