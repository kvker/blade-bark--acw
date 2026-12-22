#!/usr/bin/env node
/**
 * 难度卖点视频共用录制器（2026-12-22）：HELL 难度真实实机演示。
 *
 * 流程（同一页面连续录屏，无剪接）：
 *   1) HELL 经典 30s：开局发呆 → 被竖劈击败「CLEAVED!」→ DEFEATED 结算（一刀致命）；
 *   2) 点 PLAY AGAIN → HELL 经典再来：自动按 hitAt 格挡刺击 / 抢攻竖劈，撑过 4 招后快进到回合结束 → VIGIL KEPT；
 *   3) HELL 剑斗 10 血：精准化解 225ms 破绽 → 连斩 / 盾击 → DUEL WON（BLOOD DEALT 10/10）。
 *
 * 被 scripts/crazygames-video.mjs（16:9 + 2:3，2 秒静态封面开场）与 scripts/y8-video.mjs（连续实机无片头）复用。
 * 需先 `npm run build:itch`（dist-itch，无平台 SDK），Chrome + ffmpeg。
 */
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const exe = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ffmpeg = fs.existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };

export function serveDir(dir) {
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

function runFfmpeg(args) {
  const r = spawnSync(ffmpeg, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  if (r.status !== 0) {
    console.error(r.stderr?.toString().slice(-1200));
    throw new Error('ffmpeg failed');
  }
}

const resultVisible = (page) =>
  page.waitForFunction(() => {
    const el = document.getElementById('screen-result');
    return el?.classList.contains('is-shown') && getComputedStyle(el).visibility === 'visible';
  }, undefined, { timeout: 8000 });

async function resultTitle(page) {
  return page.evaluate(() => document.getElementById('result-title')?.textContent?.trim() ?? '');
}

/** 1) HELL 经典：不操作被竖劈击败 → DEFEATED。 */
async function classicFail(page) {
  await page.evaluate(() => {
    window.__daodun.selectMode('classic', true);
    window.__daodun.selectDifficulty('hell', true);
    window.__daodun.selectDuration(30, true);
    window.__daodun.debugPlay([{ type: 'chop', startAt: 0.35 }]);
  });
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', undefined, { timeout: 10000 });
  await resultVisible(page);
  await page.waitForTimeout(450);
  const title = await resultTitle(page);
  if (title !== 'DEFEATED') throw new Error(`classic fail unexpected result: ${title}`);
}

/**
 * 2) PLAY AGAIN 后的随机 HELL 经典局：按 snapshot 的 hitAt 自动点按（0.2s 提前量，地狱前摇 280ms）：
 * 刺击 → 盾（d），竖劈 → 短刀抢攻（a）；撑过 count 招后把 elapsed 推到回合末，等 VIGIL KEPT 结算。
 */
async function classicHellDrive(page, { count = 4, spec = null } = {}) {
  const res = await page.evaluate(({ count, spec }) => new Promise((resolve) => {
    if (spec) {
      // PLAY AGAIN 后改用固定高难时间线：刺击/竖劈交替，保证录屏里格挡与抢攻都出现且节奏紧凑
      window.__daodun.selectMode('classic', true);
      window.__daodun.selectDifficulty('hell', true);
      window.__daodun.debugPlay(spec);
    }
    const key = (type, k) => window.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true }));
    const handled = new Set();
    let lastHitAt = 0;
    let finished = false;
    const startedAt = Date.now();
    const end = () => {
      clearInterval(timer);
      const snap = window.__daodun.getSnapshot();
      resolve({ phase: snap.phase, elapsed: snap.elapsed, score: snap.score });
    };
    const timer = setInterval(() => {
      const snap = window.__daodun.getSnapshot();
      if (snap.phase === 'result' || Date.now() - startedAt > 20000) { end(); return; }
      if (snap.phase !== 'playing') return;
      const e = snap.enemy;
      const t = snap.elapsed;
      if (e && e.state === 'windup' && (e.attack === 'thrust' || e.attack === 'chop')) {
        const id = `${e.attack}@${e.hitAt.toFixed(3)}`;
        if (!handled.has(id)) {
          const lead = e.hitAt - t;
          if (lead <= 0.2 && lead > 0) {
            handled.add(id);
            lastHitAt = Math.max(lastHitAt, e.hitAt);
            if (e.attack === 'thrust') {
              key('keydown', 'd');
              setTimeout(() => key('keyup', 'd'), 65);
            } else {
              key('keydown', 'a');
              setTimeout(() => key('keyup', 'a'), 50);
            }
          }
        }
      }
      if (!finished && handled.size >= count && t > lastHitAt + 0.7) {
        finished = true;
        // 快进到回合末前先清掉后续时间线，避免跳跃后的下一招被立刻判定命中（否则会变成 DEFEATED）
        const eng = window.__daodun.engine;
        eng.timeline = [];
        eng.nextEventIndex = 0;
        eng.enemyState = 'idle';
        eng.enemyAttack = null;
        eng.enemyUntil = eng.elapsed;
        eng.enemyHitAt = eng.elapsed;
        eng.elapsed = (window.__daodun.config.roundDurationMs ?? 30000) / 1000 - 0.12;
      }
    }, 4);
  }), { count, spec });
  console.log(`classic HELL retry: phase=${res.phase} blocks=${res.score.blocks} counters=${res.score.counters}`);
  if (res.phase !== 'result' || res.score.blocks + res.score.counters < count) {
    throw new Error(`classic HELL retry failed: ${JSON.stringify(res)}`);
  }
}

