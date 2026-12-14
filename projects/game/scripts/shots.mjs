#!/usr/bin/env node
/**
 * 本地视觉冒烟脚本：用无头浏览器打开游戏，按关键状态截图到 store/tmp/。
 * 用法：先 npm run dev（或 preview），再 node scripts/shots.mjs [baseUrl] [--lang=zh|en]
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const baseUrl = process.argv.find((a) => a.startsWith('http')) ?? 'http://127.0.0.1:5173/';
const langArg = process.argv.find((a) => a.startsWith('--lang='));
const lang = langArg ? langArg.split('=')[1] : 'zh';
const outDir = path.resolve('store/tmp');
fs.mkdirSync(outDir, { recursive: true });

function findExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  const cacheDir = path.join(process.env.HOME ?? '', 'Library/Caches/ms-playwright');
  if (fs.existsSync(cacheDir)) {
    for (const d of fs.readdirSync(cacheDir)) {
      if (!d.startsWith('chromium-')) continue;
      const base = path.join(cacheDir, d, 'chrome-mac-arm64');
      if (!fs.existsSync(base)) continue;
      const app = fs.readdirSync(base).find((n) => n.endsWith('.app'));
      if (app) {
        const p = path.join(base, app, 'Contents/MacOS', app.replace('.app', ''));
        if (fs.existsSync(p)) return p;
      }
    }
  }
  return undefined;
}

const browser = await chromium.launch({
  headless: true,
  executablePath: findExecutable(),
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'],
});

const consoleErrors = [];

async function scenario(width, height, name, fn) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    locale: lang === 'zh' ? 'zh-CN' : 'en-US',
    hasTouch: width < 600,
    isMobile: width < 600,
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => consoleErrors.push(`[${name}] ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(`[${name}] ${m.text()}`);
  });
  await page.goto(`${baseUrl}${baseUrl.includes('?') ? '&' : '?'}lang=${lang}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && document.getElementById('screen-menu')?.classList.contains('is-hidden') === false);
  await page.waitForTimeout(450);
  await fn(page, context);
  await context.close();
}

async function shot(page, file) {
  const target = path.join(outDir, file);
  await page.screenshot({ path: target });
  console.log('saved', path.relative(process.cwd(), target));
}

async function waitPlaying(page) {
  await page.waitForFunction(() => window.__daodun?.getSnapshot().phase === 'playing', null, { timeout: 8000 });
}

async function freeze(page) {
  await page.evaluate(() => window.__daodun?.setFreeze(true));
  await page.waitForTimeout(80);
}
async function unfreeze(page) {
  await page.evaluate(() => window.__daodun?.setFreeze(false));
}

async function run(width, height, tag) {
  // 1. 菜单
  await scenario(width, height, `${tag}-menu`, async (page) => {
    await shot(page, `${tag}-menu.png`);
  });

  // 2. 对局待机（空时间线）
  await scenario(width, height, `${tag}-idle`, async (page) => {
    await page.evaluate(() => window.__daodun?.debugPlay([]));
    await waitPlaying(page);
    await page.waitForTimeout(900);
    await freeze(page);
    await shot(page, `${tag}-play-idle.png`);
  });

  // 3. 刺击前摇
  await scenario(width, height, `${tag}-thrust-windup`, async (page) => {
    await page.evaluate(() => window.__daodun?.debugPlay([{ type: 'thrust', startAt: 0.4 }]));
    await waitPlaying(page);
    await page.waitForFunction(() => (window.__daodun?.getSnapshot().elapsed ?? 0) >= 0.86);
    await freeze(page);
    await shot(page, `${tag}-thrust-windup.png`);
  });

  // 4. 格挡成功瞬间
  await scenario(width, height, `${tag}-block`, async (page) => {
    await page.evaluate(() => window.__daodun?.debugPlay([{ type: 'thrust', startAt: 0.4 }]));
    await waitPlaying(page);
    await page.waitForFunction(() => (window.__daodun?.getSnapshot().elapsed ?? 0) >= 0.5);
    await page.keyboard.down('d');
    await page.waitForFunction(() => (window.__daodun?.getSnapshot().score.blocks ?? 0) >= 1);
    await page.waitForTimeout(35);
    await freeze(page);
    await shot(page, `${tag}-block.png`);
    await page.keyboard.up('d');
  });

  // 5. 竖劈前摇
  await scenario(width, height, `${tag}-chop-windup`, async (page) => {
    await page.evaluate(() => window.__daodun?.debugPlay([{ type: 'chop', startAt: 0.4 }]));
    await waitPlaying(page);
    await page.waitForFunction(() => (window.__daodun?.getSnapshot().elapsed ?? 0) >= 0.98);
    await freeze(page);
    await shot(page, `${tag}-chop-windup.png`);
  });

  // 6. 抢攻成功瞬间
  await scenario(width, height, `${tag}-counter`, async (page) => {
    await page.evaluate(() => window.__daodun?.debugPlay([{ type: 'chop', startAt: 0.4 }]));
    await waitPlaying(page);
    await page.waitForFunction(() => (window.__daodun?.getSnapshot().elapsed ?? 0) >= 0.72);
    await page.keyboard.press('a');
    await page.waitForFunction(() => (window.__daodun?.getSnapshot().score.counters ?? 0) >= 1);
    await page.waitForTimeout(30);
    await freeze(page);
    await shot(page, `${tag}-counter.png`);
  });

  // 7. 落败与结算
  await scenario(width, height, `${tag}-defeat`, async (page) => {
    await page.evaluate(() => window.__daodun?.debugPlay([{ type: 'chop', startAt: 0.4 }]));
    await waitPlaying(page);
    await page.waitForFunction(() => window.__daodun?.getSnapshot().phase === 'result');
    await page.waitForTimeout(420);
    await freeze(page);
    await shot(page, `${tag}-hit.png`);
    await unfreeze(page);
    await page.waitForFunction(() => document.getElementById('screen-result')?.classList.contains('is-shown') === true);
    await page.waitForTimeout(650);
    await shot(page, `${tag}-result-defeat.png`);
  });

  // 8. 获胜流程（临时把单局调成 4 秒）
  await scenario(width, height, `${tag}-victory`, async (page) => {
    await page.evaluate(() => {
      if (window.__daodun) window.__daodun.config.roundDurationMs = 4000;
      window.__daodun?.debugPlay([]);
    });
    await waitPlaying(page);
    await page.waitForFunction(() => window.__daodun?.getSnapshot().phase === 'result', null, { timeout: 9000 });
    await page.waitForTimeout(430);
    await freeze(page);
    await shot(page, `${tag}-vanish.png`);
    await unfreeze(page);
    await page.waitForFunction(() => document.getElementById('screen-result')?.classList.contains('is-shown') === true);
    await page.waitForTimeout(650);
    await shot(page, `${tag}-result-victory.png`);
  });
}

const targets = [
  [390, 844, 'portrait'],
  [1280, 720, 'landscape'],
];
for (const [w, h, tag] of targets) {
  await run(w, h, tag);
}
await browser.close();
if (consoleErrors.length > 0) {
  console.error('CONSOLE ERRORS:\n' + [...new Set(consoleErrors)].join('\n'));
}
