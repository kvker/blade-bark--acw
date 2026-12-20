#!/usr/bin/env node
/**
 * 生成 CrazyGames 预览视频：15-20 秒、无音轨、以静态封面开场，真实游戏画面。
 * 输出 store/crazygames-preview-16x9.mp4（1920x1080）与 store/crazygames-preview-2x3.mp4（1080x1620）。
 * 实机片段：经典对局（格挡 / 抢攻）→ 剑斗对局（精准化解 → 硬直 → 连斩 / 盾击 → 胜利结算）。
 * 需先 npm run build:itch（使用无平台 SDK 的同一游戏构建）。
 */
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist-itch');
const exe = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ffmpeg = fs.existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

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

function runFfmpeg(args) {
  const r = spawnSync(ffmpeg, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  if (r.status !== 0) {
    console.error(r.stderr?.toString().slice(-1200));
    throw new Error('ffmpeg failed');
  }
}

/**
 * 经典对局自动演示：按每招实际 hitAt 自动格挡刺击（盾）、抢攻竖劈（短刀）。
 * 引擎在抢攻后会提前后续招式的时间轴，因此必须以 snapshot 的 hitAt 为准，不能按原始 startAt 推算。
 */
async function playClassic(page, timeline) {
  const drive = page.evaluate(({ spanMs, count }) => new Promise((resolve) => {
    const key = (type, k) => window.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true }));
    const handled = new Set();
    let lastHitAt = 0;
    const startedAt = Date.now();
    const end = () => {
      clearInterval(timer);
      const snap = window.__daodun.getSnapshot();
      resolve({ phase: snap.phase, elapsed: snap.elapsed, score: snap.score });
    };
    const timer = setInterval(() => {
      const snap = window.__daodun.getSnapshot();
      if (snap.phase === 'result' || Date.now() - startedAt > 22000) { end(); return; }
      if (snap.phase !== 'playing') return;
      const e = snap.enemy;
      const t = snap.elapsed;
      if (e && e.state === 'windup' && (e.attack === 'thrust' || e.attack === 'chop')) {
        const id = `${e.attack}@${e.hitAt.toFixed(3)}`;
        if (!handled.has(id)) {
          const lead = e.hitAt - t;
          if (lead <= 0.24) {
            handled.add(id);
            lastHitAt = Math.max(lastHitAt, e.hitAt);
            if (e.attack === 'thrust') {
              key('keydown', 'd');
              setTimeout(() => key('keyup', 'd'), 70);
            } else {
              key('keydown', 'a');
              setTimeout(() => key('keyup', 'a'), 55);
            }
          }
        }
      }
      if (handled.size >= count && t > lastHitAt + 0.85) end();
      else if (t > spanMs) end();
    }, 4);
  }), { spanMs: timeline[timeline.length - 1].startAt + 2.5, count: timeline.length });
  await page.evaluate((timeline) => window.__daodun.debugPlay(timeline), timeline);
  const res = await drive;
  console.log(`classic: phase=${res.phase} elapsed=${res.elapsed.toFixed(2)} blocks=${res.score.blocks} counters=${res.score.counters}`);
  if (res.phase !== 'playing' || res.score.blocks < 1 || res.score.counters < 1) {
    throw new Error(`classic demo failed: ${JSON.stringify(res)}`);
  }
}


/** 剑斗对局：精准化解两招（短刀斜劈 → 连斩；盾牌刺击 → 盾击击杀）并进入胜利结算。 */
async function playSwordplay(page) {
  await page.evaluate(() => {
    window.__daodun.selectMode('swordplay', true);
    window.__daodun.selectDuration(30, true);
    window.__daodun.debugPlay([{ type: 'diagLeft', startAt: 0.7 }, { type: 'thrust', startAt: 2.65 }]);
  });
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => {
    const s = window.__daodun.getSnapshot();
    return s.enemy.state === 'windup' && s.enemy.attack === 'diagLeft' && s.elapsed >= s.enemy.hitAt - 0.09;
  }, undefined, { timeout: 6000 });
  await page.evaluate(() => window.__daodun.swipe('upLeft', 'blade'));
  await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'staggered', undefined, { timeout: 1500 });
  await page.waitForTimeout(130);
  await page.evaluate(() => window.__daodun.swordTap('slash'));
  await page.waitForFunction(() => {
    const s = window.__daodun.getSnapshot();
    return s.enemy.state === 'windup' && s.enemy.attack === 'thrust' && s.elapsed >= s.enemy.hitAt - 0.09;
  }, undefined, { timeout: 6000 });
  await page.evaluate(() => window.__daodun.swipe('right', 'shield'));
  await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'staggered', undefined, { timeout: 1500 });
  // 快进到最后一击：10 血档只剩 1 滴，盾击命中 → DUEL WON / BLOOD DEALT 10/10
  await page.evaluate(() => {
    window.__daodun.engine.enemyHp = 1;
    window.__daodun.engine.damageDealt = 9;
  });
  await page.waitForTimeout(130);
  await page.evaluate(() => window.__daodun.swordTap('bash'));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', undefined, { timeout: 5000 });
  await page.waitForFunction(
    () => document.getElementById('screen-result')?.classList.contains('is-shown') && getComputedStyle(document.getElementById('screen-result')).visibility === 'visible',
    undefined,
    { timeout: 8000 },
  );
  await page.waitForTimeout(1500);
}

async function record({ label, viewport, size, outSize, coverPath, outName }) {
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
  await page.waitForTimeout(400);

  const framesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daodun-video-'));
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

  const timeline = [
    { type: 'thrust', startAt: 0.6 },
    { type: 'chop', startAt: 2.0 },
    { type: 'thrust', startAt: 3.4 },
    { type: 'chop', startAt: 4.8 },
    { type: 'thrust', startAt: 6.2 },
  ];
  await playClassic(page, timeline);
  await playSwordplay(page);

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
  const finalOut = path.join(root, 'store', outName);
  runFfmpeg([
    '-y', '-loop', '1', '-t', '2', '-i', coverPath, '-i', gameplayOut,
    '-filter_complex',
    `[0:v]scale=${outSize.width}:${outSize.height}:force_original_aspect_ratio=increase,crop=${outSize.width}:${outSize.height},setsar=1,fps=30,format=yuv420p[v0];[1:v]scale=${outSize.width}:${outSize.height}:force_original_aspect_ratio=increase,crop=${outSize.width}:${outSize.height},setsar=1,fps=30,format=yuv420p[v1];[v0][v1]concat=n=2:v=1:a=0[out]`,
    '-map', '[out]', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    finalOut,
  ]);
  const stat = fs.statSync(finalOut);
  console.log(`${label}: ${finalOut} ${(stat.size / 1024 / 1024).toFixed(2)} MiB, frames=${timestamps.length}, fps=${fps.toFixed(1)}`);
  fs.rmSync(framesDir, { recursive: true, force: true });
  if (errors.length) console.error('page errors:', errors.join(' | '));
}

await record({
  label: '16:9',
  viewport: { width: 1280, height: 720 },
  size: { width: 1280, height: 720 },
  outSize: { width: 1920, height: 1080 },
  coverPath: path.join(root, 'store', 'crazygames-cover-1920x1080.png'),
  outName: 'crazygames-preview-16x9.mp4',
});
await record({
  label: '2:3',
  viewport: { width: 720, height: 1080 },
  size: { width: 720, height: 1080 },
  outSize: { width: 1080, height: 1620 },
  coverPath: path.join(root, 'store', 'crazygames-cover-800x1200.png'),
  outName: 'crazygames-preview-2x3.mp4',
});
