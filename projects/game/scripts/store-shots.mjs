#!/usr/bin/env node
/** 生成 store/ 下的成品封面与实机截图（英文界面，用于门户素材）。需先 npm run build 与 npm run preview。 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const baseUrl = process.argv.find((a) => a.startsWith('http')) ?? 'http://127.0.0.1:4173/';
const outDir = path.resolve('store');
fs.mkdirSync(outDir, { recursive: true });
const exe = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({ headless: true, executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-webgl'] });

async function withPage({ width, height, dpr = 1, mobile = false }, fn) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, locale: 'en-US', hasTouch: mobile, isMobile: mobile });
  const page = await ctx.newPage();
  await page.goto(`${baseUrl}?store=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
  await page.waitForTimeout(700);
  await fn(page);
  await ctx.close();
}
const shot = (page, name) => page.screenshot({ path: path.join(outDir, name) });

const LANDSCAPE = { width: 1920, height: 1080 };
const PORTRAIT = { width: 540, height: 960, dpr: 2, mobile: true };
const SQUARE = { width: 1080, height: 1080 };

async function captureResult(page, outcome) {
  if (outcome === 'victory') {
    await page.evaluate(() => {
      window.__daodun.config.roundDurationMs = 2600;
    });
    await page.evaluate(() => window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.45 }]));
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
    await page.keyboard.down('d');
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', undefined, { timeout: 15000 });
    await page.keyboard.up('d');
  } else {
    await page.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', undefined, { timeout: 15000 });
  }
  await page.waitForFunction(
    () =>
      !document.getElementById('screen-result')?.classList.contains('is-hidden') &&
      document.getElementById('screen-result')?.classList.contains('is-shown'),
    undefined,
    { timeout: 15000 },
  );
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__daodun.setFreeze(true));
  await page.waitForTimeout(20);
}

// Covers: landscape 16:9, portrait 9:16, square 1:1
await withPage(LANDSCAPE, (p) => shot(p, 'cover-16x9.png'));
await withPage(PORTRAIT, (p) => shot(p, 'cover-9x16.png'));
await withPage(SQUARE, (p) => shot(p, 'cover-1x1.png'));

// Gameplay: cleave wind-up (landscape 1920x1080)
await withPage(LANDSCAPE, async (p) => {
  await p.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
  await p.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await p.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.75);
  await p.evaluate(() => window.__daodun.setFreeze(true));
  await p.waitForTimeout(10);
  await shot(p, 'gameplay-chop-16x9.png');
});

// Gameplay: successful block (portrait 1080x1920)
await withPage(PORTRAIT, async (p) => {
  await p.evaluate(() => window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.4 }]));
  await p.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await p.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.72);
  await p.keyboard.down('d');
  await p.waitForFunction(() => window.__daodun.getSnapshot().score.blocks >= 1);
  await p.waitForTimeout(35);
  await p.evaluate(() => window.__daodun.setFreeze(true));
  await p.waitForTimeout(10);
  await shot(p, 'gameplay-block-9x16.png');
});

// Gameplay: successful counter (portrait 1080x1920)
await withPage(PORTRAIT, async (p) => {
  await p.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
  await p.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await p.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.72);
  await p.keyboard.press('a');
  await p.waitForFunction(() => window.__daodun.getSnapshot().score.counters >= 1);
  await p.waitForTimeout(28);
  await p.evaluate(() => window.__daodun.setFreeze(true));
  await p.waitForTimeout(10);
  await shot(p, 'gameplay-counter-9x16.png');
});

// Results: victory & defeat (landscape 1920x1080 + portrait 1080x1920)
for (const [label, opts] of [
  ['16x9', LANDSCAPE],
  ['9x16', PORTRAIT],
]) {
  for (const outcome of ['victory', 'defeat']) {
    await withPage(opts, async (p) => {
      await captureResult(p, outcome);
      await shot(p, `gameplay-${outcome}-${label}.png`);
    });
  }
}

await browser.close();
for (const f of fs.readdirSync(outDir)) {
  if (f.endsWith('.png')) console.log('store/' + f, (fs.statSync(path.join(outDir, f)).size / 1024).toFixed(0) + ' KiB');
}
