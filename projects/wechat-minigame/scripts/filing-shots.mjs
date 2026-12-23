#!/usr/bin/env node
/**
 * 备案用截图：直接用已构建好的最终 `dist/`（不重新构建、不注入占位广告位），
 * 在 Playwright 无头 Chrome + mock wx 环境中跑真实构建产物，截 14 张统一 9:16（1080×2340）的画面：
 *   01-menu.png                主菜单（默认：普通 / 30 秒）
 *   02-block-thrust.png        对局：刺击前摇 / 举盾格挡成功
 *   03-counter-chop.png        对局：竖劈前摇 / 出刀抢攻成功
 *   04-victory.png             胜利结算（普通·30秒）
 *   05-defeat.png              失败结算：被刺击命中（普通·30秒）
 *   06-menu-hard-120s.png      主菜单（困难 / 120 秒）
 *   07-pause.png               对局中暂停遮罩（已暂停 / 继续守夜 · 重新开始 · 回主菜单）
 *   08-gameplay-late.png       对局后段（剩约 11 秒，已格挡 4 / 抢攻 3 次）
 *   09-menu-easy-60s.png       主菜单（简单 / 60 秒）
 *   10-gameplay-early.png      开局瞬间（「开始！」、剩 30 秒、格挡 0 / 抢攻 0）
 *   11-victory-hard-120s.png   胜利结算（困难·120秒）
 *   12-defeat-sliced.png       失败结算：被竖劈斩落（简单·60秒）
 *   13-menu-hell-300s.png      主菜单（地狱 / 300 秒）
 *   14-gameplay-mid.png        对局中段（普通·60秒，剩约 35 秒，格挡 3 / 抢攻 2）
 * 无广告占位、无调试浮层（最终包默认不显示 FPS 浮层）、无开发者工具外框/胶囊按钮。
 *
 * 用法：node scripts/filing-shots.mjs [--out <dir>] [--dist dist] [--width 432] [--height 936] [--dsf 2.5]
 * 默认输出 1080×2340（9:16）。
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
function arg(name, fallback) {
  const i = argv.indexOf(name);
  if (i >= 0 && argv[i + 1]) return argv[i + 1];
  const eq = argv.find((a) => a.startsWith(`${name}=`));
  return eq ? eq.slice(name.length + 1) : fallback;
}
const defaultOut = path.resolve(root, '../../artifacts/20261217__wechat-minigame/execution/screenshots/record');
const outDir = path.resolve(arg('--out', defaultOut));
const distDir = path.resolve(root, arg('--dist', 'dist'));
const vw = Number(arg('--width', 432));
const vh = Number(arg('--height', 936));
const dsf = Number(arg('--dsf', 2.5));
fs.mkdirSync(outDir, { recursive: true });

const HARNESS = `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>filing shots</title>
<style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#050816}</style></head>
<body>
<script>
(function(){
  const m = window.__mock = { storage: new Map(), canvases: [], touch: {}, life: {}, share: {}, ads: { banner: 0, interstitial: 0, rewarded: 0 } };
  function touchEvent(list){ return { touches: list, changedTouches: list }; }
  window.__mockLife = {
    hide(){ m.life.hide && m.life.hide(); },
    show(){ m.life.show && m.life.show(); }
  };
  window.__mockTouch = {
    down(id, x, y){ m.touch.start && m.touch.start(touchEvent([{ identifier: id, clientX: x, clientY: y }])); },
    up(id, x, y){ m.touch.end && m.touch.end(touchEvent([{ identifier: id, clientX: x, clientY: y }])); }
  };
  function makeAudio(){
    const a = { src: '', loop: false, autoplay: false, volume: 1, currentTime: 0, obeyMuteSwitch: true, paused: true,
      onError(){}, onEnded(){}, onCanplay(){}, play(){ a.paused = false; }, pause(){ a.paused = true; }, stop(){ a.paused = true; }, seek(){}, destroy(){} };
    return a;
  }
  const statusBar = 47;
  window.wx = {
    createCanvas(){
      const c = document.createElement('canvas');
      if (m.canvases.length === 0) {
        c.style.position = 'fixed'; c.style.left = '0'; c.style.top = '0'; c.style.width = '100vw'; c.style.height = '100vh';
        document.body.appendChild(c);
      }
      m.canvases.push(c);
      return c;
    },
    getWindowInfo(){ return { windowWidth: innerWidth, windowHeight: innerHeight, screenWidth: innerWidth, screenHeight: innerHeight, pixelRatio: window.devicePixelRatio || 1, statusBarHeight: statusBar, safeArea: { left: 0, top: statusBar, right: innerWidth, bottom: innerHeight, width: innerWidth, height: innerHeight - statusBar } }; },
    getSystemInfoSync(){ return this.getWindowInfo(); },
    getAppBaseInfo(){ return { SDKVersion: '3.9.0' }; },
    getSetting(opts){ const res = { errMsg: 'getSetting:ok', subscriptionsSetting: { mainSwitch: true, itemSettings: {} } }; if (opts && opts.success) opts.success(res); return Promise.resolve(res); },
    requestSubscribeSystemMessage(opts){ const res = { errMsg: 'requestSubscribeSystemMessage:ok', SYS_MSG_TYPE_WHATS_NEW: 'accept' }; if (opts && opts.success) opts.success(res); return Promise.resolve(res); },
    showToast(){},
    getMenuButtonBoundingClientRect(){ return { left: innerWidth - 95, top: 51, right: innerWidth - 7, bottom: 83, width: 88, height: 32 }; },
    getStorageSync(k){ return m.storage.has(k) ? m.storage.get(k) : ''; },
    setStorageSync(k, v){ m.storage.set(k, v); },
    removeStorageSync(k){ m.storage.delete(k); },
    onTouchStart(cb){ m.touch.start = cb; }, onTouchMove(cb){ m.touch.move = cb; }, onTouchEnd(cb){ m.touch.end = cb; }, onTouchCancel(cb){ m.touch.cancel = cb; },
    onHide(cb){ m.life.hide = cb; }, onShow(cb){ m.life.show = cb; }, onWindowResize(cb){ m.life.resize = cb; },
    onAudioInterruptionBegin(){}, onAudioInterruptionEnd(){},
    createInnerAudioContext: makeAudio,
    vibrateShort(){}, setKeepScreenOn(){},
    showShareMenu(){}, onShareAppMessage(){}, onShareTimeline(){},
    getLaunchOptionsSync(){ return { query: {} }; },
    createBannerAd(){ m.ads.banner++; return { style: {}, onResize(){}, onError(){}, onClose(){}, show(){ return Promise.resolve(); }, hide(){}, destroy(){} }; },
    createInterstitialAd(){ m.ads.interstitial++; return { onError(){}, onClose(){}, show(){ return Promise.resolve(); }, load(){ return Promise.resolve(); }, destroy(){} }; },
    createRewardedVideoAd(){ m.ads.rewarded++; return { onClose(){}, onError(){}, show(){ return Promise.resolve(); }, load(){ return Promise.resolve(); }, destroy(){} }; }
  };
})();
</script>
<script src="/game.js"></script>
</body></html>`;

const MIME = { '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/favicon.ico') {
    res.writeHead(204);
    res.end();
    return;
  }
  if (urlPath === '/' || urlPath === '/index.html') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(HARNESS);
    return;
  }
  const file = path.normalize(path.join(distDir, urlPath));
  if (!file.startsWith(distDir) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const baseUrl = `http://127.0.0.1:${server.address().port}/`;

function findExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  return candidates.find((c) => fs.existsSync(c));
}

const errors = [];
const browser = await chromium.launch({
  headless: true,
  executablePath: findExecutable(),
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'],
});
const context = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dsf, locale: 'zh-CN', hasTouch: true, isMobile: true });
const page = await context.newPage();
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`);
});

const shot = async (name) => {
  const file = path.join(outDir, name);
  await page.screenshot({ path: file });
  console.log(`[shots] ${name}`);
};
const waitFn = (fn, arg, timeout = 15000) => page.waitForFunction(fn, arg, { timeout, polling: 20 });
const getSnap = () => page.evaluate(() => window.__daodun.getSnapshot());
const getLayout = () => page.evaluate(() => window.__daodun.getLayout());
async function pointDown(id, dx, dy) {
  await page.evaluate(([id, dx, dy]) => window.__mockTouch.down(id, (dx / 720) * innerWidth, (dy / 1560) * innerHeight), [id, dx, dy]);
}
async function pointUp(id, dx, dy) {
  await page.evaluate(([id, dx, dy]) => window.__mockTouch.up(id, (dx / 720) * innerWidth, (dy / 1560) * innerHeight), [id, dx, dy]);
}
async function tap(id, dx, dy) {
  await pointDown(id, dx, dy);
  await pointUp(id, dx, dy);
}
const rectCenter = (r) => [r.x + r.w / 2, r.y + r.h / 2];

const ATTACKS = [
  { type: 'thrust', startAt: 2.4 },
  { type: 'chop', startAt: 5.0 },
  { type: 'thrust', startAt: 7.6 },
  { type: 'chop', startAt: 10.2 },
  { type: 'thrust', startAt: 13.0 },
  { type: 'chop', startAt: 15.6 },
  { type: 'thrust', startAt: 18.2 },
  { type: 'chop', startAt: 20.8 },
];

/** 困难·120秒 胜利局：每 3 秒一招（困难前摇 ×0.75，3 秒足够收招），共 39 招（20 刺击 + 19 竖劈） */
const ATTACKS_HARD_120 = [];
for (let k = 0, t = 2.5; t <= 116.5; k += 1, t += 3.0) {
  ATTACKS_HARD_120.push({ type: k % 2 === 0 ? 'thrust' : 'chop', startAt: Number(t.toFixed(2)) });
}

