#!/usr/bin/env node
/** 生成 Y8 门户要求的截图与宣传图（输出 store/y8/），需先 npm run build:itch。 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist-itch');
const outDir = path.join(root, 'store', 'y8');
fs.mkdirSync(outDir, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const file = path.join(dist, rel);
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const exe = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({ headless: true, executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-webgl'] });

async function withPage(width, height, fn) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, locale: 'en-US' });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/?y8=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
  await page.waitForTimeout(600);
  await fn(page);
  await ctx.close();
}
const shot = (page, name) => page.screenshot({ path: path.join(outDir, name) });

async function captureChop(page) {
  await page.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.57);
  await page.evaluate(() => window.__daodun.setFreeze(true));
  await page.waitForTimeout(20);
}
async function captureBlock(page) {
  await page.evaluate(() => window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.4 }]));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.5);
  await page.keyboard.down('d');
  await page.waitForFunction(() => window.__daodun.getSnapshot().score.blocks >= 1);
  await page.waitForTimeout(35);
  await page.evaluate(() => window.__daodun.setFreeze(true));
  await page.waitForTimeout(20);
}
async function captureVictory(page) {
  await page.evaluate(() => { window.__daodun.config.roundDurationMs = 2600; });
  await page.evaluate(() => window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.45 }]));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.keyboard.down('d');
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', undefined, { timeout: 15000 });
  await page.keyboard.up('d');
  await page.waitForFunction(() => document.getElementById('screen-result')?.classList.contains('is-shown'), undefined, { timeout: 15000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__daodun.setFreeze(true));
  await page.waitForTimeout(20);
}

// 760x570：Standard Screenshot（3 张）+ Game Card Promo
await withPage(760, 570, async (p) => { await shot(p, 'promo-gamecard.png'); await captureChop(p); await shot(p, 'standard-1.png'); });
await withPage(760, 570, async (p) => { await captureBlock(p); await shot(p, 'standard-2.png'); });
await withPage(760, 570, async (p) => { await captureVictory(p); await shot(p, 'standard-3.png'); });

// 1280x720：Widescreen Screenshot（3 张）
await withPage(1280, 720, async (p) => { await captureChop(p); await shot(p, 'widescreen-1.png'); });
await withPage(1280, 720, async (p) => { await captureBlock(p); await shot(p, 'widescreen-2.png'); });
await withPage(1280, 720, async (p) => { await captureVictory(p); await shot(p, 'widescreen-3.png'); });

// Promo 1920x1080 / 1080x1920
fs.copyFileSync(path.join(root, 'store', 'keyart-16x9.png'), path.join(outDir, 'promo-landscape.png'));
fs.copyFileSync(path.join(root, 'store', 'keyart-9x16.png'), path.join(outDir, 'promo-portrait.png'));

await browser.close();
server.close();
for (const f of fs.readdirSync(outDir).sort()) {
  const st = fs.statSync(path.join(outDir, f));
  console.log(`store/y8/${f} ${(st.size / 1024).toFixed(0)} KiB`);
}
