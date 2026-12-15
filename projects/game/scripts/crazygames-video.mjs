#!/usr/bin/env node
/**
 * 生成 CrazyGames 预览视频：15-20 秒、无音轨、以静态封面开场，真实游戏画面。
 * 输出 store/crazygames-preview-16x9.mp4（1920x1080）与 store/crazygames-preview-2x3.mp4（1080x1620）。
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
    { type: 'chop', startAt: 7.6 },
    { type: 'thrust', startAt: 9.0 },
  ];
  const drive = page.evaluate((timeline) => new Promise((resolve) => {
    const key = (type, k) => window.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true }));
    let shieldActive = false;
    const strikes = new Set();
    const timer = setInterval(() => {
      const snap = window.__daodun.getSnapshot();
      if (snap.phase !== 'playing') return;
      const t = snap.elapsed;
      let wantShield = false;
      for (let i = 0; i < timeline.length; i += 1) {
        const ev = timeline[i];
        if (ev.type === 'thrust') {
          const hit = ev.startAt + 0.56;
          if (t >= hit - 0.28 && t <= hit + 0.16) wantShield = true;
        } else {
          const pressAt = ev.startAt + 0.28;
          if (!strikes.has(i) && t >= pressAt && t <= pressAt + 0.06) {
            strikes.add(i);
            key('keydown', 'a');
            setTimeout(() => key('keyup', 'a'), 40);
          }
        }
      }
      if (wantShield !== shieldActive) {
        shieldActive = wantShield;
        key(wantShield ? 'keydown' : 'keyup', 'd');
      }
      const last = timeline[timeline.length - 1];
      if (t > last.startAt + 1.15) {
        clearInterval(timer);
        if (shieldActive) key('keyup', 'd');
        resolve();
      }
    }, 6);
  }), timeline);
  await page.evaluate((timeline) => window.__daodun.debugPlay(timeline), timeline);
  await drive;
  // 最后一招故意失误，展示失败结算
  await page.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', undefined, { timeout: 15000 });
  await page.waitForFunction(
    () =>
      !document.getElementById('screen-result')?.classList.contains('is-hidden') &&
      document.getElementById('screen-result')?.classList.contains('is-shown'),
    undefined,
    { timeout: 15000 },
  );
  await page.waitForTimeout(1400);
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