async function pickMenu(diffIdx, timeIdx, want) {
  const layout = await getLayout();
  await tap(11, ...rectCenter(layout.menu.diffButtons[diffIdx]));
  await tap(12, ...rectCenter(layout.menu.timeButtons[timeIdx]));
  const picked = await page.evaluate(() => [window.__daodun.getDifficulty(), window.__daodun.getDurationSec()].join(','));
  if (picked !== want) throw new Error(`菜单选择失败：期望 ${want}，实际 ${picked}`);
  await page.waitForTimeout(420);
  return layout;
}

async function goMenu() {
  await page.evaluate(() => window.__daodun.goHome());
  await waitFn(() => window.__daodun.getSnapshot().phase === 'menu');
  await page.waitForTimeout(150);
}

/** 开一局固定时间线并等到对局开始（playing）。 */
async function startTimeline(spec) {
  await page.evaluate((s) => window.__daodun.debugPlay(s), spec);
  await waitFn(() => window.__daodun.getSnapshot().phase === 'playing', null, 6000);
}

/** 等下一招指定类型的前摇开始。 */
function waitWindup(type) {
  return waitFn((a) => {
    const s = window.__daodun.getSnapshot();
    return s.phase === 'playing' && s.enemy.state === 'windup' && s.enemy.attack === a;
  }, type);
}

