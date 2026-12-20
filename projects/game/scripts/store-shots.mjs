#!/usr/bin/env node
/**
 * 生成 store/ 下的成品封面与实机截图（英文界面，用于门户素材）。需先 npm run dev / preview，传 baseUrl。
 * 覆盖：三模式菜单（封面）、经典 / 狂暴 / 剑斗对局、硬直破绽、100 血 BOSS 血条、暂停遮罩、经典与剑斗结算。
 */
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
const freeze = async (page) => {
  await page.evaluate(() => window.__daodun.setFreeze(true));
  await page.waitForTimeout(20);
};
const DIR = { thrust: ['right', 'shield'], chop: ['up', 'blade'], diagLeft: ['upLeft', 'blade'], diagRight: ['upRight', 'blade'], sweepLeft: ['downLeft', 'shield'], sweepRight: ['downRight', 'shield'] };
/** 等开局 GO! 提示消失，避免把倒计时字样拍进素材。 */
const waitGoGone = async (page) => {
  await page.waitForFunction(() => document.getElementById('countdown')?.classList.contains('is-hidden'));
  await page.waitForTimeout(200); // 等 GO! 淡出过渡结束再定格
};

async function setMode(page, mode, durationSec) {
  await page.evaluate(([m, d]) => {
    window.__daodun.selectMode(m, true);
    if (d) window.__daodun.selectDuration(d, true);
  }, [mode, durationSec ?? null]);
}

/** 剑斗：等待第一招前摇 cue 出现并定格。 */
async function captureSwordplayCue(page, type = 'diagLeft') {
  await page.evaluate((t) => window.__daodun.debugPlay([{ type: t, startAt: 0.8 }]), type);
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'windup');
  await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.elapsed >= s.enemy.hitAt - 0.34; });
  await waitGoGone(page);
  await freeze(page);
}

/** 剑斗：精准化解 → 敌人硬直破绽（STAGGER — 1 HIT! + 倒计时条）。 */
async function captureSwordplayStagger(page) {
  await page.evaluate(() => window.__daodun.debugPlay([{ type: 'diagLeft', startAt: 0.5 }]));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.enemy.state === 'windup' && s.enemy.attack === 'diagLeft'; });
  await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.elapsed >= s.enemy.hitAt - 0.09; });
  await page.evaluate(() => window.__daodun.swipe('upLeft', 'blade'));
  await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'staggered', undefined, { timeout: 1500 });
  await page.waitForTimeout(70);
  await freeze(page);
}

/** 剑斗：100 血档（300s 档）下打完一次精准化解→攻击 → 结算（DUEL WON / BLOOD DEALT 1/100）。 */
async function captureSwordplayVictory(page) {
  await setMode(page, 'swordplay', 300);
  await page.evaluate(() => window.__daodun.debugPlay([{ type: 'diagLeft', startAt: 0.5 }]));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.evaluate(() => { window.__daodun.engine.enemyHp = 1; window.__daodun.engine.damageDealt = 99; }); // 本局 BOSS 只剩 1 滴（上限仍 100），快进到胜利结算（BLOOD DEALT 显示 100/100）
  await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.enemy.state === 'windup' && s.enemy.attack === 'diagLeft'; });
  await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.elapsed >= s.enemy.hitAt - 0.09; });
  await page.evaluate(() => window.__daodun.swipe('upLeft', 'blade'));
  await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'staggered', undefined, { timeout: 1500 });
  await page.evaluate(() => window.__daodun.swordTap('slash'));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', undefined, { timeout: 4000 });
  await page.waitForFunction(
    () => document.getElementById('screen-result')?.classList.contains('is-shown') && getComputedStyle(document.getElementById('screen-result')).visibility === 'visible',
    undefined,
    { timeout: 8000 },
  );
  await page.waitForTimeout(450);
  await freeze(page);
}

/** 暂停遮罩（剑斗 100 血 HUD 之上）：继续 / 重新开始 / 回主菜单。 */
async function capturePause(page) {
  await setMode(page, 'swordplay', 300);
  await captureSwordplayCue(page, 'thrust');
  await page.evaluate(() => {
    window.__daodun.setFreeze(false);
    window.__daodun.pauseGame(true, true);
  });
  await page.waitForTimeout(320);
  await freeze(page);
}

async function captureResult(page, outcome) {
  if (outcome === 'victory') {
    await page.evaluate(() => {
      window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.45 }]);
      window.__daodun.config.roundDurationMs = 30000; // 30s 档：格挡后把 elapsed 推到 29.95，结算显示 30.0s
    });
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
    // 一次点按 = 一次举盾动作（判定覆盖整段）；在刺击命中帧（0.45 + 0.56 = 1.01s）前按下，撑到 2.6s 计时结束获胜
    await page.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.75);
    await page.keyboard.press('d');
    await page.waitForFunction(() => window.__daodun.getSnapshot().score.blocks >= 1, undefined, { timeout: 3000 });
    await page.evaluate(() => { window.__daodun.config.roundDurationMs = 30000; window.__daodun.engine.elapsed = 29.95; }); // 恢复 30s 时长并把进度推到末尾，结算显示 30.0s
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', undefined, { timeout: 15000 });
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
  await freeze(page);
}

