#!/usr/bin/env node
/**
 * 平台适配冒烟：用本地 HTTP 服务 + mock SDK 验证 YouTube / Facebook 构建的 SDK 生命周期、暂停与插屏广告触发。
 * 用法：先 npm run package:all，再 node scripts/platform-e2e.mjs
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const root = process.cwd();
const exe = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
};

function serveDir(dir) {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
    const file = path.join(dir, rel);
    if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

const failures = [];
function check(name, cond, detail = '') {
  if (cond) console.log(`  ✓ ${name}`);
  else {
    console.log(`  ✗ ${name} ${detail}`);
    failures.push(`${name} ${detail}`);
  }
}

async function waitResult(page) {
  await page.waitForFunction(() => window.__daodun?.getSnapshot().phase === 'result', undefined, { timeout: 15000 });
  await page.waitForFunction(
    () =>
      !document.getElementById('screen-result')?.classList.contains('is-hidden') &&
      document.getElementById('screen-result')?.classList.contains('is-shown'),
    undefined,
    { timeout: 15000 },
  );
  await page.waitForTimeout(120);
}

async function loseRound(page) {
  await page.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
  await waitResult(page);
}

const browser = await chromium.launch({ headless: true, executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-webgl'] });

// ------------------------------------------------------------ YouTube Playables 构建
{
  console.log('\n[YouTube 构建 · mock ytgame]');
  const dist = path.join(root, 'dist');
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  check('index.html 包含 YouTube SDK 且不含 Facebook SDK', html.includes('https://youtube.com/game_api/v1') && !html.includes('fbinstant'));
  const { server, port } = await serveDir(dist);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.route('https://youtube.com/**', (route) => route.abort());
  await ctx.addInitScript(() => {
    window.__ytCalls = { firstFrameReady: 0, gameReady: 0, interstitial: 0, audioCb: 0 };
    window.ytgame = {
      IN_PLAYABLES_ENV: true,
      SDK_VERSION: 'mock',
      game: {
        firstFrameReady() {
          window.__ytCalls.firstFrameReady += 1;
        },
        gameReady() {
          window.__ytCalls.gameReady += 1;
        },
      },
      system: {
        isAudioEnabled: () => true,
        onAudioEnabledChange: () => {},
        onPause: () => {},
        onResume: () => {},
      },
      ads: {
        requestInterstitialAd: async () => {
          window.__ytCalls.interstitial += 1;
        },
      },
      health: { logError() {}, logWarning() {} },
    };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
  await page.waitForTimeout(100);
  const bootCalls = await page.evaluate(() => window.__ytCalls);
  check('firstFrameReady / gameReady 各调用一次', bootCalls.firstFrameReady === 1 && bootCalls.gameReady === 1, JSON.stringify(bootCalls));
  await loseRound(page);
  const after1 = await page.evaluate(() => ({ calls: window.__ytCalls, ad: window.__daodun.getAdState() }));
  check('第 1 局结算不请求插屏', after1.calls.interstitial === 0 && after1.ad.completedRounds === 1, JSON.stringify(after1));
  await page.click('#btn-retry');
  await loseRound(page);
  await page.waitForTimeout(200);
  const after2 = await page.evaluate(() => ({ calls: window.__ytCalls, ad: window.__daodun.getAdState() }));
  check('第 2 局结算请求 1 次插屏', after2.calls.interstitial === 1 && after2.ad.completedRounds === 2, JSON.stringify(after2));
  check('广告结束后恢复可交互', after2.ad.adPlaying === false);
  check('页面无运行时错误', errors.length === 0, errors.join(' | '));
  await ctx.close();
  server.close();
}

// ------------------------------------------------------------ Facebook Instant Games 构建
{
  console.log('\n[Facebook 构建 · mock FBInstant]');
  const dist = path.join(root, 'dist-facebook');
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  check('index.html 包含 fbinstant 8.0 SDK 且不含 YouTube SDK', html.includes('https://connect.facebook.net/en_US/fbinstant.8.0.js') && !html.includes('youtube.com/game_api'));
  check('dist-facebook 根目录存在 fbapp-config.json', fs.existsSync(path.join(dist, 'fbapp-config.json')));
  const { server, port } = await serveDir(dist);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.route('https://connect.facebook.net/**', (route) => route.abort());
  await ctx.addInitScript(() => {
    window.__fbCalls = { init: 0, progress: 0, start: 0, interstitial: 0, adLoad: 0, adShow: 0, pauseCb: 0, resumeCb: 0 };
    window.FBInstant = {
      initializeAsync: async () => {
        window.__fbCalls.init += 1;
      },
      setLoadingProgress: (p) => {
        window.__fbCalls.progress = p;
      },
      startGameAsync: async () => {
        window.__fbCalls.start += 1;
      },
      getLocale: () => 'en_US',
      onPause: () => {
        window.__fbCalls.pauseCb += 1;
      },
      onResume: () => {
        window.__fbCalls.resumeCb += 1;
      },
      getInterstitialAdAsync: async (id) => {
        window.__fbCalls.interstitial += 1;
        window.__fbCalls.placementId = id;
        return {
          loadAsync: async () => {
            window.__fbCalls.adLoad += 1;
          },
          showAsync: () =>
            new Promise((resolve) => {
              window.__fbCalls.adShow += 1;
              setTimeout(resolve, 300);
            }),
        };
      },
    };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
  await page.waitForTimeout(100);
  const boot = await page.evaluate(() => window.__fbCalls);
  check('initializeAsync / setLoadingProgress(100) / startGameAsync 调用', boot.init === 1 && boot.progress === 100 && boot.start === 1, JSON.stringify(boot));
  check('注册 onPause / onResume', boot.pauseCb === 1 && boot.resumeCb === 1, JSON.stringify(boot));
  const platformInfo = await page.evaluate(() => window.__daodun.getPlatformInfo());
  check('构建平台为 facebook', platformInfo.platform === 'facebook', JSON.stringify(platformInfo));
  await loseRound(page);
  const after1 = await page.evaluate(() => ({ calls: window.__fbCalls, ad: window.__daodun.getAdState() }));
  check('第 1 局结算不请求插屏', after1.calls.interstitial === 0 && after1.ad.completedRounds === 1, JSON.stringify(after1));
  if (platformInfo.adsConfigured) {
    await page.click('#btn-retry');
    await page.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', undefined, { timeout: 15000 });
    await page.waitForFunction(
      () =>
        !document.getElementById('screen-result')?.classList.contains('is-hidden') &&
        document.getElementById('screen-result')?.classList.contains('is-shown'),
      undefined,
      { timeout: 15000 },
    );
    await page.waitForFunction(() => window.__daodun.getAdState().adPlaying === true, undefined, { timeout: 5000 });
    const during = await page.evaluate(() => window.__daodun.getAdState());
    check('第 2 局结算展示广告并冻结游戏', during.adPlaying === true, JSON.stringify(during));
    await page.waitForFunction(() => window.__daodun.getAdState().adPlaying === false, undefined, { timeout: 5000 });
    const after2 = await page.evaluate(() => ({ calls: window.__fbCalls, ad: window.__daodun.getAdState() }));
    check(
      '第 2 局结算完成插屏创建/加载/展示',
      after2.calls.interstitial === 1 && after2.calls.adLoad === 1 && after2.calls.adShow === 1,
      JSON.stringify(after2),
    );
    check('广告结束后恢复可交互', after2.ad.adPlaying === false);
  } else {
    console.log('  - 未配置 FACEBOOK_INTERSTITIAL_PLACEMENT_ID，跳过 Facebook 插屏断言（填入后重跑本脚本）');
  }
  check('页面无运行时错误', errors.length === 0, errors.join(' | '));
  await ctx.close();
  server.close();
}

// ------------------------------------------------------------ Facebook 构建本地无 SDK 兜底
{
  console.log('\n[Facebook 构建 · 非 Facebook 环境兜底]');
  const dist = path.join(root, 'dist-facebook');
  const { server, port } = await serveDir(dist);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.route('https://connect.facebook.net/**', (route) => route.abort());
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'), undefined, { timeout: 8000 });
  await loseRound(page);
  const state = await page.evaluate(() => ({ phase: window.__daodun.getSnapshot().phase, ad: window.__daodun.getAdState() }));
  check('无 FBInstant 时仍可进入菜单并正常对局', state.phase === 'result' && state.ad.completedRounds === 1, JSON.stringify(state));
  await ctx.close();
  server.close();
}


// ------------------------------------------------------------ CrazyGames 构建
{
  console.log('\n[CrazyGames 构建 · mock SDK v3]');
  const dist = path.join(root, 'dist-crazygames');
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  check(
    'index.html 包含 CrazyGames SDK 且不含其他平台 SDK',
    html.includes('https://sdk.crazygames.com/crazygames-sdk-v3.js') &&
      !html.includes('youtube.com/game_api') &&
      !html.includes('fbinstant') &&
      !html.includes('poki-sdk'),
  );
  const { server, port } = await serveDir(dist);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.route('https://sdk.crazygames.com/**', (route) => route.abort());
  await ctx.addInitScript(() => {
    window.__cgCalls = { init: 0, loadingStop: 0, start: 0, stop: 0, ad: 0, adType: null, settingsCb: 0 };
    window.__cgTriggerMute = (muted) => {
      if (window.__cgSettingsListener) window.__cgSettingsListener({ muteAudio: muted, disableChat: false });
    };
    window.CrazyGames = {
      SDK: {
        environment: 'crazygames',
        init: async () => {
          window.__cgCalls.init += 1;
        },
        game: {
          loadingStop: () => {
            window.__cgCalls.loadingStop += 1;
          },
          gameplayStart: () => {
            window.__cgCalls.start += 1;
          },
          gameplayStop: () => {
            window.__cgCalls.stop += 1;
          },
          settings: { muteAudio: false, disableChat: false },
          addSettingsChangeListener: (cb) => {
            window.__cgCalls.settingsCb += 1;
            window.__cgSettingsListener = cb;
          },
        },
        ad: {
          requestAd: (type, callbacks) => {
            window.__cgCalls.ad += 1;
            window.__cgCalls.adType = type;
            setTimeout(() => {
              callbacks?.adStarted?.();
              setTimeout(() => callbacks?.adFinished?.(), 60);
            }, 20);
          },
        },
      },
    };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
  await page.waitForTimeout(120);
  const boot = await page.evaluate(() => ({ calls: window.__cgCalls, info: window.__daodun.getPlatformInfo() }));
  check('平台为 crazygames 且 SDK 初始化完成', boot.info.platform === 'crazygames' && boot.calls.init === 1 && boot.calls.loadingStop === 1, JSON.stringify(boot));
  check('注册 CrazyGames 静音设置监听', boot.calls.settingsCb === 1, JSON.stringify(boot));
  await loseRound(page);
  const r1 = await page.evaluate(() => window.__cgCalls);
  check('第 1 局上报 gameplayStart / gameplayStop 各一次且不请求广告', r1.start === 1 && r1.stop === 1 && r1.ad === 0, JSON.stringify(r1));
  await page.click('#btn-retry');
  await loseRound(page);
  await page.waitForFunction(() => window.__cgCalls.ad >= 1, undefined, { timeout: 5000 });
  await page.waitForFunction(() => window.__daodun.getAdState().adPlaying === false, undefined, { timeout: 5000 });
  const r2 = await page.evaluate(() => ({ calls: window.__cgCalls, ad: window.__daodun.getAdState() }));
  check('第 2 局结算请求 midgame 广告并正常恢复', r2.calls.ad === 1 && r2.calls.adType === 'midgame' && r2.calls.start === 2 && r2.ad.adPlaying === false, JSON.stringify(r2));
  check('页面无运行时错误', errors.length === 0, errors.join(' | '));
  await ctx.close();
  server.close();
}

// ------------------------------------------------------------ Poki 构建
{
  console.log('\n[Poki 构建 · mock PokiSDK]');
  const dist = path.join(root, 'dist-poki');
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  check(
    'index.html 包含 Poki SDK 且不含其他平台 SDK',
    html.includes('https://game-cdn.poki.com/scripts/v2/poki-sdk.js') &&
      !html.includes('youtube.com/game_api') &&
      !html.includes('fbinstant') &&
      !html.includes('crazygames-sdk'),
  );
  const { server, port } = await serveDir(dist);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.route('https://game-cdn.poki.com/**', (route) => route.abort());
  await ctx.addInitScript(() => {
    window.__pkCalls = { init: 0, loaded: 0, start: 0, stop: 0, commercial: 0 };
    window.PokiSDK = {
      init: async () => {
        window.__pkCalls.init += 1;
      },
      gameLoadingFinished: () => {
        window.__pkCalls.loaded += 1;
      },
      gameplayStart: () => {
        window.__pkCalls.start += 1;
      },
      gameplayStop: () => {
        window.__pkCalls.stop += 1;
      },
      commercialBreak: async () => {
        window.__pkCalls.commercial += 1;
      },
    };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
  await page.waitForTimeout(120);
  const boot = await page.evaluate(() => ({ calls: window.__pkCalls, info: window.__daodun.getPlatformInfo() }));
  check('平台为 poki 且 init / gameLoadingFinished 各调用一次', boot.info.platform === 'poki' && boot.calls.init === 1 && boot.calls.loaded === 1, JSON.stringify(boot));
  await loseRound(page);
  const r1 = await page.evaluate(() => window.__pkCalls);
  check('第 1 局上报 gameplayStart / gameplayStop 各一次', r1.start === 1 && r1.stop === 1 && r1.commercial === 0, JSON.stringify(r1));
  await page.click('#btn-retry');
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing', undefined, { timeout: 8000 });
  const r2 = await page.evaluate(() => window.__pkCalls);
  check('再次开始前请求 commercialBreak 并重新 gameplayStart', r2.commercial === 1 && r2.start === 2 && r2.stop === 1, JSON.stringify(r2));
  await page.evaluate(() => window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.4 }]));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', undefined, { timeout: 15000 });
  const r3 = await page.evaluate(() => window.__pkCalls);
  check('结算时 gameplayStop 不重复触发', r3.stop === 2 && r3.start === 2, JSON.stringify(r3));
  check('页面无运行时错误', errors.length === 0, errors.join(' | '));
  await ctx.close();
  server.close();
}

// ------------------------------------------------------------ itch.io 构建（无平台 SDK）
{
  console.log('\n[itch.io 构建 · 无平台 SDK]');
  const dist = path.join(root, 'dist-itch');
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  check(
    'itch 构建不加载任何平台 SDK',
    !html.includes('youtube.com/game_api') &&
      !html.includes('fbinstant') &&
      !html.includes('crazygames-sdk') &&
      !html.includes('poki-sdk'),
  );
  const { server, port } = await serveDir(dist);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
  const info = await page.evaluate(() => window.__daodun.getPlatformInfo());
  await loseRound(page);
  const state = await page.evaluate(() => ({ phase: window.__daodun.getSnapshot().phase, ad: window.__daodun.getAdState() }));
  check('平台为 web 且可正常进入对局', info.platform === 'web' && state.phase === 'result' && state.ad.completedRounds === 1, JSON.stringify({ info, state }));
  check('页面无运行时错误', errors.length === 0, errors.join(' | '));
  await ctx.close();
  server.close();
}


// ------------------------------------------------------------ TapTap 构建（简体中文 i18n.json + 无 tap 宿主降级）
{
  console.log('\n[TapTap 构建 · 中文文本配置 + 无 tap 宿主降级]');
  const dist = path.join(root, 'dist-taptap');
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  check(
    'TapTap 构建不加载任何平台 SDK',
    !html.includes('youtube.com/game_api') &&
      !html.includes('fbinstant') &&
      !html.includes('crazygames-sdk') &&
      !html.includes('poki-sdk'),
  );
  const locFile = path.join(dist, 'i18n.json');
  const loc = fs.existsSync(locFile) ? JSON.parse(fs.readFileSync(locFile, 'utf8')) : null;
  check('dist-taptap/i18n.json 为中文配置', Boolean(loc && loc.lang === 'zh-CN' && loc.text?.start === '开始守夜' && loc.text?.reviveAd === '观看视频复活'), JSON.stringify(loc?.lang));
  const { server, port } = await serveDir(dist);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
  await page.waitForTimeout(200);
  const zhState = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    title: document.title,
    start: document.getElementById('btn-start')?.textContent?.trim(),
    desc: document.querySelector('meta[name="description"]')?.getAttribute('content'),
    info: window.__daodun.getPlatformInfo(),
  }));
  check('页面文案从 zh i18n.json 加载', zhState.lang === 'zh-CN' && zhState.title.includes('刀盾狗') && zhState.start === '开始守夜', JSON.stringify(zhState));
  check(
    '平台为 taptap，宿主未注入 tap 时激励视频不可用',
    zhState.info.platform === 'taptap' && zhState.info.adsConfigured === false && zhState.info.rewardedConfigured === false,
    JSON.stringify(zhState.info),
  );
  await loseRound(page);
  const state = await page.evaluate(() => ({
    result: document.getElementById('result-title')?.textContent,
    survived: document.getElementById('result-survived')?.nextElementSibling?.textContent,
    phase: window.__daodun.getSnapshot().phase,
    reviveHidden: document.getElementById('btn-revive')?.classList.contains('is-hidden'),
  }));
  check('对局结算使用中文文案', state.phase === 'result' && state.result === '守夜失败', JSON.stringify(state));
  check('无 tap 宿主时不显示看视频复活按钮', state.reviveHidden === true, JSON.stringify(state));
  check('页面无运行时错误', errors.length === 0, errors.join(' | '));
  await ctx.close();
  server.close();
}

// ------------------------------------------------------------ TapTap 构建（mock tap 宿主：激励视频失败复活）
{
  console.log('\n[TapTap 构建 · mock tap 激励视频复活]');
  const dist = path.join(root, 'dist-taptap');
  const { server, port } = await serveDir(dist);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => {
    window.__ttCalls = { create: 0, show: 0, load: 0, closeEnded: null, opts: null };
    window.tap = {
      login: () => {},
      createRewardedVideoAd(opts) {
        window.__ttCalls.create += 1;
        window.__ttCalls.opts = opts;
        let closeCb = null;
        return {
          load() {
            window.__ttCalls.load += 1;
            return Promise.resolve();
          },
          show() {
            window.__ttCalls.show += 1;
            // 模拟首次展示时素材尚未加载完成，走 load → show 重试
            if (window.__ttCalls.show === 1) return Promise.reject({ errno: '2004', errMsg: 'not loaded' });
            return Promise.resolve();
          },
          onLoad() {},
          onError() {},
          onClose(cb) {
            closeCb = cb;
            window.__ttClose = (isEnded) => {
              window.__ttCalls.closeEnded = isEnded;
              cb({ isEnded });
            };
          },
        };
      },
    };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
  await page.waitForTimeout(120);
  const boot = await page.evaluate(() => window.__daodun.getPlatformInfo());
  check('mock tap 宿主下激励视频已配置', boot.platform === 'taptap' && boot.rewardedConfigured === true && boot.adsConfigured === false, JSON.stringify(boot));

  // 本局时间线安排两次竖劈：第一次落败 → 看视频复活 → 第二次再次落败（用于验证同一局只能复活一次）
  await page.evaluate(() =>
    window.__daodun.debugPlay([
      { type: 'chop', startAt: 0.4 },
      { type: 'chop', startAt: 2.0 },
    ]),
  );
  await waitResult(page);
  const firstResult = await page.evaluate(() => ({
    visible: !document.getElementById('btn-revive')?.classList.contains('is-hidden'),
    label: document.getElementById('btn-revive-label')?.textContent,
    phase: window.__daodun.getSnapshot().phase,
    elapsed: window.__daodun.getSnapshot().elapsed,
  }));
  check('失败结算显示「观看视频复活」', firstResult.visible && firstResult.label === '观看视频复活' && firstResult.phase === 'result', JSON.stringify(firstResult));

  // 第一次：中途关闭（isEnded=false）→ 不发奖、不复活，提示并恢复按钮
  await page.click('#btn-revive');
  await page.waitForFunction(() => window.__ttCalls.show >= 2 && window.__ttCalls.load === 1, undefined, { timeout: 5000 });
  const duringAd = await page.evaluate(() => ({ ad: window.__daodun.getAdState(), calls: window.__ttCalls }));
  check('广告展示期间冻结游戏', duringAd.ad.adPlaying === true, JSON.stringify(duringAd.ad));
  await page.evaluate(() => window.__ttClose(false));
  await page.waitForFunction(() => window.__daodun.getAdState().adPlaying === false, undefined, { timeout: 5000 });
  const afterEarlyClose = await page.evaluate(() => ({
    phase: window.__daodun.getSnapshot().phase,
    outcome: window.__daodun.getSnapshot().outcome,
    ad: window.__daodun.getAdState(),
    note: document.getElementById('revive-note')?.textContent,
    noteHidden: document.getElementById('revive-note')?.classList.contains('is-hidden'),
    btnDisabled: document.getElementById('btn-revive')?.disabled,
    resultShown: !document.getElementById('screen-result')?.classList.contains('is-hidden'),
  }));
  check(
    '中途关闭不发奖：仍在结算页、显示提示、按钮可重试',
    afterEarlyClose.phase === 'result' && afterEarlyClose.outcome === 'defeat' && afterEarlyClose.ad.revivedThisRound === false && afterEarlyClose.resultShown === true && afterEarlyClose.noteHidden === false && afterEarlyClose.note === '看完完整视频才能复活哦' && afterEarlyClose.btnDisabled === false,
    JSON.stringify(afterEarlyClose),
  );

  // 第二次：完整观看（isEnded=true）→ 复活继续本局，保留已坚持时间
  await page.click('#btn-revive');
  await page.waitForFunction(() => window.__ttCalls.show >= 3, undefined, { timeout: 5000 });
  await page.evaluate(() => window.__ttClose(true));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing', undefined, { timeout: 5000 });
  await page.waitForTimeout(80);
  const afterRevive = await page.evaluate(() => ({
    phase: window.__daodun.getSnapshot().phase,
    elapsed: window.__daodun.getSnapshot().elapsed,
    ad: window.__daodun.getAdState(),
    calls: window.__ttCalls,
    resultHidden: document.getElementById('screen-result')?.classList.contains('is-hidden'),
    hudHidden: document.getElementById('hud')?.classList.contains('is-hidden'),
    controlsHidden: document.getElementById('controls')?.classList.contains('is-hidden'),
  }));
  check(
    '完整观看后复活继续本局（保留时间/得分，HUD 与操作恢复）',
    afterRevive.phase === 'playing' && afterRevive.elapsed >= firstResult.elapsed - 0.05 && afterRevive.ad.adPlaying === false && afterRevive.ad.revivedThisRound === true && afterRevive.resultHidden === true && afterRevive.hudHidden === false && afterRevive.controlsHidden === false,
    JSON.stringify(afterRevive),
  );
  check(
    'H5 单例创建：无 adUnitId、横屏 orientation、仅创建一次',
    afterRevive.calls.create === 1 && afterRevive.calls.opts && afterRevive.calls.opts.orientation === 'landscape' && !('adUnitId' in afterRevive.calls.opts),
    JSON.stringify(afterRevive.calls),
  );

  // 同一局复活后不再操作，自然落败：不再提供复活（单局一次）
  await waitResult(page);
  const secondDefeat = await page.evaluate(() => ({
    phase: window.__daodun.getSnapshot().phase,
    btnHidden: document.getElementById('btn-revive')?.classList.contains('is-hidden'),
    ad: window.__daodun.getAdState(),
  }));
  check('同一局复活后再次落败不再显示复活按钮', secondDefeat.phase === 'result' && secondDefeat.btnHidden === true && secondDefeat.ad.revivedThisRound === true, JSON.stringify(secondDefeat));

  // 新一局重新提供复活
  await page.click('#btn-retry');
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase !== 'result', undefined, { timeout: 5000 });
  // debugPlay 会重开一局并清空“本局已复活”状态
  await loseRound(page);
  const nextRound = await page.evaluate(() => ({
    btnVisible: !document.getElementById('btn-revive')?.classList.contains('is-hidden'),
    ad: window.__daodun.getAdState(),
  }));
  check('新一局失败后可再次看视频复活', nextRound.btnVisible === true && nextRound.ad.revivedThisRound === false, JSON.stringify(nextRound));
  check('页面无运行时错误', errors.length === 0, errors.join(' | '));
  await ctx.close();
  server.close();
}

// ------------------------------------------------------------ Y8 构建（异步 SDK 延迟加载 + showAd 回调）
{
  console.log('\n[Y8 构建 · 延迟加载 mock SDK]');
  const dist = path.join(root, 'dist-y8');
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  check(
    'index.html 包含 Y8 SDK 且不含其他平台 SDK',
    html.includes('https://cdn.y8.com/minimal-sdk/2-0/y8.min.js') &&
      !html.includes('youtube.com/game_api') &&
      !html.includes('fbinstant') &&
      !html.includes('poki-sdk') &&
      !html.includes('gamemonetize'),
  );
  const { server, port } = await serveDir(dist);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.route('https://cdn.y8.com/**', (route) => route.abort());
  await ctx.addInitScript(() => {
    // 模拟 async 脚本晚于主模块加载
    setTimeout(() => {
      window.__y8Calls = { init: 0, appId: '', gameId: '', showAd: 0, beforeAd: 0, afterAd: 0 };
      window.y8 = {
        sdk: () => ({
          init(appCfg, adCfg) {
            window.__y8Calls.init += 1;
            window.__y8Calls.appId = appCfg?.appId;
            window.__y8Calls.gameId = adCfg?.gameId;
          },
          onAuth() {},
          showAd(opts) {
            window.__y8Calls.showAd += 1;
            if (opts.beforeAd) {
              window.__y8Calls.beforeAd += 1;
              opts.beforeAd();
            }
            if (opts.afterAd) {
              window.__y8Calls.afterAd += 1;
              opts.afterAd();
            }
            if (opts.adBreakDone) opts.adBreakDone({ breakStatus: 'viewed' });
            return Promise.resolve({});
          },
        }),
        emitReadyEvent() {
          window.dispatchEvent(new Event('y8sdk.ready'));
        },
      };
      window.y8.emitReadyEvent();
    }, 400);
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'), undefined, { timeout: 8000 });
  await page.waitForTimeout(150);
  const boot = await page.evaluate(() => ({ calls: window.__y8Calls, info: window.__daodun.getPlatformInfo() }));
  check('延迟加载后仍完成 Y8 init 并传入 App ID / Game ID', boot.calls?.init === 1 && boot.calls.appId === '6b20e2c533ce685217b29b0f' && boot.calls.gameId === '301277' && boot.info.adsConfigured === true, JSON.stringify(boot));
  await loseRound(page);
  const after1 = await page.evaluate(() => ({ calls: window.__y8Calls, ad: window.__daodun.getAdState() }));
  check('Y8 第 1 局结算不请求广告', after1.calls.showAd === 0 && after1.ad.completedRounds === 1, JSON.stringify(after1));
  await page.click('#btn-retry');
  await loseRound(page);
  await page.waitForTimeout(200);
  const after2 = await page.evaluate(() => ({ calls: window.__y8Calls, ad: window.__daodun.getAdState() }));
  check('Y8 第 2 局结算调用 showAd 且 beforeAd/afterAd 各一次', after2.calls.showAd === 1 && after2.calls.beforeAd === 1 && after2.calls.afterAd === 1 && after2.ad.adPlaying === false, JSON.stringify(after2));
  await page.click('#btn-retry');
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing', undefined, { timeout: 10000 });
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(100);
  const blurPaused = await page.evaluate(() => !document.getElementById('screen-pause')?.classList.contains('is-hidden'));
  check('Y8 blur 时暂停并显示暂停遮罩', blurPaused === true);
  check('页面无运行时错误', errors.length === 0, errors.join(' | '));
  await ctx.close();
  server.close();
}

// ------------------------------------------------------------ GameMonetize 构建（延迟 SDK_READY + 宿主主动暂停）
{
  console.log('\n[GameMonetize 构建 · 延迟 SDK_READY + 宿主暂停]');
  const dist = path.join(root, 'dist-gamemonetize');
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  check(
    'index.html 包含 SDK_OPTIONS / GameMonetize SDK 且不含其他平台 SDK',
    html.includes('SDK_OPTIONS') &&
      html.includes('https://api.gamemonetize.com/sdk.js') &&
      !html.includes('youtube.com/game_api') &&
      !html.includes('fbinstant') &&
      !html.includes('poki-sdk') &&
      !html.includes('y8.min.js'),
  );
  const { server, port } = await serveDir(dist);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.route('https://api.gamemonetize.com/**', (route) => route.abort());
  await ctx.addInitScript(() => {
    setTimeout(() => {
      window.__gmCalls = { showBanner: 0 };
      window.sdk = {
        showBanner() {
          window.__gmCalls.showBanner += 1;
          window.dispatchEvent(new CustomEvent('gm-sdk-event', { detail: { name: 'SDK_GAME_PAUSE' } }));
          setTimeout(() => window.dispatchEvent(new CustomEvent('gm-sdk-event', { detail: { name: 'SDK_GAME_START' } })), 80);
        },
      };
      window.dispatchEvent(new CustomEvent('gm-sdk-event', { detail: { name: 'SDK_READY' } }));
    }, 400);
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'), undefined, { timeout: 8000 });
  await page.waitForTimeout(150);
  const boot = await page.evaluate(() => ({ info: window.__daodun.getPlatformInfo(), gameId: window.SDK_OPTIONS?.gameId }));
  check('延迟加载后 GameMonetize 就绪且广告已配置', boot.info.platform === 'gamemonetize' && boot.info.adsConfigured === true && boot.gameId === 'dakd1hqml9qeiwdfsmmjuwp89g5pfwks', JSON.stringify(boot));
  // 宿主主动派发 SDK_GAME_PAUSE（即使还没请求过广告）
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('gm-sdk-event', { detail: { name: 'SDK_GAME_PAUSE' } })));
  await page.waitForTimeout(60);
  const hostPause = await page.evaluate(() => window.__daodun.getAdState().adPlaying);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('gm-sdk-event', { detail: { name: 'SDK_GAME_START' } })));
  await page.waitForTimeout(60);
  const hostResume = await page.evaluate(() => window.__daodun.getAdState().adPlaying);
  check('宿主主动 SDK_GAME_PAUSE 冻结游戏、SDK_GAME_START 恢复', hostPause === true && hostResume === false, JSON.stringify({ hostPause, hostResume }));
  await loseRound(page);
  const after1 = await page.evaluate(() => ({ calls: window.__gmCalls, ad: window.__daodun.getAdState() }));
  check('GM 第 1 局结算不请求广告', after1.calls.showBanner === 0 && after1.ad.completedRounds === 1, JSON.stringify(after1));
  await page.click('#btn-retry');
  await loseRound(page);
  await page.waitForTimeout(220);
  const after2 = await page.evaluate(() => ({ calls: window.__gmCalls, ad: window.__daodun.getAdState() }));
  check('GM 第 2 局结算调用 showBanner 并恢复', after2.calls.showBanner === 1 && after2.ad.adPlaying === false, JSON.stringify(after2));
  check('页面无运行时错误', errors.length === 0, errors.join(' | '));
  await ctx.close();
  server.close();
}

// ------------------------------------------------------------ GameDistribution 构建（mock gdsdk：pre-roll / mid-roll / 激励复活）
{
  console.log('\n[GameDistribution 构建 · mock gdsdk pre-roll/mid-roll + 激励复活]');
  const dist = path.join(root, 'dist-gamedistribution');
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  check(
    'index.html 包含 GD_OPTIONS + GameDistribution SDK（只加载一次）且不含其他平台 SDK',
    html.includes('window.GD_OPTIONS') &&
      html.includes('https://html5.api.gamedistribution.com/main.min.js') &&
      html.includes('id="gamedistribution-jssdk"') &&
      (html.match(/gamedistribution\.com\/main\.min\.js/g) || []).length === 1 &&
      !html.includes('youtube.com/game_api') &&
      !html.includes('fbinstant') &&
      !html.includes('crazygames-sdk') &&
      !html.includes('poki-sdk') &&
      !html.includes('gamemonetize') &&
      !html.includes('y8.min.js'),
  );
  const { server, port } = await serveDir(dist);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.route('https://html5.api.gamedistribution.com/**', (route) => route.abort());
  await ctx.addInitScript(() => {
    window.__gdCalls = [];
    window.__gdReward = true;
    window.gdsdk = {
      showAd(type) {
        window.__gdCalls.push(type ?? 'interstitial');
        window.GD_OPTIONS.onEvent({ name: 'SDK_GAME_PAUSE' });
        return new Promise((resolve) => {
          setTimeout(() => {
            if (type === 'rewarded' && window.__gdReward) {
              window.GD_OPTIONS.onEvent({ name: 'SDK_REWARDED_WATCH_COMPLETE' });
            }
            window.GD_OPTIONS.onEvent({ name: 'SDK_GAME_START' });
            resolve();
          }, 80);
        });
      },
    };
    // 模拟 SDK 加载完成后通过 GD_OPTIONS.onEvent 回调 SDK_READY
    setTimeout(() => window.GD_OPTIONS.onEvent({ name: 'SDK_READY' }), 250);
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'), undefined, { timeout: 8000 });
  await page.waitForTimeout(120);
  const boot = await page.evaluate(() => ({
    info: window.__daodun.getPlatformInfo(),
    gameId: window.GD_OPTIONS?.gameId,
    lang: document.documentElement.lang,
  }));
  check(
    'GD_OPTIONS.gameId 正确、英文默认且插屏/激励均可用',
    boot.gameId === 'e4668c1945f3408d83771ca7531e9fa8' && boot.lang === 'en' && boot.info.platform === 'gamedistribution' && boot.info.adsConfigured === true && boot.info.rewardedConfigured === true,
    JSON.stringify(boot),
  );

  // 首次从菜单点「开始守夜」→ pre-roll
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__gdCalls.length >= 1 && window.__daodun.getSnapshot().phase !== 'menu', undefined, { timeout: 8000 });
  const pre = await page.evaluate(() => ({ calls: window.__gdCalls.slice(), ad: window.__daodun.getAdState(), phase: window.__daodun.getSnapshot().phase }));
  check('首次点开始展示 1 次 pre-roll 并进入对局', pre.calls.length === 1 && pre.calls[0] === 'interstitial' && pre.ad.adPlaying === false && pre.phase !== 'menu', JSON.stringify(pre));

  // 宿主主动派发 SDK_GAME_PAUSE / SDK_GAME_START
  await page.evaluate(() => window.GD_OPTIONS.onEvent({ name: 'SDK_GAME_PAUSE' }));
  await page.waitForTimeout(40);
  const hostPause = await page.evaluate(() => window.__daodun.getAdState().adPlaying);
  await page.evaluate(() => window.GD_OPTIONS.onEvent({ name: 'SDK_GAME_START' }));
  await page.waitForTimeout(40);
  const hostResume = await page.evaluate(() => window.__daodun.getAdState().adPlaying);
  check('宿主 SDK_GAME_PAUSE 冻结游戏、SDK_GAME_START 恢复', hostPause === true && hostResume === false, JSON.stringify({ hostPause, hostResume }));

  // 第 1 局结算：不自动弹插屏（GD 插屏必须在用户手势里触发）
  await loseRound(page);
  const after1 = await page.evaluate(() => ({ calls: window.__gdCalls.slice(), ad: window.__daodun.getAdState() }));
  check('第 1 局结算不自动弹插屏', after1.calls.length === 1 && after1.ad.completedRounds === 1, JSON.stringify(after1));

  // 结算页点「再来一局」→ mid-roll → 新一局；第 2 局结算仍不自动弹插屏
  await page.click('#btn-retry');
  await page.waitForFunction(() => window.__gdCalls.length >= 2 && window.__daodun.getSnapshot().phase !== 'result', undefined, { timeout: 8000 });
  await loseRound(page);
  await page.waitForTimeout(120);
  const after2 = await page.evaluate(() => ({ calls: window.__gdCalls.slice(), ad: window.__daodun.getAdState() }));
  check('再来一局展示 mid-roll，且第 2 局结算仍不自动弹插屏', after2.calls.length === 2 && after2.calls[1] === 'interstitial' && after2.ad.completedRounds === 2, JSON.stringify(after2));

  // 结算页点「回主菜单」→ mid-roll → 回到菜单
  await page.click('#btn-home');
  await page.waitForFunction(() => window.__gdCalls.length >= 3 && window.__daodun.getSnapshot().phase === 'menu', undefined, { timeout: 8000 });
  const home = await page.evaluate(() => ({ calls: window.__gdCalls.slice(), phase: window.__daodun.getSnapshot().phase }));
  check('回主菜单展示 mid-roll 并回到菜单', home.calls.length === 3 && home.calls[2] === 'interstitial' && home.phase === 'menu', JSON.stringify(home));

  // 首局之后再次从菜单开始：不重复 pre-roll
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase !== 'menu', undefined, { timeout: 8000 });
  const again = await page.evaluate(() => window.__gdCalls.slice());
  check('首局之后再次从菜单开始不重复 pre-roll', again.length === 3, JSON.stringify(again));

  // 激励视频复活：本局时间线两次竖劈，第一次落败 → 看视频复活 → 第二次再次落败
  await page.evaluate(() =>
    window.__daodun.debugPlay([
      { type: 'chop', startAt: 0.4 },
      { type: 'chop', startAt: 2.0 },
    ]),
  );
  await waitResult(page);
  const firstResult = await page.evaluate(() => ({
    visible: !document.getElementById('btn-revive')?.classList.contains('is-hidden'),
    label: document.getElementById('btn-revive-label')?.textContent,
    phase: window.__daodun.getSnapshot().phase,
    elapsed: window.__daodun.getSnapshot().elapsed,
  }));
  check('失败结算显示「WATCH AD TO REVIVE」', firstResult.visible && firstResult.label === 'WATCH AD TO REVIVE' && firstResult.phase === 'result', JSON.stringify(firstResult));

  // 中途关闭（无 SDK_REWARDED_WATCH_COMPLETE）→ 不发奖，仍在结算页并提示
  await page.evaluate(() => {
    window.__gdReward = false;
  });
  await page.click('#btn-revive');
  await page.waitForFunction(() => window.__gdCalls.length >= 4 && document.getElementById('btn-revive')?.disabled === false && window.__daodun.getAdState().adPlaying === false, undefined, { timeout: 8000 });
  const afterSkip = await page.evaluate(() => ({
    phase: window.__daodun.getSnapshot().phase,
    outcome: window.__daodun.getSnapshot().outcome,
    ad: window.__daodun.getAdState(),
    calls: window.__gdCalls.slice(),
    note: document.getElementById('revive-note')?.textContent,
    noteHidden: document.getElementById('revive-note')?.classList.contains('is-hidden'),
  }));
  check(
    '未完整观看不发奖：仍在失败结算、显示提示、可重试',
    afterSkip.calls[3] === 'rewarded' && afterSkip.phase === 'result' && afterSkip.outcome === 'defeat' && afterSkip.ad.revivedThisRound === false && afterSkip.noteHidden === false && afterSkip.note === 'Watch the full video to revive.',
    JSON.stringify(afterSkip),
  );

  // 完整观看（收到 SDK_REWARDED_WATCH_COMPLETE）→ 复活继续本局
  await page.evaluate(() => {
    window.__gdReward = true;
  });
  await page.click('#btn-revive');
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing', undefined, { timeout: 8000 });
  await page.waitForTimeout(80);
  const afterRevive = await page.evaluate(() => ({
    phase: window.__daodun.getSnapshot().phase,
    elapsed: window.__daodun.getSnapshot().elapsed,
    ad: window.__daodun.getAdState(),
    calls: window.__gdCalls.slice(),
    resultHidden: document.getElementById('screen-result')?.classList.contains('is-hidden'),
    hudHidden: document.getElementById('hud')?.classList.contains('is-hidden'),
  }));
  check(
    '完整观看后复活继续本局（保留时间/得分，HUD 恢复）',
    afterRevive.phase === 'playing' && afterRevive.elapsed >= firstResult.elapsed - 0.05 && afterRevive.ad.adPlaying === false && afterRevive.ad.revivedThisRound === true && afterRevive.resultHidden === true && afterRevive.hudHidden === false && afterRevive.calls[4] === 'rewarded',
    JSON.stringify(afterRevive),
  );

  // 同一局复活后再次落败：不再显示复活按钮（单局一次）
  await waitResult(page);
  const secondDefeat = await page.evaluate(() => ({
    phase: window.__daodun.getSnapshot().phase,
    btnHidden: document.getElementById('btn-revive')?.classList.contains('is-hidden'),
    ad: window.__daodun.getAdState(),
  }));
  check('同一局复活后再次落败不再显示复活按钮', secondDefeat.phase === 'result' && secondDefeat.btnHidden === true && secondDefeat.ad.revivedThisRound === true, JSON.stringify(secondDefeat));
  check('页面无运行时错误', errors.length === 0, errors.join(' | '));
  await ctx.close();
  server.close();
}

await browser.close();
if (failures.length) {
  console.error(`\n✗ ${failures.length} 项失败：\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('\n全部平台适配检查通过 ✓');