/**
 * 点按举盾格挡当前刺击（一次性动作：抬盾 → 举盾 → 落盾，三段随难度等比缩放；判定全量，整段动作都算格挡），
 * 返回格挡成功后的快照。前摇进度 0.28–0.6 只是避开截图耗时抖动，对四档难度都成立。
 */
async function blockThrust(layout, expectBlocks) {
  await waitFn(() => {
    const s = window.__daodun.getSnapshot();
    if (s.phase !== 'playing' || s.enemy.state !== 'windup' || s.enemy.attack !== 'thrust') return false;
    const progress = (s.elapsed - s.enemy.stateStart) / Math.max(0.001, s.enemy.hitAt - s.enemy.stateStart);
    return progress > 0.28 && progress < 0.6;
  }, null, 6000);
  await pointDown(2, layout.gameplay.block.x, layout.gameplay.block.y);
  await waitFn((n) => window.__daodun.getSnapshot().score.blocks > n, expectBlocks, 4000);
  return { release: () => pointUp(2, layout.gameplay.block.x, layout.gameplay.block.y) };
}

/** 出刀抢攻当前竖劈，返回抢攻成功后的快照。 */
async function counterChop(layout, expectCounters) {
  await tap(3, layout.gameplay.strike.x, layout.gameplay.strike.y);
  await waitFn((n) => window.__daodun.getSnapshot().score.counters > n, expectCounters, 4000);
}

