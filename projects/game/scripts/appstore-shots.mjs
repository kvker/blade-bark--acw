#!/usr/bin/env node
/** 生成 App Store 6.9 寸 iPhone 与 iPhone Duo 内屏截图（1320x2868 / 2007x2853），输出 store/appstore/。需先 npm run build:ios。 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist-ios');
const outDir = path.join(root, 'store', 'appstore');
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

async function withPage(width, height, dpr, mobile, fn) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile, locale: 'en-US' });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/?appstore=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
  await page.waitForTimeout(600);
  await fn(page);
  await ctx.close();
}
const shot = (page, name) => page.screenshot({ path: path.join(outDir, name) });

async function captureChop(page) {
  await page.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.75);
  await page.evaluate(() => window.__daodun.setFreeze(true));
  await page.waitForTimeout(20);
}
async function captureBlock(page) {
  await page.evaluate(() => window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.4 }]));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.72);
  await page.keyboard.down('d');
  await page.waitForFunction(() => window.__daodun.getSnapshot().score.blocks >= 1);
  await page.waitForTimeout(35);
  await page.evaluate(() => window.__daodun.setFreeze(true));
  await page.waitForTimeout(20);
}
async function captureCounter(page) {
  await page.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.72);
  await page.keyboard.press('a');
  await page.waitForFunction(() => window.__daodun.getSnapshot().score.counters >= 1);
  await page.waitForTimeout(28);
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

async function captureAll(W, H, D, prefix) {
  await withPage(W, H, D, true, (p) => shot(p, `${prefix}-01-menu.png`));
  await withPage(W, H, D, true, async (p) => { await captureChop(p); await shot(p, `${prefix}-02-chop.png`); });
  await withPage(W, H, D, true, async (p) => { await captureBlock(p); await shot(p, `${prefix}-03-block.png`); });
  await withPage(W, H, D, true, async (p) => { await captureCounter(p); await shot(p, `${prefix}-04-counter.png`); });
  await withPage(W, H, D, true, async (p) => { await captureVictory(p); await shot(p, `${prefix}-05-victory.png`); });
}

// 6.9 寸 iPhone：440x956 @3x = 1320x2868
await captureAll(440, 956, 3, 'ios');
// iPhone Duo 内屏：669x951 @3x = 2007x2853（App Store Connect 显示类型 APP_IPHONE_DUO）
await captureAll(669, 951, 3, 'ios-duo');
fs.copyFileSync(path.join(root, 'store', 'icon-1024.png'), path.join(outDir, 'icon-1024.png'));

await browser.close();
server.close();
for (const f of fs.readdirSync(outDir).sort()) {
  const st = fs.statSync(path.join(outDir, f));
  console.log(`store/appstore/${f} ${(st.size / 1024).toFixed(0)} KiB`);
}
