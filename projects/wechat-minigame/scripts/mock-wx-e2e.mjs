#!/usr/bin/env node
/**
 * mock-wx 无头端到端：在 Playwright 无头 Chrome 中注入最小 wx 小游戏 mock 环境，加载构建产物 dist-e2e/game.js，
 * 走完 菜单（难度/时长选择）→ 倒计时 → 对局（格挡/抢攻）→ 失败结算 → 激励视频复活 → 再次失败（不可重复复活）
 * → 再来一局 → 返回主菜单 的完整流程，并校验存档 / 分享 / banner / 生命周期暂停 / 音频 / 震动。
 *
 * 用法：node scripts/mock-wx-e2e.mjs [--shots <dir>]
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distName = 'dist-e2e';
const distDir = path.join(root, distName);
const argv = process.argv.slice(2);
const shotsIdx = argv.indexOf('--shots');
const shotsDir = shotsIdx >= 0 ? path.resolve(argv[shotsIdx + 1]) : process.env.E2E_SHOTS_DIR ? path.resolve(process.env.E2E_SHOTS_DIR) : null;
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });

// 1) 构建 e2e 变体（注入占位广告位 ID，使广告代码路径在 mock wx 下激活）
console.log('[e2e] 构建 dist-e2e（注入占位广告位）...');
const buildRes = spawnSync(process.execPath, [path.join(root, 'scripts/build.mjs'), '--out', distName], {
  cwd: root,
  env: {
    ...process.env,
    WECHAT_BANNER_AD_UNIT_ID: 'e2e-banner-unit',
    WECHAT_INTERSTITIAL_AD_UNIT_ID: 'e2e-interstitial-unit',
    WECHAT_REWARDED_AD_UNIT_ID: 'e2e-rewarded-unit',
    WECHAT_GAME_CLUB_OPENLINK: 'e2e-club-openlink',
  },
  encoding: 'utf8',
});
if (buildRes.status !== 0) {
  console.error(buildRes.stdout, buildRes.stderr);
  process.exit(1);
}

// 2) 静态服务 + harness
const HARNESS = `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>mock wx e2e</title>
<style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#050816}</style></head>
<body>
<script>
(function(){
  const m = window.__mock = {
    log: [], storage: new Map(), canvases: [], touch: {}, life: {}, share: {},
    audioPlays: 0, audioSrcPlays: [], vibrates: 0,
    webAudio: { created: 0, oscillators: 0, gains: 0, suspends: 0, resumes: 0 },
    banner: { created: 0, shown: 0, hidden: 0, destroyed: 0, ad: null },
    interstitial: { created: 0, shown: 0, ad: null },
    rewarded: { created: 0, shown: 0, ad: null },
    growth: { pageManagers: [], subscribeCalls: [], toasts: [], subscribeResult: 'accept', subscribeSetting: {} }
  };
  function touchEvent(list){ return { touches: list, changedTouches: list }; }
  // 当前正在派发的触摸回调阶段：'' | 'start' | 'move' | 'end' | 'cancel'
  // 真机微信「点击行为限制」：requestSubscribeSystemMessage 只能在 wx.onTouchEnd 回调里调用（否则 fail）
  m.touchPhase = '';
  const inPhase = (phase, fn) => { const prev = m.touchPhase; m.touchPhase = phase; try { fn(); } finally { m.touchPhase = prev; } };
  window.__mockTouch = {
    down(id, x, y){ inPhase('start', () => m.touch.start && m.touch.start(touchEvent([{ identifier: id, clientX: x, clientY: y }]))); },
    move(id, x, y){ inPhase('move', () => m.touch.move && m.touch.move(touchEvent([{ identifier: id, clientX: x, clientY: y }]))); },
    up(id, x, y){ inPhase('end', () => m.touch.end && m.touch.end(touchEvent([{ identifier: id, clientX: x, clientY: y }]))); },
    cancel(id){ inPhase('cancel', () => m.touch.cancel && m.touch.cancel(touchEvent([{ identifier: id }]))); }
  };
  window.__mockLife = {
    hide(){ m.life.hide && m.life.hide(); },
    show(){ m.life.show && m.life.show(); },
    resize(){ m.life.resize && m.life.resize({ windowWidth: innerWidth, windowHeight: innerHeight }); }
  };
  window.__mockShare = {
    appMessage(){ return m.share.appMessage ? m.share.appMessage({ from: 'menu' }) : null; },
    timeline(){ return m.share.timeline ? m.share.timeline() : null; }
  };
  window.__mockAds = {
    resizeBanner(w, h){ if (m.banner.ad && m.banner.ad.listeners.resize) m.banner.ad.listeners.resize({ width: w, height: h }); },
    closeRewarded(isEnded){ if (m.rewarded.ad && m.rewarded.ad.listeners.close) m.rewarded.ad.listeners.close({ isEnded }); },
    errorRewarded(){ if (m.rewarded.ad && m.rewarded.ad.listeners.error) m.rewarded.ad.listeners.error({ errCode: 1004 }); }
  };
  window.__mockGrowth = {
    setSubscribeResult(v){ m.growth.subscribeResult = v; },
    setSubscribeSetting(v){ m.growth.subscribeSetting = v || {}; },
    emitPageManagerDestroy(i, res){ const pm = m.growth.pageManagers[i]; if (pm && pm.listeners.destroy) pm.listeners.destroy(res || {}); },
    managers(){ return m.growth.pageManagers.map((pm) => ({ openlink: pm.openlink, loads: pm.loads, shows: pm.shows, lastOpenlink: pm.lastOpenlink, destroyed: pm.destroyed })); }
  };
  window.__mockLaunchQuery = {};
  function makeAudio(){
    const a = { src: '', loop: false, autoplay: false, volume: 1, currentTime: 0, obeyMuteSwitch: true, paused: true,
      onError(){}, onEnded(){}, onCanplay(){},
      play(){ m.audioPlays++; m.audioSrcPlays.push(a.src); a.paused = false; }, pause(){ a.paused = true; }, stop(){ a.paused = true; }, seek(){}, destroy(){} };
    return a;
  }
  function makeParam(){ return { value: 0, setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){}, setTargetAtTime(){}, cancelScheduledValues(){} }; }
  function makeNode(extra){ return Object.assign({ connect(dest){ return dest; }, disconnect(){} }, extra); }
  window.wx = {
    createWebAudioContext(){
      m.webAudio.created++;
      const ctx = {
        sampleRate: 48000, currentTime: 0, state: 'running', destination: makeNode({}),
        createGain(){ m.webAudio.gains++; return makeNode({ gain: makeParam() }); },
        createOscillator(){ m.webAudio.oscillators++; return makeNode({ type: 'sine', frequency: makeParam(), detune: makeParam(), start(){}, stop(){} }); },
        createBiquadFilter(){ return makeNode({ type: 'lowpass', frequency: makeParam(), Q: makeParam() }); },
        createBuffer(ch, len){ const chans = Array.from({ length: ch }, () => new Float32Array(len)); return { getChannelData: (i) => chans[i] }; },
        createBufferSource(){ return makeNode({ buffer: null, loop: false, start(){}, stop(){} }); },
        createConvolver(){ return makeNode({ buffer: null }); },
        suspend(){ m.webAudio.suspends++; ctx.state = 'suspended'; return Promise.resolve(); },
        resume(){ m.webAudio.resumes++; ctx.state = 'running'; return Promise.resolve(); },
        close(){ return Promise.resolve(); }
      };
      return ctx;
    },
    createCanvas(){
      const c = document.createElement('canvas');
      if (m.canvases.length === 0) {
        c.style.position = 'fixed'; c.style.left = '0'; c.style.top = '0'; c.style.width = '100vw'; c.style.height = '100vh';
        document.body.appendChild(c);
      }
      m.canvases.push(c);
      return c;
    },
    getWindowInfo(){ return { windowWidth: innerWidth, windowHeight: innerHeight, screenWidth: innerWidth, screenHeight: innerHeight, pixelRatio: window.devicePixelRatio || 1, statusBarHeight: 44, safeArea: { left: 0, top: 44, right: innerWidth, bottom: innerHeight, width: innerWidth, height: innerHeight - 44 } }; },
    getSystemInfoSync(){ return this.getWindowInfo(); },
    getAppBaseInfo(){ return { SDKVersion: '3.9.0' }; },
    getSetting(opts){ const itemSettings = m.growth.subscribeSetting || {}; const res = { errMsg: 'getSetting:ok', subscriptionsSetting: { mainSwitch: true, itemSettings } }; if (opts && opts.success) opts.success(res); return Promise.resolve(res); },
    requestSubscribeSystemMessage(opts){
      const phase = m.touchPhase || '';
      const call = { msgTypeList: (opts && opts.msgTypeList) || [], phase };
      m.growth.subscribeCalls.push(call);
      // 模拟真机「点击行为限制」：不在 wx.onTouchEnd 回调里调用就 fail（require user interaction (only in touchend event)）
      if (phase !== 'end') {
        call.rejected = true;
        const err = { errMsg: 'requestSubscribeSystemMessage:fail require user interaction (only in touchend event)', errCode: 10005 };
        if (opts && opts.fail) opts.fail(err);
        return Promise.reject(err);
      }
      if (m.growth.subscribeFail) {
        call.rejected = true;
        const err = m.growth.subscribeFail;
        if (opts && opts.fail) opts.fail(err);
        return Promise.reject(err);
      }
      const state = m.growth.subscribeResult || 'accept';
      m.growth.subscribeSetting = Object.assign({}, m.growth.subscribeSetting, { SYS_MSG_TYPE_WHATS_NEW: state });
      const res = { errMsg: 'requestSubscribeSystemMessage:ok', SYS_MSG_TYPE_WHATS_NEW: state };
      if (opts && opts.success) opts.success(res);
      return Promise.resolve(res);
    },
    showToast(opts){ m.growth.toasts.push(opts || {}); },
    createPageManager(){
      const pm = {
        openlink: '', loads: 0, shows: 0, lastOpenlink: '', destroyed: 0, listeners: {},
        on(ev, cb){ this.listeners[ev] = cb; },
        load(opts){ this.loads++; this.lastOpenlink = (opts && opts.openlink) || ''; if (!this.openlink) this.openlink = this.lastOpenlink; return Promise.resolve(); },
        show(opts){ this.shows++; if (opts && opts.openlink) this.lastOpenlink = opts.openlink; return Promise.resolve(); },
        destroy(){ this.destroyed++; }
      };
      m.growth.pageManagers.push(pm);
      return pm;
    },
    getMenuButtonBoundingClientRect(){ return { left: innerWidth - 95, top: 50, right: innerWidth - 7, bottom: 82, width: 88, height: 32 }; },
    getStorageSync(k){ return m.storage.has(k) ? m.storage.get(k) : ''; },
    setStorageSync(k, v){ m.storage.set(k, v); },
    removeStorageSync(k){ m.storage.delete(k); },
    onTouchStart(cb){ m.touch.start = cb; }, onTouchMove(cb){ m.touch.move = cb; }, onTouchEnd(cb){ m.touch.end = cb; }, onTouchCancel(cb){ m.touch.cancel = cb; },
    onHide(cb){ m.life.hide = cb; }, onShow(cb){ m.life.show = cb; }, onWindowResize(cb){ m.life.resize = cb; },
    onAudioInterruptionBegin(cb){ m.life.audioBegin = cb; }, onAudioInterruptionEnd(cb){ m.life.audioEnd = cb; },
    createInnerAudioContext: makeAudio,
    vibrateShort(){ m.vibrates++; },
    setKeepScreenOn(){},
    showShareMenu(opts){ m.share.menu = opts; },
    onShareAppMessage(cb){ m.share.appMessage = cb; },
    onShareTimeline(cb){ m.share.timeline = cb; },
    getLaunchOptionsSync(){ return { query: window.__mockLaunchQuery }; },
    createBannerAd(opts){
      m.banner.created++;
      const ad = { opts, style: Object.assign({}, opts.style), listeners: {}, shown: 0, hidden: 0,
        onResize(cb){ this.listeners.resize = cb; }, onError(cb){ this.listeners.error = cb; }, onClose(cb){ this.listeners.close = cb; },
        show(){ m.banner.shown++; this.shown++; m.banner.ad = ad; setTimeout(() => { this.listeners.resize && this.listeners.resize({ width: 300, height: 100 }); }, 30); return Promise.resolve(); },
        hide(){ m.banner.hidden++; this.hidden++; }, destroy(){ m.banner.destroyed++; } };
      m.banner.ad = ad;
      return ad;
    },
    createInterstitialAd(opts){
      m.interstitial.created++;
      const ad = { opts, listeners: {}, onError(cb){ this.listeners.error = cb; }, onClose(cb){ this.listeners.close = cb; },
        show(){ m.interstitial.shown++; return Promise.resolve(); }, load(){ return Promise.resolve(); }, destroy(){} };
      m.interstitial.ad = ad;
      return ad;
    },
    createRewardedVideoAd(opts){
      m.rewarded.created++;
      const ad = { opts, listeners: {}, onClose(cb){ this.listeners.close = cb; }, onError(cb){ this.listeners.error = cb; },
        show(){ m.rewarded.shown++; return Promise.resolve(); }, load(){ return Promise.resolve(); }, destroy(){} };
      m.rewarded.ad = ad;
      return ad;
    }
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
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}/`;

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

const failures = [];
const consoleErrors = [];
function check(name, cond, detail = '') {
  if (cond) console.log(`  ✓ ${name}`);
  else {
    console.log(`  ✗ ${name} ${detail}`);
    failures.push(`${name} ${detail}`);
  }
}

const browser = await chromium.launch({
  headless: true,
  executablePath: findExecutable(),
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'],
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'zh-CN', hasTouch: true, isMobile: true });
const page = await context.newPage();
page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(`console: ${m.text()}`);
});

const shot = async (name) => {
  if (!shotsDir) return;
  await page.screenshot({ path: path.join(shotsDir, name) });
};

// 触摸辅助：设计坐标 720×1560 → 视口像素
const toPx = (el) => `(${el.x} + ${el.w || 0} / 2) / 720 * innerWidth`;
void toPx;

async function pointDown(id, dx, dy) {
  await page.evaluate(
    ([id, dx, dy]) => window.__mockTouch.down(id, (dx / 720) * innerWidth, (dy / 1560) * innerHeight),
    [id, dx, dy],
  );
}
async function pointUp(id, dx, dy) {
  await page.evaluate(
    ([id, dx, dy]) => window.__mockTouch.up(id, (dx / 720) * innerWidth, (dy / 1560) * innerHeight),
    [id, dx, dy],
  );
}
async function pointMove(id, dx, dy) {
  await page.evaluate(
    ([id, dx, dy]) => window.__mockTouch.move(id, (dx / 720) * innerWidth, (dy / 1560) * innerHeight),
    [id, dx, dy],
  );
}
async function tap(id, dx, dy) {
  await pointDown(id, dx, dy);
  await pointUp(id, dx, dy);
}
const rectCenter = (r) => [r.x + r.w / 2, r.y + r.h / 2];
async function tapRect(r, id = 1) {
  const [x, y] = rectCenter(r);
  await tap(id, x, y);
}
const getLayout = () => page.evaluate(() => window.__daodun.getLayout());
const getSnap = () => page.evaluate(() => window.__daodun.getSnapshot());
const getAd = () => page.evaluate(() => window.__daodun.getAdState());
const waitFn = (fn, arg, timeout = 8000) => page.waitForFunction(fn, arg, { timeout, polling: 20 });

try {
  await page.goto(baseUrl, { waitUntil: 'load' });
  await waitFn(() => !!window.__daodun && window.__daodun.getSnapshot().phase === 'menu', null, 10000);
  await page.waitForTimeout(250);

  console.log('— 启动与菜单');
  const info = await page.evaluate(() => window.__daodun.getPlatformInfo());
  check('平台信息：wechat / zh / 三个广告位已配置', info.platform === 'wechat' && info.locale === 'zh' && info.adsConfigured.banner && info.adsConfigured.interstitial && info.adsConfigured.rewarded, JSON.stringify(info));
  const canvasCount = await page.evaluate(() => window.__mock.canvases.length);
  check('屏幕主画布由 wx.createCanvas() 创建', canvasCount >= 1, `canvases=${canvasCount}`);
  check('默认难度 normal / 时长 30s', (await page.evaluate(() => [window.__daodun.getDifficulty(), window.__daodun.getDurationSec()].join(','))) === 'normal,30');
  let layout = await getLayout();
  check('布局安全区在设计坐标内且避开胶囊', layout.safe.y > (82 / 844) * 1560 && layout.safe.w > 300, JSON.stringify(layout.safe));
  await waitFn(() => window.__mock.banner.shown >= 1);
  check('菜单页显示 banner', (await page.evaluate(() => window.__mock.banner.created)) === 1);
  await page.waitForTimeout(120); // 等 mock banner onResize → 重新布局避让
  layout = await getLayout();
  const bannerRect = layout.avoid.find((a) => a.y + a.h >= layout.safe.y + layout.safe.h - 4);
  check('banner onResize 后布局避让已生效', !!bannerRect && layout.menu.start.y + layout.menu.start.h <= bannerRect.y + 0.01, JSON.stringify(bannerRect));
  await shot('01-menu-banner.png');

  // 背景音乐：首次触摸解锁 WebAudio BGM；菜单底部开关可切换并写入 daodun-dog.music
  check('首次触摸前未创建 WebAudioContext', (await page.evaluate(() => window.__mock.webAudio.created)) === 0);
  await tapRect(layout.menu.music); // 第一次触摸（音乐开关）
  let musicState = await page.evaluate(() => ({ m: window.__daodun.getMusicState(), stored: window.__mock.storage.get('daodun-dog.music'), wa: window.__mock.webAudio }));
  check('首次触摸后启动 WebAudio BGM（context=running、小节已调度、振荡器已创建）', musicState.m.unlocked === true && musicState.m.running === true && musicState.m.context === 'running' && musicState.m.bars > 0 && musicState.wa.created === 1 && musicState.wa.oscillators > 0, JSON.stringify(musicState));
  check('点音乐开关关闭 BGM 并写入 daodun-dog.music=0', musicState.m.enabled === false && musicState.stored === '0', JSON.stringify(musicState));
  await page.waitForTimeout(40);
  await tapRect(layout.menu.music);
  musicState = await page.evaluate(() => ({ m: window.__daodun.getMusicState(), stored: window.__mock.storage.get('daodun-dog.music') }));
  check('再点一次重新开启 BGM 并写入 daodun-dog.music=1', musicState.m.enabled === true && musicState.stored === '1', JSON.stringify(musicState));
  check('WebAudioContext 只创建一次', (await page.evaluate(() => window.__mock.webAudio.created)) === 1);

  // 1.0.5 免费增长小能力：菜单底部小按钮行（更新提醒 / 配乐 / 游戏圈入口）
  console.log('— 免费增长小能力：更新提醒 / 游戏圈入口');
  layout = await getLayout();
  check(
    '菜单底部小按钮行：更新提醒 / 配乐 / 游戏圈 三枚在安全区内、≥88 宽、互不重叠、不压开始与时长按钮',
    layout.menu.remindVisible === true && layout.menu.clubVisible === true && layout.menu.remind.w >= 88 && layout.menu.music.w >= 88 && layout.menu.club.w >= 88 && layout.menu.remind.x < layout.menu.music.x && layout.menu.music.x < layout.menu.club.x && layout.menu.remind.y >= layout.menu.timeButtons[0].y + layout.menu.timeH && layout.menu.remind.x >= layout.safe.x && layout.menu.club.x + layout.menu.club.w <= layout.safe.x + layout.safe.w + 0.01,
    JSON.stringify({ remind: layout.menu.remind, music: layout.menu.music, club: layout.menu.club }),
  );
  const growth0 = await page.evaluate(() => window.__daodun.getGrowthState());
  check('启动后：更新提醒可用且未订阅、游戏圈已配置、推荐组件已预加载', growth0.updateReminderSupported === true && growth0.updateReminderAccepted === false && growth0.clubAvailable === true && growth0.recommendSupported === true && growth0.recommendLoads === 1, JSON.stringify(growth0));
  const managers0 = await page.evaluate(() => window.__mockGrowth.managers());
  check('朋友推荐组件：启动时用官方 openlink 预加载（load）', managers0.length === 1 && managers0[0].loads === 1 && managers0[0].openlink === 'TWFRCqV5WeM2AkMXhKwJ03MhfPOieJfAsvXKUbWvQFQtLyyA5etMPabBehga950uzfZcH3Vi3QeEh41xRGEVFw', JSON.stringify(managers0));
  // 「更新提醒」订阅接口只能在 wx.onTouchEnd 回调里调用（微信「点击行为限制」）：
  // 按下只记触点，抬手（wx.onTouchEnd）才调起；mock 里非 touchend 调用会直接 fail（同真机）。
  {
    const [rx, ry] = rectCenter(layout.menu.remind);
    await page.evaluate(() => { window.__mock.growth.subscribeResult = 'reject'; });
    await pointDown(31, rx, ry);
    await page.waitForTimeout(40);
    const downState = await page.evaluate(() => ({ calls: window.__mock.growth.subscribeCalls.length, st: window.__daodun.getGrowthState() }));
    check('点「更新提醒」：按下时未调用受限接口（不在 onTouchStart 里调 requestSubscribeSystemMessage）', downState.calls === 0 && downState.st.updateReminderAccepted === false, JSON.stringify(downState));
    await pointUp(31, rx, ry);
    await waitFn(() => window.__daodun.getGrowthState().lastReminderResult === 'reject');
    const rej = await page.evaluate(() => ({ g: window.__daodun.getGrowthState(), calls: window.__mock.growth.subscribeCalls, toasts: window.__mock.growth.toasts }));
    check('抬手在 wx.onTouchEnd 回调里调起订阅；用户拒绝 → 提示「已取消订阅」且不算已订阅', rej.calls.length === 1 && rej.calls[0].phase === 'end' && rej.calls[0].msgTypeList.length === 1 && rej.calls[0].msgTypeList[0] === 'SYS_MSG_TYPE_WHATS_NEW' && rej.g.updateReminderAccepted === false && rej.g.lastReminderResult === 'reject' && rej.toasts.some((x) => x.title === '已取消订阅'), JSON.stringify(rej));
    // fail 回调（例如主开关关闭 20004 / 无法展示 UI 10005）：不再静默无反应，提示失败
    await page.evaluate(() => { window.__mock.growth.subscribeFail = { errCode: 20004, errMsg: 'requestSubscribeSystemMessage:fail The main switch is switched off' }; });
    await tapRect(layout.menu.remind, 31);
    await waitFn(() => window.__daodun.getGrowthState().lastReminderResult === 'error');
    const failed = await page.evaluate(() => ({ g: window.__daodun.getGrowthState(), calls: window.__mock.growth.subscribeCalls, toasts: window.__mock.growth.toasts }));
    check('订阅接口 fail（如 20004 主开关关闭）→ 提示「订阅失败，请稍后再试」且不算已订阅', failed.calls.length === 2 && failed.calls[1].phase === 'end' && failed.g.updateReminderAccepted === false && failed.g.lastReminderResult === 'error' && failed.toasts.some((x) => x.title === '订阅失败，请稍后再试'), JSON.stringify(failed));
    await page.evaluate(() => { window.__mock.growth.subscribeFail = null; window.__mock.growth.subscribeResult = 'accept'; });
    await tapRect(layout.menu.remind, 31);
    await waitFn(() => window.__daodun.getGrowthState().updateReminderAccepted === true);
    const growth1 = await page.evaluate(() => ({ g: window.__daodun.getGrowthState(), calls: window.__mock.growth.subscribeCalls, toasts: window.__mock.growth.toasts }));
    check('再点「更新提醒」：touchend 里调起长期订阅（msgTypeList=[SYS_MSG_TYPE_WHATS_NEW]）并显示已订阅', growth1.calls.length === 3 && growth1.calls[2].phase === 'end' && growth1.calls[2].msgTypeList.length === 1 && growth1.calls[2].msgTypeList[0] === 'SYS_MSG_TYPE_WHATS_NEW' && growth1.g.updateReminderAccepted === true && growth1.g.lastReminderResult === 'accept' && growth1.toasts.some((x) => x.title === '已开启更新提醒'), JSON.stringify(growth1));
  }
  await shot('01b-menu-remind-subscribed.png');
  await tapRect(layout.menu.club, 32);
  await waitFn(() => window.__mock.growth.pageManagers.some((pm) => pm.shows >= 1));
  const managers1 = await page.evaluate(() => window.__mockGrowth.managers());
  check('点「游戏圈」用配置的 openlink 拉起游戏圈页面', managers1.length === 2 && managers1[1].shows === 1 && managers1[1].openlink === 'e2e-club-openlink', JSON.stringify(managers1));

  // 难度/时长选择
  await tapRect(layout.menu.diffButtons[2]); // hard
  await tapRect(layout.menu.timeButtons[1]); // 60s
  check('点击难度/时长按钮更新当前选择', (await page.evaluate(() => [window.__daodun.getDifficulty(), window.__daodun.getDurationSec()].join(','))) === 'hard,60');
  let stored = await page.evaluate(() => [window.__mock.storage.get('daodun-dog.difficulty'), window.__mock.storage.get('daodun-dog.duration')]);
  check('偏好写入 wx storage（与主项目同键）', stored[0] === 'hard' && stored[1] === '60', JSON.stringify(stored));
  await tapRect(layout.menu.diffButtons[1]); // normal
  await tapRect(layout.menu.timeButtons[0]); // 30s
  check('切回普通 / 30 秒', (await page.evaluate(() => [window.__daodun.getDifficulty(), window.__daodun.getDurationSec()].join(','))) === 'normal,30');

  // 开始 → 倒计时 → 对局
  console.log('— 开始对局 / 暂停恢复');
  await tapRect(layout.menu.start);
  check('点击开始进入倒计时', (await getSnap()).phase === 'countdown');
  check('开局隐藏 banner', (await getAd()).bannerShowing === false);
  // 开局倒计时中切后台自动暂停 → 回前台停在暂停页 → 点「继续」走 1.5s 准备倒计时 → 引擎倒计时从冻结处继续（数字不错位）
  await page.waitForTimeout(200);
  const cdBeforeHide = await getSnap();
  await page.evaluate(() => window.__mockLife.hide());
  await page.waitForTimeout(60);
  check('开局倒计时中切后台自动暂停', await page.evaluate(() => window.__daodun.isPaused()));
  await page.evaluate(() => window.__mockLife.show());
  await page.waitForTimeout(100);
  layout = await getLayout();
  await tapRect(layout.pause.resume, 17);
  await waitFn(() => window.__daodun.isPaused() === false, null, 4000);
  const cdAfterResume = await getSnap();
  check(
    '开局倒计时暂停→继续：准备倒计时结束后引擎倒计时从冻结处继续（phaseTime 不回跳/不错位）',
    cdAfterResume.phase === 'countdown' && cdAfterResume.phaseTime >= cdBeforeHide.phaseTime - 0.001 && cdAfterResume.phaseTime < cdBeforeHide.phaseTime + 0.6,
    JSON.stringify({ before: cdBeforeHide.phaseTime, after: cdAfterResume.phaseTime, phase: cdAfterResume.phase }),
  );
  await waitFn(() => window.__daodun.getSnapshot().phase === 'playing', null, 5000);
  check('倒计时结束进入对局，时长 30s', Math.abs((await getSnap()).duration - 30) < 0.01);
  layout = await getLayout();
  check(
    '经典模式两键位于屏幕左右 1/4 中心（25% / 75% = 180 / 540，同高、≥ 88、在安全区内）',
    Math.abs(layout.gameplay.strike.x - 180) < 0.5 && Math.abs(layout.gameplay.block.x - 540) < 0.5 && Math.abs(layout.gameplay.strike.y - layout.gameplay.block.y) < 0.01 && layout.gameplay.strike.r * 2 >= 88 && layout.gameplay.strike.x - layout.gameplay.strike.r >= layout.safe.x && layout.gameplay.block.x + layout.gameplay.block.r <= layout.safe.x + layout.safe.w + 0.01,
    JSON.stringify({ strike: layout.gameplay.strike, block: layout.gameplay.block, safe: layout.safe }),
  );
  await shot('02-gameplay-start.png');
  await page.waitForTimeout(200);

  // 生命周期暂停 / 恢复
  await page.evaluate(() => window.__mockLife.hide());
  await page.waitForTimeout(60);
  check('onHide 自动暂停', await page.evaluate(() => window.__daodun.isPaused()));
  check('onHide 同步挂起 WebAudio BGM', (await page.evaluate(() => window.__mock.webAudio.suspends)) >= 1);
  const elapsedAtHide = (await getSnap()).elapsed;
  await page.waitForTimeout(150);
  await page.evaluate(() => window.__mockLife.show());
  await page.waitForTimeout(120);
  check('onShow 后保持暂停等待点击恢复', (await page.evaluate(() => window.__daodun.isPaused())) === true);
  const elapsedWhilePaused = (await getSnap()).elapsed;
  check('暂停期间对局时间冻结', Math.abs(elapsedWhilePaused - elapsedAtHide) < 0.05, `${elapsedAtHide} -> ${elapsedWhilePaused}`);
  layout = await getLayout();
  check('暂停遮罩布局：继续 / 重新开始 / 回主菜单 三按钮均 ≥ 88', layout.pause.resume.h >= 88 && layout.pause.restart.h >= 88 && layout.pause.home.h >= 88);
  await tap(9, 360, 300); // 点击遮罩空白处不再恢复（避免误触）
  await page.waitForTimeout(80);
  check('暂停遮罩只认明确按钮：点空白处不恢复', (await page.evaluate(() => window.__daodun.isPaused())) === true);
  await tapRect(layout.pause.resume, 10);
  check('点「继续」进入 1.5s 准备倒计时（期间仍冻结）', (await page.evaluate(() => window.__daodun.isPaused())) === true && (await page.evaluate(() => window.__daodun.getResumeCountdown())) > 0);
  const elapsedAtResumeReq = (await getSnap()).elapsed;
  await page.waitForTimeout(200);
  const duringResume = await page.evaluate(() => ({ paused: window.__daodun.isPaused(), cd: window.__daodun.getResumeCountdown(), elapsed: window.__daodun.getSnapshot().elapsed }));
  check('准备倒计时期间对局仍冻结', duringResume.paused === true && Math.abs(duringResume.elapsed - elapsedAtResumeReq) < 0.05, JSON.stringify(duringResume));
  await waitFn(() => window.__daodun.isPaused() === false, null, 4000);
  check('准备倒计时结束自动恢复对局', (await getSnap()).phase === 'playing' && (await page.evaluate(() => window.__daodun.getResumeCountdown())) === 0);
  const resumed = await page.evaluate(() => ({ resumes: window.__mock.webAudio.resumes, m: window.__daodun.getMusicState() }));
  check('恢复对局后 WebAudio BGM 恢复运行（context=running）', resumed.resumes >= 1 && resumed.m.context === 'running', JSON.stringify(resumed));
  await page.waitForTimeout(150);
  check('恢复后对局继续推进（elapsed 增长）', (await getSnap()).elapsed > elapsedAtResumeReq + 0.05);

  // 对局 HUD 暂停按钮（经典模式）：点击暂停 → 冻结 → 继续；再暂停 → 重新开始 / 回主菜单
  layout = await getLayout();
  check('对局 HUD 暂停按钮热区 ≥ 88 且在安全区内', layout.gameplay.pause.w >= 88 && layout.gameplay.pause.h >= 88 && layout.gameplay.pause.x >= layout.safe.x && layout.gameplay.pause.x + layout.gameplay.pause.w <= layout.safe.x + layout.safe.w + 0.01);
  await shot('02b-gameplay-pause-button.png');
  await tapRect(layout.gameplay.pause, 11);
  check('点击对局暂停按钮暂停对局', await page.evaluate(() => window.__daodun.isPaused()));
  const frozenA = await getSnap();
  await page.waitForTimeout(1100);
  const frozenB = await getSnap();
  check('暂停期间计时/出招完全冻结（等 1.1s 快照不变）', frozenA.elapsed === frozenB.elapsed && frozenA.remaining === frozenB.remaining && frozenA.enemy.state === frozenB.enemy.state && frozenA.phase === 'playing', JSON.stringify({ a: [frozenA.elapsed, frozenA.remaining, frozenA.enemy.state], b: [frozenB.elapsed, frozenB.remaining, frozenB.enemy.state] }));
  await shot('02c-classic-pause-menu.png');
  await tapRect(layout.pause.resume, 12);
  await waitFn(() => window.__daodun.isPaused() === false, null, 4000);
  await waitFn((e) => window.__daodun.getSnapshot().elapsed > e, frozenB.elapsed, 2000);
  check('暂停后点「继续」经准备倒计时恢复对局', (await getSnap()).phase === 'playing' && (await getSnap()).elapsed > frozenB.elapsed);
  // 重新开始
  layout = await getLayout();
  await tapRect(layout.gameplay.pause, 13);
  await tapRect(layout.pause.restart, 14);
  check('暂停页「重新开始」重开倒计时', (await getSnap()).phase === 'countdown' && (await page.evaluate(() => window.__daodun.isPaused())) === false);
  await waitFn(() => window.__daodun.getSnapshot().phase === 'playing', null, 5000);
  // 回主菜单
  layout = await getLayout();
  await tapRect(layout.gameplay.pause, 15);
  await tapRect(layout.pause.home, 16);
  await waitFn(() => window.__daodun.getSnapshot().phase === 'menu');
  check('暂停页「回主菜单」回到菜单页并重置', (await getSnap()).phase === 'menu' && (await page.evaluate(() => window.__daodun.isPaused())) === false);
  const afterPauseHome = await page.evaluate(() => window.__mock.audioSrcPlays.slice(-2));
  check(
    '暂停页「回主菜单」后音效已恢复（环境声重启 + 点击音，不再静音）',
    afterPauseHome.includes('assets/audio/ambient.mp3') && afterPauseHome[afterPauseHome.length - 1] === 'assets/audio/click.mp3',
    JSON.stringify(afterPauseHome),
  );

  // 返回菜单（调试入口）→ 用固定时间线跑格挡/抢攻/失败/复活
  await page.evaluate(() => window.__daodun.goHome());
  await waitFn(() => window.__daodun.getSnapshot().phase === 'menu');
  layout = await getLayout();
  check('返回菜单后引擎重置', (await getSnap()).score.blocks === 0);

  // 通过好友分享 query 启动的等价路径：此处直接验证调试入口固定时间线
  console.log('— 固定时间线：格挡 / 抢攻 / 失败 / 激励复活');
  await page.evaluate(() =>
    window.__daodun.debugPlay([
      { type: 'thrust', startAt: 0.5 },
      { type: 'chop', startAt: 1.5 },
      { type: 'thrust', startAt: 3.0 },
      { type: 'chop', startAt: 4.8 },
    ]),
  );
  await waitFn(() => window.__daodun.getSnapshot().phase === 'playing', null, 5000);

  // 1) 格挡第一下刺击：按住不放验证新规则「点按触发一次举盾动作，按住不持续」
  await waitFn(() => {
    const s = window.__daodun.getSnapshot();
    return s.enemy.state === 'windup' && s.enemy.attack === 'thrust';
  });
  layout = await getLayout();
  await shot('03-gameplay-thrust-windup.png');
  // 等刺击前摇走到 0.28–0.6 再点按（判定全量：点下盾后整段动作都算格挡；取中段时机避免截图耗时抖动）
  await waitFn(() => {
    const s = window.__daodun.getSnapshot();
    if (s.phase !== 'playing' || s.enemy.state !== 'windup' || s.enemy.attack !== 'thrust') return false;
    const progress = (s.elapsed - s.enemy.stateStart) / Math.max(0.001, s.enemy.hitAt - s.enemy.stateStart);
    return progress > 0.28 && progress < 0.6;
  });
  await pointDown(2, layout.gameplay.block.x, layout.gameplay.block.y);
  await waitFn(() => window.__daodun.getSnapshot().score.blocks === 1, null, 3000);
  check('点按举盾格挡刺击成功', true);
  // 按住不放：一次举盾动作结束后 player 回到 idle 且不再 blocking（不会持续举盾）
  await waitFn(() => {
    const s = window.__daodun.getSnapshot();
    return s.player.mode === 'idle' && !s.player.blocking && s.player.shield === null;
  }, null, 2000);
  check('按住不放只触发一次举盾（动作结束即收盾）', true);
  await pointUp(2, layout.gameplay.block.x, layout.gameplay.block.y);

  // 2) 竖劈前摇时出刀抢攻
  await waitFn(() => {
    const s = window.__daodun.getSnapshot();
    return s.enemy.state === 'windup' && s.enemy.attack === 'chop';
  });
  await shot('04-gameplay-chop-windup.png');
  await tap(3, layout.gameplay.strike.x, layout.gameplay.strike.y);
  await waitFn(() => window.__daodun.getSnapshot().score.counters === 1, null, 3000);
  check('竖劈前摇点按出刀抢攻成功', true);

  // 3) 不回应第三下刺击 → 失败
  await waitFn(() => window.__daodun.getSnapshot().phase === 'result', null, 6000);
  await waitFn(() => window.__daodun.getAdState().reviveAvailable === true, null, 4000);
  await page.waitForTimeout(400);
  let adState = await getAd();
  check('失败结算显示激励复活入口', adState.reviveAvailable === true && adState.revivedThisRound === false, JSON.stringify(adState));
  const defeatPlays = await page.evaluate(() => window.__mock.audioSrcPlays.slice());
  check(
    '被击败后播放「我的刀盾」音频（每次击败播一次，播的是包内 mp3）',
    defeatPlays.filter((src) => src === 'assets/audio/defeat_my_shield.mp3').length === 1,
    JSON.stringify(defeatPlays),
  );
  const growthDefeat = await page.evaluate(() => window.__daodun.getGrowthState());
  check('首次失败结算（非胜利、非新纪录）不拉起朋友推荐组件', growthDefeat.recommendPending === false && growthDefeat.recommendShownThisRound === false && growthDefeat.recommendShows === 0, JSON.stringify(growthDefeat));
  const storedBest = await page.evaluate(() => JSON.parse(window.__mock.storage.get('daodun-dog.best.v3') || '{}'));
  const rec = storedBest['normal-30s'];
  // 被抢攻后踉跄缩短（200ms）并尽快接下一招，第三招刺击命中提前到约 2.7s
  check('最佳记录写入 wx storage（normal-30s：格挡1/抢攻1）', !!rec && rec.blocks === 1 && rec.counters === 1 && rec.score === 2 && rec.victory === false && rec.survivedMs > 2000, JSON.stringify(rec));
  await shot('05-result-defeat-revive.png');
  await waitFn(() => window.__mock.banner.shown >= 2);
  check('结算页再次显示 banner', (await getAd()).bannerShowing === true);
  await page.waitForTimeout(150); // 等 mock banner onResize 后布局稳定

  // 4) 点复活 → mock 激励视频未看完 → 提示并保持结算页
  layout = await getLayout();
  await tapRect(layout.result.revive, 4);
  await waitFn(() => window.__mock.rewarded.shown >= 1);
  check('请求激励视频（单局一次）', (await page.evaluate(() => window.__mock.rewarded.created)) === 1);
  await page.evaluate(() => window.__mockAds.closeRewarded(false));
  await waitFn(() => window.__daodun.getAdState().reviveLoading === false && !!window.__daodun.getAdState().reviveNote);
  adState = await getAd();
  check('未看完视频不发奖：保持失败结算并提示', adState.reviveAvailable === true && adState.revivedThisRound === false && (await getSnap()).phase === 'result' && adState.reviveNote === '看完完整视频才能复活哦', JSON.stringify(adState));
  await shot('06-result-revive-failed-note.png');

  // 5) 再点复活 → 完整观看 → 复活成功
  await page.waitForTimeout(150);
  layout = await getLayout();
  await tapRect(layout.result.revive, 5);
  await waitFn(() => window.__mock.rewarded.shown >= 2);
  const elapsedBeforeRevive = (await getSnap()).survivedMs;
  await page.evaluate(() => window.__mockAds.closeRewarded(true));
  await waitFn(() => window.__daodun.getSnapshot().phase === 'playing' && window.__daodun.getAdState().revivedThisRound === true, null, 3000);
  const snapAfterRevive = await getSnap();
  check('完整观看后复活成功并保留得分', snapAfterRevive.score.blocks === 1 && snapAfterRevive.score.counters === 1 && snapAfterRevive.survivedMs >= elapsedBeforeRevive - 50, JSON.stringify({ elapsedBeforeRevive, snap: snapAfterRevive }));
  adState = await getAd();
  check('复活后隐藏复活入口（单局一次）', adState.reviveAvailable === false, JSON.stringify(adState));

  // 6) 复活后第四招竖劈不回应 → 再次失败 → 本轮不可再复活
  await waitFn(() => window.__daodun.getSnapshot().phase === 'result', null, 6000);
  await page.waitForTimeout(1400);
  adState = await getAd();
  check('同一局第二次失败不再提供复活', adState.reviveAvailable === false && adState.revivedThisRound === true, JSON.stringify(adState));
  const defeatPlays2 = await page.evaluate(() => window.__mock.audioSrcPlays.slice());
  check(
    '再次被击败又播一次「我的刀盾」音频',
    defeatPlays2.filter((src) => src === 'assets/audio/defeat_my_shield.mp3').length === 2,
    JSON.stringify(defeatPlays2),
  );
  layout = await getLayout();
  await tapRect(layout.result.revive, 6); // 按钮未显示：点击不应触发广告
  await page.waitForTimeout(80);
  check('复活按钮隐藏时点击不触发激励视频', (await page.evaluate(() => window.__mock.rewarded.shown)) === 2);

  // 7) 再来一局 → 返回主菜单
  console.log('— 再来一局 / 返回主菜单 / 分享');
  await tapRect(layout.result.retry, 7);
  check('点击再来一局重新倒计时', (await getSnap()).phase === 'countdown');
  check('新一局重置复活次数', (await getAd()).revivedThisRound === false);
  await waitFn(() => window.__daodun.getSnapshot().phase === 'playing', null, 5000);
  await page.evaluate(() => window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.15 }]));
  await waitFn(() => window.__daodun.getSnapshot().phase === 'result', null, 6000);
  await waitFn(() => window.__daodun.getAdState().reviveAvailable === true, null, 4000);
  await page.waitForTimeout(150);
  layout = await getLayout();
  await tapRect(layout.result.home, 8);
  check('点击主菜单返回菜单页', (await getSnap()).phase === 'menu');
  await waitFn(() => window.__daodun.getAdState().bannerShowing === true);

  // 分享
  const share = await page.evaluate(() => {
    const menu = window.__mock.share.menu;
    return { menus: menu && menu.menus, app: window.__mockShare.appMessage(), timeline: window.__mockShare.timeline() };
  });
  check('showShareMenu 开启好友+朋友圈', Array.isArray(share.menus) && share.menus.includes('shareAppMessage') && share.menus.includes('shareTimeline'), JSON.stringify(share.menus));
  check('转发给朋友：标题/封面/query 正确', share.app && share.app.title === '刀盾狗 · 暗夜拼刀 — 看招拆招，一刀即败' && share.app.imageUrl === 'share/cover-share.png' && share.app.query === 'from=share&difficulty=normal&duration=30', JSON.stringify(share.app));
  check('分享到朋友圈：标题/query 正确', share.timeline && share.timeline.query === 'from=timeline&difficulty=normal&duration=30' && !!share.timeline.title, JSON.stringify(share.timeline));

  // 插屏策略（复用主项目：每 2 局一次且间隔 ≥30s）：3 次结算中第 2 局触发 1 次，第 3 局因间隔不足被节流
  const site = await page.evaluate(() => ({
    completedRounds: window.__daodun.getAdState().completedRounds,
    interstitialCreated: window.__mock.interstitial.created,
    interstitialShown: window.__mock.interstitial.shown,
    interstitialUnit: window.__mock.interstitial.ad && window.__mock.interstitial.ad.opts && window.__mock.interstitial.ad.opts.adUnitId,
  }));
  check('插屏频率策略生效（第 2 局展示 1 次，第 3 局 30s 内不再展示）', site.completedRounds === 3 && site.interstitialShown === 1 && site.interstitialUnit === 'e2e-interstitial-unit', JSON.stringify(site));

  // 音频 / 震动
  const fx = await page.evaluate(() => ({ audioPlays: window.__mock.audioPlays, vibrates: window.__mock.vibrates }));
  check('音频池与震动被触发', fx.audioPlays > 0 && fx.vibrates > 0, JSON.stringify(fx));

  // 存储中的最佳记录最终值（normal-30s 仍为第一次成绩或刷新）
  const finalBest = await page.evaluate(() => JSON.parse(window.__mock.storage.get('daodun-dog.best.v3') || '{}'));
  check('最佳记录分桶保存在 wx storage', !!finalBest['normal-30s'] && finalBest['normal-30s'].blocks === 1 && finalBest['normal-30s'].counters === 1, JSON.stringify(finalBest));

  // ---------------------------------------------------------------- 剑斗 SWORDPLAY
  console.log('— 剑斗 SWORDPLAY：模式切换 / 滑动化解 / 硬直攻击 / 结算');
  layout = await getLayout();
  await tapRect(layout.menu.modeButtons[2], 21); // 剑斗
  check('点击模式按钮切换剑斗并写入 daodun-dog.mode', (await page.evaluate(() => [window.__daodun.getMode(), window.__mock.storage.get('daodun-dog.mode')].join(','))) === 'swordplay,swordplay');
  await tapRect(layout.menu.modeButtons[1], 22); // 狂暴
  check('模式可切到狂暴并持久化', (await page.evaluate(() => [window.__daodun.getMode(), window.__mock.storage.get('daodun-dog.mode')].join(','))) === 'frenzy,frenzy');
  // 狂暴模式：同样显示难度+时长，默认沿用普通+30s（切模式保留当前选择）
  check('切到狂暴保留当前选择（普通 + 30s）', (await page.evaluate(() => [window.__daodun.getDifficulty(), window.__daodun.getDurationSec()].join(','))) === 'normal,30');
  await tapRect(layout.menu.start, 25);
  await waitFn(() => window.__daodun.getSnapshot().phase === 'playing', null, 5000);
  const frenzySnap = await getSnap();
  check('狂暴模式 30 秒开局：duration=30s、无剑斗字段', Math.abs(frenzySnap.duration - 30) < 0.01 && !frenzySnap.swordplay, JSON.stringify({ duration: frenzySnap.duration, hasSwordplay: !!frenzySnap.swordplay }));
  check('狂暴 30s 时间线按所选时长铺排（末招命中 < 30s）', frenzySnap.elapsed < 30 && (await page.evaluate(() => window.__daodun.getTimeline().length)) > 5, JSON.stringify({ len: await page.evaluate(() => window.__daodun.getTimeline().length) }));
  await shot('09b-frenzy-start.png');
  await page.evaluate(() => window.__daodun.goHome());
  await waitFn(() => window.__daodun.getSnapshot().phase === 'menu');
  await waitFn(() => window.__daodun.getAdState().bannerShowing === true);
  await page.waitForTimeout(160); // 等 banner onResize 后布局避让稳定
  layout = await getLayout();
  // 狂暴菜单可切换难度 / 时长（旧版狂暴隐藏了时长行）
  await tapRect(layout.menu.diffButtons[2], 26); // hard
  await tapRect(layout.menu.timeButtons[1], 27); // 60s
  check('狂暴菜单可切换难度/时长（困难 / 60s）', (await page.evaluate(() => [window.__daodun.getDifficulty(), window.__daodun.getDurationSec()].join(','))) === 'hard,60');
  await tapRect(layout.menu.start, 28);
  await waitFn(() => window.__daodun.getSnapshot().phase === 'playing', null, 5000);
  const frenzy60 = await getSnap();
  check('狂暴 60 秒开局：duration=60s（不再固定 120s）', Math.abs(frenzy60.duration - 60) < 0.01, JSON.stringify({ duration: frenzy60.duration }));
  await page.evaluate(() => window.__daodun.goHome());
  await waitFn(() => window.__daodun.getSnapshot().phase === 'menu');
  await waitFn(() => window.__daodun.getAdState().bannerShowing === true);
  await page.waitForTimeout(160);
  layout = await getLayout();
  await tapRect(layout.menu.modeButtons[2], 23); // 回到剑斗
  check('回到剑斗模式', (await page.evaluate(() => window.__daodun.getMode())) === 'swordplay');
  check('切到剑斗保留当前选择（困难 / 60s）', (await page.evaluate(() => [window.__daodun.getDifficulty(), window.__daodun.getDurationSec()].join(','))) === 'hard,60');
  await shot('10-menu-swordplay.png');
  // 剑斗菜单同样可切换难度 / 第二行（BOSS 血量档，内部按 30/60/120/300s 档存取）
  await tapRect(layout.menu.diffButtons[1], 29); // normal
  await tapRect(layout.menu.timeButtons[0], 30); // 30s 档 = 10 血
  check('剑斗菜单可切换难度/血量档（普通 / 10 血档）', (await page.evaluate(() => [window.__daodun.getDifficulty(), window.__daodun.getDurationSec()].join(','))) === 'normal,30');
  // 四档时长 ↔ BOSS 血量 10 / 20 / 40 / 100（经典/狂暴 BOSS 血量恒基准 10、roundDurationMs 仍为限时）
  const hpTiers = [];
  for (let i = 0; i < 4; i++) {
    await tapRect(layout.menu.timeButtons[i], 40 + i);
    hpTiers.push(await page.evaluate(() => [window.__daodun.getDurationSec(), window.__daodun.config.swordplay.enemyHp, window.__daodun.config.swordplay.maxHearts].join('/')));
  }
  check('剑斗四档血量：30s→10 / 60s→20 / 120s→40 / 300s→100（刀盾狗固定 3 心）', hpTiers.join(',') === '30/10/3,60/20/3,120/40/3,300/100/3', hpTiers.join(','));
  await page.evaluate(() => window.__daodun.selectMode('classic'));
  check('经典模式 BOSS 血量不随档位变（恒 10）且仍限时', (await page.evaluate(() => { const c = window.__daodun.config; return [window.__daodun.getDurationSec(), c.swordplay.enemyHp, c.roundDurationMs].join('/'); })) === '300/10/300000');
  await page.evaluate(() => window.__daodun.selectMode('swordplay'));
  await tapRect(layout.menu.timeButtons[0], 44); // 回到 30s 档（10 血）
  check('切回剑斗 30s 档 = 10 血', (await page.evaluate(() => [window.__daodun.getMode(), window.__daodun.getDurationSec(), window.__daodun.config.swordplay.enemyHp].join(','))) === 'swordplay,30,10');
  await tapRect(layout.menu.start, 24);
  await waitFn(() => window.__daodun.getSnapshot().phase === 'playing', null, 5000);
  let swordSnap = await getSnap();
  layout = await getLayout();
  check('剑斗模式两键同样在左右 1/4 中心（180 / 540）', Math.abs(layout.gameplay.strike.x - 180) < 0.5 && Math.abs(layout.gameplay.block.x - 540) < 0.5, JSON.stringify({ strike: layout.gameplay.strike.x, block: layout.gameplay.block.x }));
  check(
    '剑斗开局：敌人 10 血 / 玩家 3 心 / 不计时（duration=0、remaining=0，无倒计时）',
    !!swordSnap.swordplay && swordSnap.swordplay.enemyHp === 10 && swordSnap.swordplay.enemyMaxHp === 10 && swordSnap.swordplay.hearts === 3 && swordSnap.swordplay.maxHearts === 3 && swordSnap.duration === 0 && swordSnap.remaining === 0,
    JSON.stringify({ sw: swordSnap.swordplay, duration: swordSnap.duration, remaining: swordSnap.remaining }),
  );
  check('剑斗难度实际生效（普通：前摇 560ms 窗口 180/420 / 硬直 450ms）', (await page.evaluate(() => { const c = window.__daodun.config.swordplay; return [c.windupMs, c.perfectWindowMs, c.blockWindowMs, c.staggerMs].join(','); })) === '560,180,420,450');
  // 切到地狱难度时剑斗节奏/窗口收紧（验证难度对剑斗生效）
  await page.evaluate(() => { window.__daodun.selectDifficulty('hell'); });
  check('剑斗地狱难度：前摇 280 / 精准窗口 90 / 硬直 225', (await page.evaluate(() => { const c = window.__daodun.config.swordplay; return [c.windupMs, c.perfectWindowMs, c.blockWindowMs, c.staggerMs].join(','); })) === '280,90,210,225');
  await page.evaluate(() => { window.__daodun.selectDifficulty('normal'); });
  check('剑斗切回普通难度：前摇 560 / 精准窗口 180', (await page.evaluate(() => { const c = window.__daodun.config.swordplay; return [c.windupMs, c.perfectWindowMs].join(','); })) === '560,180');
  const SWORD_DIR_VEC = { up: [0, -90], upRight: [70, -70], right: [90, 0], downRight: [70, 70], down: [0, 90], downLeft: [-70, 70], left: [-90, 0], upLeft: [-70, -70] };
  const SWORD_BLADE = new Set(['chop', 'diagLeft', 'diagRight']);
  const dirToAttack = { up: 'chop', upLeft: 'diagLeft', upRight: 'diagRight', right: 'thrust', downLeft: 'sweepLeft', downRight: 'sweepRight' };
  const attackToDir = Object.fromEntries(Object.entries(dirToAttack).map(([d, a]) => [a, d]));
  /** 等到敌人出招进入精准窗口（剩余 ≤140ms），用真实触摸从正确一侧朝箭头方向拖动化解。 */
  let swordCueShotTaken = false;
  async function swordParry(id, shotName) {
    await waitFn(() => {
      const s = window.__daodun.getSnapshot();
      return s.phase === 'playing' && s.enemy.state === 'windup' && s.enemy.attack && s.enemy.hitAt - s.elapsed <= 0.14 && s.enemy.hitAt - s.elapsed >= 0;
    }, null, 6000);
    if (shotName && !swordCueShotTaken) {
      swordCueShotTaken = true;
      await shot(shotName);
    }
    const attack = await page.evaluate(() => window.__daodun.getSnapshot().enemy.attack);
    const dir = attackToDir[attack];
    const blade = SWORD_BLADE.has(attack);
    const [ox, oy] = SWORD_DIR_VEC[dir];
    const sx = blade ? 180 : 540;
    const sy = 1000;
    await pointDown(id, sx, sy);
    await pointMove(id, sx + ox, sy + oy);
    await pointUp(id, sx + ox, sy + oy);
    return attack;
  }
  // 剑斗对局暂停：点右上暂停按钮不触发滑动化解/挥空（暂停时拖动无效），状态冻结，继续后从原处接上
  layout = await getLayout();
  await tapRect(layout.gameplay.pause, 45);
  check('剑斗对局点击暂停按钮暂停（未触发滑动/失误）', (await page.evaluate(() => window.__daodun.isPaused())) === true && (await getSnap()).swordplay.parries === 0 && (await getSnap()).swordplay.hearts === 3 && (await getSnap()).swordplay.blocks === 0, JSON.stringify((await getSnap()).swordplay));
  const swordFrozenA = await getSnap();
  // 暂停中在遮罩空白区做一次滑动：不应生效（不化解、不掉心），也不应误触遮罩按钮
  await pointDown(46, 180, 400);
  await pointMove(46, 180 + 90, 400);
  await pointUp(46, 180 + 90, 400);
  await page.waitForTimeout(700);
  const swordFrozenB = await getSnap();
  check('剑斗暂停期间出招/硬直计时冻结、滑动无效', swordFrozenA.elapsed === swordFrozenB.elapsed && swordFrozenA.enemy.state === swordFrozenB.enemy.state && swordFrozenB.swordplay.parries === 0 && swordFrozenB.swordplay.hearts === 3, JSON.stringify({ a: [swordFrozenA.elapsed, swordFrozenA.enemy.state], b: [swordFrozenB.elapsed, swordFrozenB.enemy.state, swordFrozenB.swordplay] }));
  await shot('10c-swordplay-pause-menu.png');
  await tapRect(layout.pause.resume, 47);
  // 准备倒计时（1.5s）期间输入冻结：此时滑动/点按攻击都不入队，恢复后不会白得化解/攻击
  await pointDown(48, 180, 1000);
  await pointMove(48, 180 + 90, 1000);
  await pointUp(48, 180 + 90, 1000);
  await tap(49, layout.gameplay.strike.x, layout.gameplay.strike.y);
  await tap(50, layout.gameplay.block.x, layout.gameplay.block.y);
  await waitFn(() => window.__daodun.isPaused() === false, null, 4000);
  const afterSwordResume = await getSnap();
  check(
    '剑斗点「继续」经准备倒计时恢复，状态不丢（仍 10 血 / 3 心）；准备倒计时期间滑动/点按输入已冻结',
    afterSwordResume.phase === 'playing' && afterSwordResume.swordplay.enemyHp === 10 && afterSwordResume.swordplay.hearts === 3 && afterSwordResume.swordplay.parries === 0 && afterSwordResume.swordplay.strikes === 0 && afterSwordResume.swordplay.blocks === 0,
    JSON.stringify(afterSwordResume.swordplay),
  );
  const parriesBefore1 = (await getSnap()).swordplay.parries;
  const attack1 = await swordParry(31, '10b-swordplay-cue.png');
  await waitFn((n) => window.__daodun.getSnapshot().swordplay.parries === n, parriesBefore1 + 1, 2000);
  swordSnap = await getSnap();
  check(`滑动化解 ${attack1} 成功（精准）并触发敌人硬直`, swordSnap.swordplay.parries === 1 && swordSnap.enemy.state === 'staggered' && swordSnap.swordplay.staggerRemaining > 0, JSON.stringify({ enemy: swordSnap.enemy, sw: swordSnap.swordplay }));
  check('硬直窗口缩短为 25%（普通 0.45s：staggerTotal=0.45、剩余 ≤ 0.45）', Math.abs(swordSnap.swordplay.staggerTotal - 0.45) < 0.001 && swordSnap.swordplay.staggerRemaining <= 0.45, JSON.stringify({ total: swordSnap.swordplay.staggerTotal, rem: swordSnap.swordplay.staggerRemaining }));
  await shot('11-swordplay-stagger.png');
  // 硬直内点按左键短刀攻击一次 → 掉 1 血、硬直立即结束
  layout = await getLayout();
  await tap(32, layout.gameplay.strike.x, layout.gameplay.strike.y);
  await waitFn(() => window.__daodun.getSnapshot().swordplay.enemyHp === 9, null, 2000);
  swordSnap = await getSnap();
  check('硬直内点按左键短刀攻击 1 次：敌人 -1 血、硬直结束', swordSnap.swordplay.enemyHp === 9 && swordSnap.swordplay.strikes === 1 && swordSnap.enemy.state !== 'staggered', JSON.stringify({ enemy: swordSnap.enemy, sw: swordSnap.swordplay }));
  // BOSS 受击动画压缩到 recover 前 25%（普通 380ms → 95ms）：命中约 160ms 后姿态权重已归零、仍在原 recover 内
  await page.waitForTimeout(160);
  const hitReact = await page.evaluate(() => ({
    w: window.__daodun.renderer.enemy.hitReactWeight,
    state: window.__daodun.getSnapshot().enemy.state,
    result: window.__daodun.getSnapshot().enemy.result,
  }));
  check('BOSS 受击动画压缩到 recover 前 25%：命中约 160ms 后姿态权重归零（仍在 recover 内）', hitReact.w === 0 && hitReact.state === 'recover' && hitReact.result === 'countered', JSON.stringify(hitReact));
  // 第二次精准化解后点按右键盾击
  const attack2 = await swordParry(33);
  await waitFn((n) => window.__daodun.getSnapshot().swordplay.parries === n, 2, 2000);
  check(`第二次滑动化解 ${attack2} 成功`, (await getSnap()).swordplay.parries === 2);
  await tap(34, layout.gameplay.block.x, layout.gameplay.block.y);
  await waitFn(() => window.__daodun.getSnapshot().swordplay.enemyHp === 8, null, 2000);
  check('硬直内点按右键盾击：敌人 8 血', (await getSnap()).swordplay.enemyHp === 8);
  // 之后不再回应 3 招 → 3 心掉光失败
  await waitFn(() => window.__daodun.getSnapshot().phase === 'result', null, 15000);
  await waitFn(() => window.__daodun.getAdState().reviveAvailable !== undefined, null, 1000);
  await page.waitForTimeout(1400);
  adState = await getAd();
  check('剑斗失败结算不提供激励复活', adState.reviveAvailable === false, JSON.stringify(adState));
  const swordBest = await page.evaluate(() => JSON.parse(window.__mock.storage.get('daodun-dog.best.v3') || '{}'));
  const srec = swordBest['swordplay-normal-30s'];
  check('剑斗最佳记录写入 swordplay-normal-30s 分桶（精准化解 2 / 连斩命中 2）', !!srec && srec.blocks === 2 && srec.counters === 2 && srec.victory === false, JSON.stringify(srec));
  await shot('12-swordplay-result.png');
  await waitFn(() => window.__mock.banner.shown >= 4);
  await page.waitForTimeout(150);
  layout = await getLayout();
  await tapRect(layout.result.retry, 35);
  check('剑斗再来一局重新倒计时', (await getSnap()).phase === 'countdown');

  // ---------------------------------------------------------------- 剑斗 SWORDPLAY：100 血档 + 不计时至死方休
  console.log('— 剑斗 SWORDPLAY：100 血档 HUD / 无倒计时 / 久等不超时');
  await page.evaluate(() => window.__daodun.goHome());
  await waitFn(() => window.__daodun.getSnapshot().phase === 'menu');
  await page.waitForTimeout(200);
  layout = await getLayout();
  await tapRect(layout.menu.timeButtons[3], 36); // 300s 档 = 100 血
  check('剑斗菜单 300s 档 = BOSS 100 血', (await page.evaluate(() => [window.__daodun.getDurationSec(), window.__daodun.config.swordplay.enemyHp].join(','))) === '300,100');
  await tapRect(layout.menu.start, 37);
  await waitFn(() => window.__daodun.getSnapshot().phase === 'playing', null, 5000);
  const hp100Snap = await getSnap();
  check(
    '剑斗 100 血档开局：敌人 100/100、3 心、不计时（duration=0）、时间线不按 300s 截断',
    !!hp100Snap.swordplay && hp100Snap.swordplay.enemyHp === 100 && hp100Snap.swordplay.enemyMaxHp === 100 && hp100Snap.swordplay.maxHearts === 3 && hp100Snap.duration === 0 && hp100Snap.remaining === 0 && (await page.evaluate(() => window.__daodun.getTimeline().length)) === 200,
    JSON.stringify({ sw: hp100Snap.swordplay, duration: hp100Snap.duration, len: await page.evaluate(() => window.__daodun.getTimeline().length) }),
  );
  await shot('13-swordplay-100hp.png');
  await page.evaluate(() => window.__daodun.goHome());
  await waitFn(() => window.__daodun.getSnapshot().phase === 'menu');
  await page.waitForTimeout(200);
  layout = await getLayout();
  await tapRect(layout.menu.timeButtons[0], 38); // 回到 30s 档（10 血）
  // 不计时至死方休：把 roundDurationMs 人为改小到 1.5s 后开局；等待 2.8s 仍在对局（若还有超时判负早已结束）
  await page.evaluate(() => {
    window.__daodun.config.roundDurationMs = 1500;
    window.__daodun.startRound();
  });
  await waitFn(() => window.__daodun.getSnapshot().phase === 'playing', null, 5000);
  await page.waitForTimeout(2800);
  const noTimeoutSnap = await getSnap();
  check(
    '剑斗不计时：超过人为设定的 1.5s 档仍在对局、duration=0（无超时判负）',
    noTimeoutSnap.phase === 'playing' && noTimeoutSnap.duration === 0 && noTimeoutSnap.remaining === 0 && noTimeoutSnap.elapsed > 2,
    JSON.stringify({ phase: noTimeoutSnap.phase, elapsed: noTimeoutSnap.elapsed, duration: noTimeoutSnap.duration, hearts: noTimeoutSnap.swordplay && noTimeoutSnap.swordplay.hearts }),
  );
  await page.evaluate(() => window.__daodun.goHome());
  await waitFn(() => window.__daodun.getSnapshot().phase === 'menu');
  await page.waitForTimeout(200);

  // ---------------------------------------------------------------- 朋友推荐组件：结算高光时刻（胜利 / 新纪录）拉起
  console.log('— 朋友推荐组件：新纪录结算拉起（同一局一次）');
  await page.evaluate(() => window.__daodun.selectMode('classic', true));
  await waitFn(() => window.__daodun.getSnapshot().phase === 'menu');
  await page.waitForTimeout(150);
  // 把 normal-30s 最佳记录改低，让下一局失败结算成为「新纪录」（improved=true → 高光时刻）
  await page.evaluate(() => {
    const map = JSON.parse(window.__mock.storage.get('daodun-dog.best.v3') || '{}');
    map['normal-30s'] = { blocks: 0, counters: 0, survivedMs: 1, victory: false, score: 0 };
    window.__mock.storage.set('daodun-dog.best.v3', JSON.stringify(map));
    window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.15 }]);
  });
  await waitFn(() => window.__daodun.getSnapshot().phase === 'playing', null, 5000);
  await waitFn(() => window.__daodun.getSnapshot().phase === 'result', null, 6000);
  await waitFn(() => window.__daodun.getGrowthState().recommendShows === 1, null, 5000);
  const growthAfter = await page.evaluate(() => window.__daodun.getGrowthState());
  const managers2 = await page.evaluate(() => window.__mockGrowth.managers());
  check(
    '新纪录结算在淡入后拉起朋友推荐组件（show 官方 openlink，同一局只拉一次）',
    growthAfter.recommendShows === 1 && growthAfter.recommendShownThisRound === true && growthAfter.recommendPending === false && managers2[0].shows === 1 && managers2[0].lastOpenlink === 'TWFRCqV5WeM2AkMXhKwJ03MhfPOieJfAsvXKUbWvQFQtLyyA5etMPabBehga950uzfZcH3Vi3QeEh41xRGEVFw',
    JSON.stringify({ growthAfter, managers2 }),
  );
  await shot('14-recommend-high-moment.png');
  await page.waitForTimeout(900);
  check('推荐组件同一局不重复拉起', (await page.evaluate(() => window.__daodun.getGrowthState().recommendShows)) === 1);
  await page.evaluate(() => window.__mockGrowth.emitPageManagerDestroy(0, { isRecommended: true }));
  const recommendLast = await page.evaluate(() => window.__daodun.getGrowthState().recommendLastResult);
  check('推荐组件 destroy 回调记录 isRecommended（基础库 3.8.6+；低版本缺省不报错）', recommendLast && recommendLast.isRecommended === true, JSON.stringify(recommendLast));

  check('无未捕获页面错误', consoleErrors.length === 0, consoleErrors.join(' | '));
} catch (error) {
  failures.push(`异常：${error?.stack || error}`);
  console.error(error);
  try {
    await shot('99-error-state.png');
  } catch {
    /* ignore */
  }
} finally {
  await browser.close();
  server.close();
}

if (failures.length > 0) {
  console.error(`\n[e2e] 失败 ${failures.length} 项：`);
  for (const f of failures) console.error(` - ${f}`);
  process.exit(1);
}
console.log('\n[e2e] 全部通过');