/** 按时间线顺序应对每一招（thrust→格挡，chop→抢攻），返回最后一招处理后的计数。 */
async function respondAll(spec, startCounts = { blocks: 0, counters: 0 }) {
  let { blocks, counters } = startCounts;
  let layout = await getLayout();
  for (const atk of spec) {
    await waitWindup(atk.type);
    layout = await getLayout();
    if (atk.type === 'thrust') {
      const h = await blockThrust(layout, blocks);
      blocks += 1;
      await h.release();
      await page.waitForTimeout(110);
    } else {
      await counterChop(layout, counters);
      counters += 1;
      await page.waitForTimeout(150);
    }
  }
  return { blocks, counters };
}

try {
  await page.goto(baseUrl, { waitUntil: 'load' });
  await waitFn(() => !!window.__daodun && window.__daodun.getSnapshot().phase === 'menu', null, 10000);
  const info = await page.evaluate(() => ({ p: window.__daodun.getPlatformInfo(), ads: window.__mock.ads, canvases: window.__mock.canvases.length }));
  console.log('[shots] platform', JSON.stringify(info));
  if (info.p.adsConfigured.banner || info.p.adsConfigured.interstitial || info.p.adsConfigured.rewarded) {
    throw new Error('dist 配置了广告位；备案截图应使用无广告占位的最终包');
  }
  if (info.ads.banner || info.ads.interstitial || info.ads.rewarded) throw new Error('意外创建了广告实例');

  // ============ 主菜单：4 种难度/时长组合各自截图 ============
  // ① 默认（普通 / 30 秒）
  await page.waitForTimeout(900);
  await shot('01-menu.png');
  // ⑥ 困难 + 120 秒
  await pickMenu(2, 2, 'hard,120');
  await shot('06-menu-hard-120s.png');
  // ⑨ 简单 + 60 秒
  await pickMenu(0, 1, 'easy,60');
  await shot('09-menu-easy-60s.png');
  // ⑬ 地狱 + 300 秒
  await pickMenu(3, 3, 'hell,300');
  await shot('13-menu-hell-300s.png');
  // 切回默认 普通 / 30 秒
  let layout = await pickMenu(1, 0, 'normal,30');

  // ============ ⑩ 开局瞬间：倒计时刚结束显示「开始！」，剩 30 秒，格挡 0 / 抢攻 0 ============
  await startTimeline([{ type: 'thrust', startAt: 3.0 }, { type: 'chop', startAt: 5.6 }]);
  await page.waitForTimeout(140);
  const earlySnap = await getSnap();
  console.log('[shots] early snapshot', JSON.stringify({ elapsed: earlySnap.elapsed, remaining: earlySnap.remaining, score: earlySnap.score }));
  await shot('10-gameplay-early.png');
  await goMenu();

  // ============ 普通·30秒 胜利局：02 / 03 / 07 / 08 / 04 ============
  // （每个 attack 之间留 ≥2s 间隔，保证招与招之间回到 idle，动画/特效充分展开）
  await startTimeline(ATTACKS);
  let thrustOk = 0;
  let chopOk = 0;
  for (let i = 0; i < ATTACKS.length; i++) {
    const atk = ATTACKS[i];
    await waitWindup(atk.type);
    layout = await getLayout();
    if (atk.type === 'thrust') {
      // 举盾格挡：刺击前摇时点按一次举盾，等格挡判定成功、盾牌反弹闪光与「格挡!」飘字出现时截图
      const h = await blockThrust(layout, thrustOk);
      thrustOk += 1;
      if (i === 0) {
        await page.waitForTimeout(110);
        await shot('02-block-thrust.png');
      }
      await h.release();
      await page.waitForTimeout(120);
    } else {
      // ⑧ 对局后段截图见本局胜利后单独复现（竖劈前摇仅 260ms，截图耗时可能超过剩余窗口）
      // 出刀抢攻：竖劈前摇时点按出刀，等「抢攻」结算飘字出现时截图
      await counterChop(layout, chopOk);
      chopOk += 1;
      if (i === 1) {
        await page.waitForTimeout(80);
        const s = await getSnap();
        console.log('[shots] counter shot snapshot', JSON.stringify({ enemy: s.enemy, counters: s.score.counters }));
        await shot('03-counter-chop.png');
      }
      await page.waitForTimeout(160);
    }
    // ⑦ 暂停遮罩：第 4 招（抢攻）结束、飘字消失后、下一招到来前，模拟切后台（onHide）自动暂停，
    //    回到前台（onShow）仍保持暂停并显示「已暂停 / 继续守夜 · 重新开始 · 回主菜单」遮罩 → 截图 → 点「继续守夜」恢复
    if (i === 3) {
      await page.waitForTimeout(1150);
      await page.evaluate(() => window.__mockLife.hide());
      await waitFn(() => window.__daodun.isPaused());
      await page.waitForTimeout(150);
      await page.evaluate(() => window.__mockLife.show());
      await page.waitForTimeout(280);
      if (!(await page.evaluate(() => window.__daodun.isPaused()))) throw new Error('onShow 后应保持暂停等待点击');
      const ps = await getSnap();
      console.log('[shots] pause snapshot', JSON.stringify({ phase: ps.phase, remaining: ps.remaining, score: ps.score, paused: await page.evaluate(() => window.__daodun.isPaused()) }));
      await shot('07-pause.png');
      layout = await getLayout();
      await tap(9, layout.pause.resume.x + layout.pause.resume.w / 2, layout.pause.resume.y + layout.pause.resume.h / 2);
      await waitFn(() => !window.__daodun.isPaused(), null, 4000);
      await page.waitForTimeout(80);
    }
  }
  await waitFn(() => window.__daodun.getSnapshot().phase === 'result', null, 25000);
  await waitFn(() => window.__daodun.getSnapshot().outcome === 'victory', null, 3000);
  await page.waitForTimeout(1800); // 1.2s 定格 + 0.28s 淡入
  const winSnap = await getSnap();
  console.log('[shots] victory snapshot', JSON.stringify({ outcome: winSnap.outcome, score: winSnap.score, survivedMs: winSnap.survivedMs }));
  await shot('04-victory.png');

  // ============ ⑧ 对局后段：第 4 次竖劈前摇（剩约 11 秒、已格挡 4 / 抢攻 3） ============
  // 竖劈前摇仅 260ms，截图耗时可能超过剩余窗口导致漏按，所以单独复现到该时刻（截完不再需要赢下本局）
  await goMenu();
  await startTimeline(ATTACKS);
  let rBlocks = 0;
  let rCounters = 0;
  for (let i = 0; i < 7; i++) {
    const atk = ATTACKS[i];
    await waitWindup(atk.type);
    layout = await getLayout();
    if (atk.type === 'thrust') {
      const h = await blockThrust(layout, rBlocks);
      rBlocks += 1;
      await h.release();
      await page.waitForTimeout(120);
    } else {
      await counterChop(layout, rCounters);
      rCounters += 1;
      await page.waitForTimeout(160);
    }
  }
  await waitWindup('chop');
  await page.waitForTimeout(70);
  const lateSnap = await getSnap();
  console.log('[shots] late shot snapshot', JSON.stringify({ enemy: lateSnap.enemy, remaining: lateSnap.remaining, score: lateSnap.score }));
  await shot('08-gameplay-late.png');
  await page.waitForTimeout(400);
  await goMenu();

  // ============ ⑤ 失败结算：被刺击命中（普通·30秒，第一下不回应） ============
  await goMenu();
  await startTimeline([{ type: 'thrust', startAt: 0.9 }, { type: 'chop', startAt: 2.6 }]);
  await waitFn(() => window.__daodun.getSnapshot().phase === 'result', null, 8000);
  await page.waitForTimeout(1900); // 1.08s 定格 + 0.28s 淡入
  const loseSnap = await getSnap();
  console.log('[shots] defeat snapshot', JSON.stringify({ outcome: loseSnap.outcome, lossReason: loseSnap.lossReason, survivedMs: loseSnap.survivedMs }));
  await shot('05-defeat.png');

  // ============ ⑫ 失败结算：被竖劈斩落（简单·60秒；先格挡 1 次刺击 + 抢攻 1 次竖劈，第三招竖劈不回应） ============
  await goMenu();
  await pickMenu(0, 1, 'easy,60');
  const spec12 = [
    { type: 'thrust', startAt: 1.0 },
    { type: 'chop', startAt: 4.5 },
    { type: 'chop', startAt: 9.0 },
  ];
  await startTimeline(spec12);
  await respondAll(spec12.slice(0, 2));
  await waitFn(() => window.__daodun.getSnapshot().phase === 'result', null, 8000);
  await page.waitForTimeout(1900);
  const slicedSnap = await getSnap();
  if (slicedSnap.lossReason !== 'sliced') throw new Error(`12 期望被竖劈斩落：${slicedSnap.lossReason}`);
  console.log('[shots] sliced snapshot', JSON.stringify({ outcome: slicedSnap.outcome, lossReason: slicedSnap.lossReason, score: slicedSnap.score, survivedMs: slicedSnap.survivedMs }));
  await shot('12-defeat-sliced.png');

  // ============ ⑭ 对局中段：普通·60秒，剩约 35 秒，格挡 3 / 抢攻 2，第 6 招刺击前摇 ============
  await goMenu();
  await pickMenu(1, 1, 'normal,60');
  const spec14 = [
    { type: 'thrust', startAt: 2.4 },
    { type: 'chop', startAt: 5.0 },
    { type: 'thrust', startAt: 7.6 },
    { type: 'chop', startAt: 10.2 },
    { type: 'thrust', startAt: 13.0 },
    // 两次抢攻会让后续招式整体前移（各约 0.6s，竖劈前摇 560ms / 收招 420ms），最后一招起点后移，实际约落在 25.4s
    { type: 'thrust', startAt: 26.6 },
  ];
  await startTimeline(spec14);
  await respondAll(spec14.slice(0, 5));
  await waitFn(() => {
    const s = window.__daodun.getSnapshot();
    return s.phase === 'playing' && s.enemy.state === 'windup' && s.enemy.attack === 'thrust' && s.enemy.stateStart >= 25;
  }, null, 20000);
  await page.waitForTimeout(120);
  const midSnap = await getSnap();
  console.log('[shots] mid snapshot', JSON.stringify({ elapsed: midSnap.elapsed, remaining: midSnap.remaining, score: midSnap.score }));
  await shot('14-gameplay-mid.png');
  await goMenu();

  // ============ ⑪ 胜利结算：困难·120秒（39 招全部应对，撑满 120 秒） ============
  await pickMenu(2, 2, 'hard,120');
  await startTimeline(ATTACKS_HARD_120);
  const all11 = await respondAll(ATTACKS_HARD_120);
  console.log('[shots] hard-120 responses', JSON.stringify(all11));
  await waitFn(() => window.__daodun.getSnapshot().phase === 'result', null, 30000);
  await waitFn(() => window.__daodun.getSnapshot().outcome === 'victory', null, 3000);
  await page.waitForTimeout(1800);
  const hardWin = await getSnap();
  console.log('[shots] hard-120 victory snapshot', JSON.stringify({ outcome: hardWin.outcome, score: hardWin.score, survivedMs: hardWin.survivedMs, duration: hardWin.duration }));
  await shot('11-victory-hard-120s.png');

  if (errors.length) throw new Error(`页面错误：\n${errors.join('\n')}`);
  console.log('[shots] 完成');
} catch (error) {
  console.error(error);
  console.error('[shots] page errors:', errors.join('\n'));
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