const LANDSCAPE = { width: 1920, height: 1080 };
const PORTRAIT = { width: 540, height: 960, dpr: 2, mobile: true };
const SQUARE = { width: 1080, height: 1080 };

// Covers: 三模式菜单（剑斗模式选中 → 显示 GAME MODE / DIFFICULTY / BOSS HP 三行），landscape 16:9 / portrait 9:16 / square 1:1
for (const [opts, name] of [
  [LANDSCAPE, 'cover-16x9.png'],
  [PORTRAIT, 'cover-9x16.png'],
  [SQUARE, 'cover-1x1.png'],
]) {
  await withPage(opts, async (p) => {
    await setMode(p, 'swordplay');
    await p.waitForTimeout(120);
    await shot(p, name);
  });
}

// Classic: cleave wind-up (landscape 1920x1080)
await withPage(LANDSCAPE, async (p) => {
  await p.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
  await p.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await p.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.75 && window.__daodun.getSnapshot().enemy.state === 'windup');
  await waitGoGone(p);
  await freeze(p);
  await shot(p, 'gameplay-chop-16x9.png');
});

// Classic: successful block (portrait 1080x1920)
await withPage(PORTRAIT, async (p) => {
  await p.evaluate(() => window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.4 }]));
  await p.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await p.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.72);
  await p.keyboard.down('d');
  await p.waitForFunction(() => window.__daodun.getSnapshot().score.blocks >= 1);
  await p.waitForTimeout(35);
  await freeze(p);
  await shot(p, 'gameplay-block-9x16.png');
});

// Classic: successful counter (portrait 1080x1920)
await withPage(PORTRAIT, async (p) => {
  await p.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
  await p.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await p.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.72);
  await p.keyboard.press('a');
  await p.waitForFunction(() => window.__daodun.getSnapshot().score.counters >= 1);
  await waitGoGone(p);
  await p.waitForTimeout(28);
  await freeze(p);
  await shot(p, 'gameplay-counter-9x16.png');
});

// Frenzy: combo rush wind-up (landscape 1920x1080, HUD 显示 FRENZY)
await withPage(LANDSCAPE, async (p) => {
  await setMode(p, 'frenzy');
  await p.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }, { type: 'thrust', startAt: 0.9 }]));
  await p.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await p.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'windup');
  await p.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.72 && window.__daodun.getSnapshot().enemy.state === 'windup');
  await waitGoGone(p);
  await freeze(p);
  await shot(p, 'gameplay-frenzy-16x9.png');
});

// Swordplay: direction cue + BOSS blood bar (10 HP) landscape
await withPage(LANDSCAPE, async (p) => {
  await setMode(p, 'swordplay', 30);
  await captureSwordplayCue(p, 'diagLeft');
  await shot(p, 'gameplay-swordplay-16x9.png');
});

// Swordplay: 100 HP tier + direction cue (portrait 1080x1920)
await withPage(PORTRAIT, async (p) => {
  await setMode(p, 'swordplay', 300);
  await captureSwordplayCue(p, 'thrust');
  await shot(p, 'gameplay-swordplay-9x16.png');
});

// Swordplay: perfect parry → STAGGER — 1 HIT! (portrait + landscape)
await withPage(PORTRAIT, async (p) => {
  await setMode(p, 'swordplay', 30);
  await captureSwordplayStagger(p);
  await shot(p, 'gameplay-stagger-9x16.png');
});
await withPage(LANDSCAPE, async (p) => {
  await setMode(p, 'swordplay', 300);
  await captureSwordplayStagger(p);
  await shot(p, 'gameplay-stagger-16x9.png');
});

// Pause overlay (landscape + portrait, over swordplay 100 HP HUD)
await withPage(LANDSCAPE, async (p) => {
  await capturePause(p);
  await shot(p, 'gameplay-pause-16x9.png');
});
await withPage(PORTRAIT, async (p) => {
  await capturePause(p);
  await shot(p, 'gameplay-pause-9x16.png');
});

// Results: classic victory & defeat (landscape + portrait)
for (const [label, opts] of [
  ['16x9', LANDSCAPE],
  ['9x16', PORTRAIT],
]) {
  for (const outcome of ['victory', 'defeat']) {
    await withPage(opts, async (p) => {
      await setMode(p, 'classic', 30);
      await captureResult(p, outcome);
      await shot(p, `gameplay-${outcome}-${label}.png`);
    });
  }
}

// Results: swordplay victory (DUEL WON / BLOOD DEALT 1 /100, 100 HP tier) landscape + portrait
for (const [label, opts] of [
  ['16x9', LANDSCAPE],
  ['9x16', PORTRAIT],
]) {
  await withPage(opts, async (p) => {
    await captureSwordplayVictory(p);
    await shot(p, `gameplay-swordplay-victory-${label}.png`);
  });
}

await browser.close();
for (const f of fs.readdirSync(outDir)) {
  if (f.endsWith('.png')) console.log('store/' + f, (fs.statSync(path.join(outDir, f)).size / 1024).toFixed(0) + ' KiB');
}