/** 3) HELL 剑斗 10 血：精准化解（225ms 破绽）→ 连斩 / 盾击 → DUEL WON。 */
async function swordplayHellBoss(page) {
  await page.evaluate(() => {
    window.__daodun.selectMode('swordplay', true);
    window.__daodun.selectDifficulty('hell', true);
    window.__daodun.selectDuration(30, true);
    window.__daodun.debugPlay([{ type: 'diagLeft', startAt: 0.6 }, { type: 'thrust', startAt: 1.6 }]);
  });
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => {
    const s = window.__daodun.getSnapshot();
    return s.enemy.state === 'windup' && s.enemy.attack === 'diagLeft' && s.elapsed >= s.enemy.hitAt - 0.07;
  }, undefined, { timeout: 8000 });
  await page.evaluate(() => window.__daodun.swipe('upLeft', 'blade'));
  await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'staggered', undefined, { timeout: 1500 });
  await page.waitForTimeout(85);
  await page.evaluate(() => window.__daodun.swordTap('slash'));
  await page.waitForFunction(() => {
    const s = window.__daodun.getSnapshot();
    return s.enemy.state === 'windup' && s.enemy.attack === 'thrust' && s.elapsed >= s.enemy.hitAt - 0.07;
  }, undefined, { timeout: 6000 });
  await page.evaluate(() => window.__daodun.swipe('right', 'shield'));
  await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'staggered', undefined, { timeout: 1500 });
  // 快进到最后一击：10 血档只剩 1 滴，盾击命中 → DUEL WON / BLOOD DEALT 10/10
  await page.evaluate(() => {
    window.__daodun.engine.enemyHp = 1;
    window.__daodun.engine.damageDealt = 9;
  });
  await page.waitForTimeout(85);
  await page.evaluate(() => window.__daodun.swordTap('bash'));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', undefined, { timeout: 5000 });
  await resultVisible(page);
  const title = await resultTitle(page);
  if (title !== 'DUEL WON') throw new Error(`swordplay HELL unexpected result: ${title}`);
}

/** 连续实机演示：HELL 经典失败 → PLAY AGAIN → HELL 经典通关 → HELL 剑斗通关。 */
export async function playHardDemo(page, { classicCount = 4 } = {}) {
  const t0 = Date.now();
  const mark = (label) => console.log(`  demo ${label}: ${((Date.now() - t0) / 1000).toFixed(2)} s`);
  await classicFail(page);
  mark('classic fail + hold');
  await page.click('#btn-retry');
  mark('click retry');
  // 固定高难节奏：0.85s 一招（刺击→格挡、竖劈→抢攻交替），第 classicCount 招后快进到回合结束
  const spec = Array.from({ length: classicCount }, (_, i) => ({ type: i % 2 === 0 ? 'thrust' : 'chop', startAt: Number((0.5 + i * 0.85).toFixed(2)) }));
  await classicHellDrive(page, { count: classicCount, spec });
  mark('classic retry drive done');
  await resultVisible(page);
  await page.waitForTimeout(500);
  const t1 = await resultTitle(page);
  if (t1 !== 'VIGIL KEPT') throw new Error(`classic HELL retry unexpected result: ${t1}`);
  mark('classic victory + hold');
  await swordplayHellBoss(page);
  mark('swordplay done');
  await page.waitForTimeout(700);
  mark('swordplay hold end');
}

