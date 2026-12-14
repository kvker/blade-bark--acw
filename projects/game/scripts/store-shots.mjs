#!/usr/bin/env node
/** 生成 store/ 下的成品封面与截图（用于门户素材预览）。需先 npm run build 与 npm run preview。 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const baseUrl = process.argv.find((a) => a.startsWith('http')) ?? 'http://127.0.0.1:4173/';
const outDir = path.resolve('store');
fs.mkdirSync(outDir, { recursive: true });
const exe = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({ headless: true, executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-webgl'] });

async function withPage({ width, height, dpr = 1, locale = 'zh-CN', mobile = false }, fn) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, locale, hasTouch: mobile, isMobile: mobile });
  const page = await ctx.newPage();
  await page.goto(`${baseUrl}?store=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
  await page.waitForTimeout(700);
  await fn(page);
  await ctx.close();
}
const shot = (page, name) => page.screenshot({ path: path.join(outDir, name) });

// 封面：中英横屏 + 中文竖屏
for (const [locale, name] of [['zh-CN', 'cover-zh-16x9.png'], ['en-US', 'cover-en-16x9.png']]) {
  await withPage({ width: 1920, height: 1080, locale }, (p) => shot(p, name));
}
await withPage({ width: 390, height: 844, dpr: 2, locale: 'zh-CN', mobile: true }, (p) => shot(p, 'cover-zh-9x16.png'));

// 玩法截图：竖劈前摇（横屏）
await withPage({ width: 1920, height: 1080, locale: 'zh-CN' }, async (p) => {
  await p.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
  await p.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await p.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.99);
  await p.evaluate(() => window.__daodun.setFreeze(true));
  await p.waitForTimeout(10);
  await shot(p, 'gameplay-chop-zh-16x9.png');
});

// 玩法截图：格挡成功（竖屏 @2x）
await withPage({ width: 390, height: 844, dpr: 2, locale: 'zh-CN', mobile: true }, async (p) => {
  await p.evaluate(() => window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.4 }]));
  await p.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await p.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.5);
  await p.keyboard.down('d');
  await p.waitForFunction(() => window.__daodun.getSnapshot().score.blocks >= 1);
  await p.waitForTimeout(35);
  await p.evaluate(() => window.__daodun.setFreeze(true));
  await p.waitForTimeout(10);
  await shot(p, 'gameplay-block-zh-9x16.png');
});

// 玩法截图：抢攻成功（竖屏 @2x）
await withPage({ width: 390, height: 844, dpr: 2, locale: 'zh-CN', mobile: true }, async (p) => {
  await p.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
  await p.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await p.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.72);
  await p.keyboard.press('a');
  await p.waitForFunction(() => window.__daodun.getSnapshot().score.counters >= 1);
  await p.waitForTimeout(28);
  await p.evaluate(() => window.__daodun.setFreeze(true));
  await p.waitForTimeout(10);
  await shot(p, 'gameplay-counter-zh-9x16.png');
});

await browser.close();
for (const f of fs.readdirSync(outDir)) {
  if (f.endsWith('.png')) console.log('store/' + f, (fs.statSync(path.join(outDir, f)).size / 1024).toFixed(0) + ' KiB');
}