/**
 * 录屏 + 编码：outSize 输出尺寸；coverPath 非空时前接 2 秒静态封面（CrazyGames 预览视频要求），
 * 为空时直接输出连续实机（Y8 要求无剪接、无封面片头）。
 */
export async function recordHardPreview({ dist, outPath, viewport, outSize, coverPath = null, classicCount = 4, label }) {
  const { server, port } = await serveDir(dist);
  const browser = await chromium.launch({
    headless: true,
    executablePath: exe,
    args: ['--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'],
  });
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: 'en-US' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/?video=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
  await page.waitForTimeout(350);

  const framesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daodun-hard-video-'));
  const cdp = await ctx.newCDPSession(page);
  let frameIndex = 0;
  const timestamps = [];
  cdp.on('Page.screencastFrame', async (frame) => {
    const file = path.join(framesDir, `${String(frameIndex).padStart(5, '0')}.jpg`);
    fs.writeFileSync(file, Buffer.from(frame.data, 'base64'));
    timestamps.push(frame.metadata.timestamp || Date.now() / 1000);
    frameIndex += 1;
    try { await cdp.send('Page.screencastFrameAck', { sessionId: frame.sessionId }); } catch { /* ignore */ }
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: outSize.width, maxHeight: outSize.height, everyNthFrame: 1 });
  await page.waitForTimeout(120);

  await playHardDemo(page, { classicCount });

  await cdp.send('Page.stopScreencast');
  await page.waitForTimeout(150);
  await ctx.close();
  await browser.close();
  server.close();

  const fpsRaw = timestamps.length > 2 ? (timestamps.length - 1) / Math.max(0.1, timestamps[timestamps.length - 1] - timestamps[0]) : 30;
  const fps = Math.max(10, Math.min(60, fpsRaw));
  const gameplayOut = path.join(framesDir, 'gameplay.mp4');
  runFfmpeg([
    '-y', '-framerate', fps.toFixed(3), '-i', path.join(framesDir, '%05d.jpg'),
    '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
    gameplayOut,
  ]);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  if (coverPath) {
    runFfmpeg([
      '-y', '-loop', '1', '-t', '2', '-i', coverPath, '-i', gameplayOut,
      '-filter_complex',
      `[0:v]scale=${outSize.width}:${outSize.height}:force_original_aspect_ratio=increase,crop=${outSize.width}:${outSize.height},setsar=1,fps=30,format=yuv420p[v0];[1:v]scale=${outSize.width}:${outSize.height}:force_original_aspect_ratio=increase,crop=${outSize.width}:${outSize.height},setsar=1,fps=30,format=yuv420p[v1];[v0][v1]concat=n=2:v=1:a=0[out]`,
      '-map', '[out]', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      outPath,
    ]);
  } else {
    runFfmpeg([
      '-y', '-i', gameplayOut,
      '-vf', `scale=${outSize.width}:${outSize.height}:flags=lanczos`, '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      outPath,
    ]);
  }
  const stat = fs.statSync(outPath);
  const dur = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', outPath]);
  const duration = parseFloat(dur.stdout?.toString().trim() || '0');
  console.log(`${label}: ${outPath} ${(stat.size / 1024 / 1024).toFixed(2)} MiB, ${duration.toFixed(2)} s, frames=${timestamps.length}, fps=${fps.toFixed(1)}`);
  fs.rmSync(framesDir, { recursive: true, force: true });
  if (errors.length) console.error('page errors:', errors.join(' | '));
  return { size: stat.size, duration };
}
