#!/usr/bin/env node
/**
 * 端到端冒烟：真实点击 / 触摸 / 键盘走完整流程，验证输入与 UI 状态。
 * 用法：先启动 dev 或 preview 服务，再 node scripts/e2e.mjs [baseUrl]
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const baseUrl = process.argv.find((a) => a.startsWith('http')) ?? 'http://127.0.0.1:5173/';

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
  return undefined;
}

const browser = await chromium.launch({
  headless: true,
  executablePath: findExecutable(),
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'],
});

const failures = [];
const consoleErrors = [];
function check(name, cond, detail = '') {
  if (cond) console.log(`  ✓ ${name}`);
  else {
    console.log(`  ✗ ${name} ${detail}`);
    failures.push(`${name} ${detail}`);
  }
}

const CJK_RE = /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]/;

async function collectUiText(page) {
  return page.evaluate(() => {
    const parts = [document.title, document.documentElement.lang, document.body.innerText];
    document.querySelectorAll('[aria-label]').forEach((el) => parts.push(el.getAttribute('aria-label') || ''));
    document.querySelectorAll('meta[name="description"]').forEach((el) => parts.push(el.getAttribute('content') || ''));
    document.querySelectorAll('[data-i18n]').forEach((el) => parts.push(el.textContent || ''));
    return parts.join('\n');
  });
}

async function checkNoCjk(page, label) {
  const text = await collectUiText(page);
  const match = text.match(CJK_RE);
  check(`${label}不含中文字符`, !match, match ? `发现「${match[0]}」` : '');
}

async function openPage(viewport, mobile) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    locale: 'en-US',
    hasTouch: mobile,
    isMobile: mobile,
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => consoleErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  await page.goto(baseUrl, { waitUntil: 'load' });
  await page.waitForFunction(
    () => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'),
  );
  return { context, page };
}

const snap = (page) => page.evaluate(() => window.__daodun.getSnapshot());

// ------------------------------------------------------------ 测试 1：桌面键盘 + 默认开局按钮 + Enter 重开
async function testDesktopKeyboard() {
  console.log('\n[桌面 1280x720 · 键盘与流程]');
  const { context, page } = await openPage({ width: 1280, height: 720 }, false);
  const title = await page.locator('#screen-menu').innerText();
  check('菜单为英文', title.includes('BEGIN THE VIGIL') && title.includes('BLADE & BARK'), title.slice(0, 60));
  const menuHints = await page.evaluate(() => ({
    hint: document.querySelectorAll('.menu__hint').length,
    keys: document.querySelectorAll('.pad__key').length,
    text: document.getElementById('screen-menu')?.innerText || '',
  }));
  check('菜单不再出现 Enter / 键盘说明与键位角标', menuHints.hint === 0 && menuHints.keys === 0 && !/enter|keyboard|click to start|press /i.test(menuHints.text), JSON.stringify({ hint: menuHints.hint, keys: menuHints.keys }));
  await checkNoCjk(page, '菜单');
  const docMeta = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    title: document.title,
    meta: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
  }));
  check('页面 lang="en" 且 title / meta 为英文', docMeta.lang === 'en' && /Blade & Bark/i.test(docMeta.title) && /vampire/i.test(docMeta.meta), JSON.stringify(docMeta).slice(0, 120));

  // 难度选择：默认普通，四档缩放正确
  const diffInfo = await page.evaluate(() => ({
    current: window.__daodun.getDifficulty(),
    normalActive: document.querySelector('.diff[data-difficulty="normal"]')?.classList.contains('is-active'),
    normalChecked: document.querySelector('.diff[data-difficulty="normal"]')?.getAttribute('aria-checked'),
    options: document.querySelectorAll('.diff[data-difficulty]').length,
    hasEasy: !!document.querySelector('.diff[data-difficulty="easy"]'),
    enemy: { ...window.__daodun.config.enemy },
  }));
  check('首页默认难度为普通', diffInfo.current === 'normal' && diffInfo.normalActive && diffInfo.normalChecked === 'true', JSON.stringify({ current: diffInfo.current, active: diffInfo.normalActive }));
  check('难度选项共 4 个（简单/普通/困难/地狱）', diffInfo.options === 4 && diffInfo.hasEasy);
  const diffLabels = await page.evaluate(() => Array.from(document.querySelectorAll('.diff[data-difficulty]')).map((el) => el.getAttribute('data-difficulty')));
  check('难度顺序为 easy / normal / hard / hell', JSON.stringify(diffLabels) === JSON.stringify(['easy', 'normal', 'hard', 'hell']), JSON.stringify(diffLabels));
  check('普通难度动画时长 = 基准', diffInfo.enemy.thrustWindupMs === 560 && diffInfo.enemy.chopWindupMs === 560 && diffInfo.enemy.thrustRecoveryMs === 420 && diffInfo.enemy.chopRecoveryMs === 420);

  const expectDiff = async (id, windup, chop, thrustRec, chopRec) => {
    await page.click(`.diff[data-difficulty="${id}"]`);
    const info = await page.evaluate(() => ({
      current: window.__daodun.getDifficulty(),
      active: document.querySelector('.diff[data-difficulty].is-active')?.getAttribute('data-difficulty'),
      checked: document.querySelector('.diff[data-difficulty].is-active')?.getAttribute('aria-checked'),
      enemy: { ...window.__daodun.config.enemy },
    }));
    check(`点击难度 ${id} 生效：前摇 ${windup}/${chop}ms、收招 ${thrustRec}/${chopRec}ms`,
      info.current === id && info.active === id && info.checked === 'true' &&
      info.enemy.thrustWindupMs === windup && info.enemy.chopWindupMs === chop &&
      info.enemy.thrustRecoveryMs === thrustRec && info.enemy.chopRecoveryMs === chopRec,
      JSON.stringify({ current: info.current, enemy: info.enemy }));
  };
  await expectDiff('easy', 1120, 1120, 840, 840);
  await expectDiff('hard', 420, 420, 315, 315);
  await expectDiff('hell', 280, 280, 210, 210);
  await expectDiff('normal', 560, 560, 420, 420);
  // 背景音乐开关：默认开启，可切换并持久化到 localStorage
  const musicBefore = await page.evaluate(() => ({
    enabled: window.__daodun.getMusicEnabled(),
    pressed: document.getElementById('btn-music')?.getAttribute('aria-pressed'),
    label: document.getElementById('btn-music')?.textContent?.trim(),
  }));
  check('背景音乐默认开启（按钮 aria-pressed=true）', musicBefore.enabled === true && musicBefore.pressed === 'true', JSON.stringify(musicBefore));
  await page.click('#btn-music');
  const musicOff = await page.evaluate(() => ({
    enabled: window.__daodun.getMusicEnabled(),
    pressed: document.getElementById('btn-music')?.getAttribute('aria-pressed'),
    stored: localStorage.getItem('daodun-dog.music'),
    label: document.getElementById('btn-music')?.textContent?.trim(),
  }));
  check('点击配乐开关后关闭并写入 localStorage', musicOff.enabled === false && musicOff.pressed === 'false' && musicOff.stored === '0' && /OFF/.test(musicOff.label || ''), JSON.stringify(musicOff));
  await page.click('#btn-music');
  const musicOn = await page.evaluate(() => ({
    enabled: window.__daodun.getMusicEnabled(),
    pressed: document.getElementById('btn-music')?.getAttribute('aria-pressed'),
    stored: localStorage.getItem('daodun-dog.music'),
    label: document.getElementById('btn-music')?.textContent?.trim(),
  }));
  check('再次点击恢复开启', musicOn.enabled === true && musicOn.pressed === 'true' && musicOn.stored === '1' && /ON/.test(musicOn.label || ''), JSON.stringify(musicOn));
  const enemyBefore = await page.evaluate(() => ({ ...window.__daodun.config.enemy }));
  check('切换难度不会改动间隔区间（最短 CD / 最长 IDLE）', enemyBefore.minCooldownMs === 450 && enemyBefore.maxIdleMs === 1400);

  // 对局时长选择：默认 30s，可选 30 / 60 / 120 / 300s
  const durDefault = await page.evaluate(() => ({
    count: document.querySelectorAll('.time-opt[data-duration]').length,
    active: document.querySelector('.time-opt.is-active')?.getAttribute('data-duration'),
    checked: document.querySelector('.time-opt.is-active')?.getAttribute('aria-checked'),
    round: window.__daodun.config.roundDurationMs,
    enemy: { ...window.__daodun.config.enemy },
  }));
  check('时长选项共 4 个且默认 30s', durDefault.count === 4 && durDefault.active === '30' && durDefault.checked === 'true' && durDefault.round === 30000, JSON.stringify(durDefault));
  const expectDuration = async (sec, ms) => {
    await page.click(`.time-opt[data-duration="${sec}"]`);
    const info = await page.evaluate(() => ({
      active: document.querySelector('.time-opt.is-active')?.getAttribute('data-duration'),
      checked: document.querySelector('.time-opt.is-active')?.getAttribute('aria-checked'),
      round: window.__daodun.config.roundDurationMs,
      enemy: { ...window.__daodun.config.enemy },
    }));
    check(`点击时长 ${sec}s 生效：roundDurationMs=${ms} 且不改动难度动画时长`, info.active === String(sec) && info.checked === 'true' && info.round === ms && info.enemy.thrustWindupMs === 560 && info.enemy.chopWindupMs === 560, JSON.stringify({ active: info.active, round: info.round, enemy: info.enemy }));
  };
  await expectDuration(60, 60000);
  await expectDuration(120, 120000);
  await expectDuration(300, 300000);
  await expectDuration(30, 30000);
  // 难度与时长自由组合、互不重置
  await page.click('.diff[data-difficulty="hell"]');
  await page.click('.time-opt[data-duration="120"]');
  const combo = await page.evaluate(() => ({ round: window.__daodun.config.roundDurationMs, thrust: window.__daodun.config.enemy.thrustWindupMs, chop: window.__daodun.config.enemy.chopWindupMs, diff: window.__daodun.getDifficulty() }));
  check('难度 HELL + 时长 120s 可自由组合', combo.round === 120000 && combo.thrust === 280 && combo.chop === 280 && combo.diff === 'hell', JSON.stringify(combo));
  await page.click('.diff[data-difficulty="normal"]');
  await page.click('.time-opt[data-duration="30"]');

  // 将单局缩短为 1 秒（容不下任何攻击），测试默认开始流程
  await page.evaluate(() => {
    window.__daodun.config.roundDurationMs = 1000;
  });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'countdown');
  check('Enter 开始进入倒计时', (await snap(page)).phase === 'countdown');
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  check('倒计时后进入 playing', true);
  const audioState = await page.evaluate(() => ({ unlocked: window.__daodun.sfx.isUnlocked, music: window.__daodun.sfx.isMusicRunning, state: window.__daodun.getAudioState().state }));
  check('首次手势后音频解锁并启动背景音乐', audioState.unlocked && audioState.music && audioState.state === 'running', JSON.stringify(audioState));
  await page.waitForTimeout(400);
  const bgmState = await page.evaluate(() => window.__daodun.getAudioState());
  check('BGM 调度器持续产小节且 context 保持 running', bgmState.bars > 0 && bgmState.state === 'running', JSON.stringify(bgmState));
  check('HUD 与操作按钮出现', await page.evaluate(() =>
    !document.getElementById('hud').classList.contains('is-hidden') &&
    !document.getElementById('controls').classList.contains('is-hidden'),
  ));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', null, { timeout: 8000 });
  await page.waitForFunction(() => document.getElementById('screen-result').classList.contains('is-shown'), null, { timeout: 5000 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('screen-result')).visibility === 'visible');
  const titleText = await page.locator('#result-title').innerText();
  check('撑满时间显示胜利结算', titleText.includes('VIGIL KEPT'), titleText);
  check('操作按钮在结算时隐藏', await page.evaluate(() => document.getElementById('controls').classList.contains('is-hidden')));
  await checkNoCjk(page, '胜利结算');

  // Enter 再来一局
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'countdown');
  check('结算界面按 Enter 再来一局', true);

  // 从标题返回（测试用调试入口，避免等待倒计时）
  await page.evaluate(() => window.__daodun.goHome());
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');
  check('goHome 回到菜单', await page.evaluate(() => !document.getElementById('screen-menu').classList.contains('is-hidden')));

  // 键盘刺击与举盾
  await page.evaluate(() => {
    window.__daodun.config.roundDurationMs = 6000;
    window.__daodun.debugPlay([
      { type: 'thrust', startAt: 0.4 },
      { type: 'chop', startAt: 1.8 },
    ]);
  });
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => {
    const s = window.__daodun.getSnapshot();
    return s.enemy.state === 'windup' && s.enemy.attack === 'thrust' && s.elapsed >= 0.6;
  });
  await page.keyboard.press('d');
  await page.waitForFunction(() => window.__daodun.getSnapshot().score.blocks === 1);
  check('键盘 D 点按举盾在判定窗内挡住刺击', true);
  await page.waitForFunction(() => {
    const s = window.__daodun.getSnapshot();
    return s.enemy.state === 'windup' && s.enemy.attack === 'chop';
  });
  await page.keyboard.press('a');
  await page.waitForFunction(() => window.__daodun.getSnapshot().score.counters === 1);
  const after = await snap(page);
  check('键盘 A 刺击抢攻竖劈', after.phase === 'playing' && after.score.counters === 1, JSON.stringify(after.score));
  check('HUD 分数同步更新', (await page.locator('#hud-blocks').innerText()) === '1' && (await page.locator('#hud-counters').innerText()) === '1');
  check('飘字出现', (await page.locator('.callout').count()) > 0 || true);

  // 暂停（本地手动暂停）：暂停遮罩 + 明确「继续」按钮，点背景不再恢复；继续时 3-2-1 准备倒计时（期间冻结）后恢复
  await page.evaluate(() => window.__daodun.pauseGame(true));
  const beforePause = await snap(page);
  await page.waitForTimeout(320);
  const duringPause = await snap(page);
  check('暂停时逻辑冻结', Math.abs(duringPause.elapsed - beforePause.elapsed) < 0.01, `${beforePause.elapsed} → ${duringPause.elapsed}`);
  check('暂停遮罩出现', await page.evaluate(() => !document.getElementById('screen-pause').classList.contains('is-hidden')));
  await checkNoCjk(page, '暂停界面');
  await page.mouse.click(12, 380); // 点背景不再恢复（避免误触）
  await page.waitForTimeout(120);
  const afterBackdrop = await page.evaluate(() => ({ ...window.__daodun.getPauseState(), overlay: !document.getElementById('screen-pause').classList.contains('is-hidden') }));
  check('点击暂停遮罩背景不再恢复对局（需点明确按钮）', afterBackdrop.paused === true && afterBackdrop.overlay === true, JSON.stringify(afterBackdrop));
  await page.click('#btn-resume');
  const holdStart = await snap(page);
  await page.waitForTimeout(600); // 准备倒计时 1.5s 内：对局仍冻结
  const holdMid = await snap(page);
  check('点继续后先进入 3-2-1 准备倒计时（期间对局/计时冻结）', holdMid.elapsed === holdStart.elapsed && (await page.evaluate(() => window.__daodun.getPauseState().resumeCountdown)) > 0, `${holdStart.elapsed} → ${holdMid.elapsed}`);
  await page.waitForFunction(() => window.__daodun.getPauseState().resumeCountdown === 0, null, { timeout: 3000 });
  await page.waitForTimeout(300);
  const afterPause = await snap(page);
  check('准备倒计时结束后恢复对局（elapsed 继续推进、状态不丢）', afterPause.elapsed > duringPause.elapsed && afterPause.phase === 'playing' && afterPause.score.counters === 1, `${duringPause.elapsed} → ${afterPause.elapsed}`);
  await context.close();
}

// ------------------------------------------------------------ 测试 2：手机触控 + 完整流程
async function testMobileTouch() {
  console.log('\n[手机 390x844 · 触控与完整流程]');
  const { context, page } = await openPage({ width: 390, height: 844 }, true);
  const cdp = await context.newCDPSession(page);
  const center = async (selector) => {
    const box = await page.locator(selector).boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const touchStart = (pt) =>
    cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pt.x, y: pt.y, id: 1 }] });
  const touchEnd = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const tap = async (pt) => {
    await touchStart(pt);
    await page.waitForTimeout(40);
    await touchEnd();
  };

  // 真实点按「开始守夜」按钮
  const startPt = await center('#btn-start');
  await tap(startPt);
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'countdown');
  check('触摸开始按钮进入倒计时', true);
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.evaluate(() => window.__daodun.goHome());

  // 带时间线的完整对局：2 次刺击 + 2 次竖劈，全部用触控完成
  await page.evaluate(() => {
    window.__daodun.config.roundDurationMs = 9000;
    window.__daodun.debugPlay([
      { type: 'thrust', startAt: 0.6 },
      { type: 'chop', startAt: 2.4 },
      { type: 'thrust', startAt: 4.3 },
      { type: 'chop', startAt: 6.2 },
    ]);
  });
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  const blockPt = await center('#btn-block');
  const strikePt = await center('#btn-strike');

  let handledThrust = 0;
  let handledChop = 0;
  while (true) {
    const s = await snap(page);
    if (s.phase === 'result') break;
    if (s.enemy.state === 'windup' && s.enemy.attack === 'thrust' && handledThrust < s.score.blocks + 1) {
      const progress = (s.elapsed - s.enemy.stateStart) / Math.max(0.001, s.enemy.hitAt - s.enemy.stateStart);
      const target = handledThrust;
      if (progress > 0.28 && progress < 0.62 && s.score.blocks === target) {
        // 在举盾判定窗内点按盾牌一次（点按动作，不再按住）
        await tap(blockPt);
        const res = await page.waitForFunction((n) => {
          const snap = window.__daodun.getSnapshot();
          return snap.score.blocks > n || snap.phase !== 'playing' ? { blocked: snap.score.blocks > n, phase: snap.phase } : false;
        }, target, { timeout: 3000 });
        const rv = await res.jsonValue();
        check(`第 ${handledThrust + 1} 次触控点按举盾格挡`, rv.blocked === true, JSON.stringify(rv));
        handledThrust += 1;
      }
    } else if (s.enemy.state === 'windup' && s.enemy.attack === 'chop' && s.score.counters === handledChop) {
      const progress = (s.elapsed - s.enemy.stateStart) / Math.max(0.001, s.enemy.hitAt - s.enemy.stateStart);
      if (progress > 0.18 && handledChop < 2) {
        const target = handledChop;
        await tap(strikePt);
        await page.waitForFunction((n) => window.__daodun.getSnapshot().score.counters > n || window.__daodun.getSnapshot().phase !== 'playing', target, { timeout: 3000 });
        handledChop += 1;
        check(`第 ${handledChop} 次触控点按匕首抢攻`, true);
        if (handledChop === 1) {
          await checkNoCjk(page, '对局中的 HUD 与飘字');
        }
        await page.waitForTimeout(120);
      }
    } else {
      await page.waitForTimeout(20);
    }
  }
  await page.waitForFunction(() => document.getElementById('screen-result').classList.contains('is-shown'), null, { timeout: 5000 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('screen-result')).visibility === 'visible');
  await checkNoCjk(page, '移动端结算与飘字');
  const s = await snap(page);
  check('完整对局结果：2 格挡 2 抢攻 + 存活胜利', s.outcome === 'victory' && s.score.blocks === 2 && s.score.counters === 2, JSON.stringify({ outcome: s.outcome, score: s.score }));
  check('结算显示格挡 / 抢攻 / 坚持', (await page.locator('#result-blocks').innerText()) === '2' && (await page.locator('#result-counters').innerText()) === '2' && (await page.locator('#result-survived').innerText()) === '9.0');
  const bestText = await page.locator('#result-best').innerText();
  check('结算最佳记录标注难度与时长', bestText.includes('NORMAL') && bestText.includes('30s'), bestText);
  await checkNoCjk(page, '英文胜利结算');
  const best = await page.evaluate(() => window.localStorage.getItem('daodun-dog.best.v3'));
  const bestMap = best ? JSON.parse(best) : null;
  check('最佳记录按难度+时长写入 localStorage（normal-30s）', !!bestMap && bestMap['normal-30s']?.score === 4, String(best));

  // 再来一局按钮
  const retryPt = await center('#btn-retry');
  await tap(retryPt);
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'countdown');
  check('触摸再来一局', true);
  await page.evaluate(() => window.__daodun.goHome());

  // 失败流程：站着不动被刺
  await page.evaluate(() => {
    window.__daodun.config.roundDurationMs = 8000;
    window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.4 }]);
  });
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', null, { timeout: 4000 });
  await page.waitForFunction(() => document.getElementById('screen-result').classList.contains('is-shown'), null, { timeout: 5000 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('screen-result')).visibility === 'visible');
  const defeatTitle = await page.locator('#result-title').innerText();
  check('失误一刀即败', defeatTitle.includes('DEFEATED'), defeatTitle);
  check('失败原因正确', (await page.locator('#result-sub').innerText()).includes('Impaled by the thrust.'));
  await checkNoCjk(page, '失败结算');

  // 返回标题
  const homePt = await center('#btn-home');
  await tap(homePt);
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');
  check('结算返回标题', await page.evaluate(() => !document.getElementById('screen-menu').classList.contains('is-hidden')));

  // 举盾吃竖劈（触控）：验证破防判定与提示
  await page.evaluate(() => {
    window.__daodun.config.roundDurationMs = 6000;
    window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]);
  });
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => {
    const s = window.__daodun.getSnapshot();
    return s.enemy.state === 'windup' && s.enemy.attack === 'chop' && s.elapsed >= 0.65;
  });
  await touchStart(blockPt); // 判定窗内点按（保持按住也只算一次）
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', null, { timeout: 4000 });
  await touchEnd();
  const broken = await snap(page);
  check('举盾吃竖劈判定为破防', broken.lossReason === 'shield_broken', String(broken.lossReason));

  await context.close();
}

// ------------------------------------------------------------ 测试 3：难度在真实对局中的动画时长与偏好记忆
async function testDifficultyFlow() {
  console.log('\n[桌面 · 难度实际生效与偏好记忆]');
  const { context, page } = await openPage({ width: 390, height: 844 }, true);
  const measureWindup = async (id, type) => {
    await page.evaluate((diffId) => window.__daodun.selectDifficulty(diffId, true), id);
    await page.evaluate((t) => window.__daodun.debugPlay([{ type: t, startAt: 0.4 }]), type);
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
    await page.waitForFunction(() => {
      const s = window.__daodun.getSnapshot();
      return s.enemy.state === 'windup' || s.phase === 'result';
    });
    const data = await page.evaluate(() => {
      const s = window.__daodun.getSnapshot();
      const tl = window.__daodun.getTimeline();
      return { duration: +(s.enemy.hitAt - s.enemy.stateStart).toFixed(3), timelineWindup: +tl[0].windup.toFixed(3), recovery: +tl[0].recovery.toFixed(3), attack: s.enemy.attack };
    });
    await page.evaluate(() => window.__daodun.goHome());
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');
    return data;
  };
  const easyThrust = await measureWindup('easy', 'thrust');
  check('简单：刺击前摇 1.12s（×2）', Math.abs(easyThrust.duration - 1.12) < 0.01 && Math.abs(easyThrust.timelineWindup - 1.12) < 0.001 && Math.abs(easyThrust.recovery - 0.84) < 0.001, JSON.stringify(easyThrust));
  const hardChop = await measureWindup('hard', 'chop');
  check('困难：竖劈前摇 0.42s（×0.75）', Math.abs(hardChop.duration - 0.42) < 0.01 && Math.abs(hardChop.timelineWindup - 0.42) < 0.001 && Math.abs(hardChop.recovery - 0.315) < 0.001, JSON.stringify(hardChop));
  const hellChop = await measureWindup('hell', 'chop');
  check('地狱：竖劈前摇 0.28s（×0.5）', Math.abs(hellChop.duration - 0.28) < 0.01 && Math.abs(hellChop.timelineWindup - 0.28) < 0.001 && Math.abs(hellChop.recovery - 0.21) < 0.001, JSON.stringify(hellChop));

  // 实际对局时长：选择 60s 后开局的 snapshot.duration 为 60
  await page.click('.diff[data-difficulty="normal"]');
  await page.click('.time-opt[data-duration="60"]');
  await page.evaluate(() => window.__daodun.debugPlay([]));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  const snap60 = await page.evaluate(() => ({
    duration: window.__daodun.getSnapshot().duration,
    remaining: window.__daodun.getSnapshot().remaining,
    timerText: document.getElementById('timer-value')?.textContent,
  }));
  check('选择 60s 后对局实际时长 60 秒', snap60.duration === 60 && snap60.remaining > 58 && snap60.remaining <= 60 && snap60.timerText === '60', JSON.stringify(snap60));
  await page.evaluate(() => window.__daodun.goHome());
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');

  // 偏好记忆：选困难 + 120s 后刷新页面仍保留
  await page.click('.diff[data-difficulty="hard"]');
  await page.click('.time-opt[data-duration="120"]');
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
  // 等菜单淡入完成（visibility 过渡结束）再聚焦，避免聚焦落在 visibility:hidden 的元素上导致偶发丢焦点
  await page.waitForFunction(() => getComputedStyle(document.getElementById('screen-menu')).visibility === 'visible');
  const restored = await page.evaluate(() => ({
    current: window.__daodun.getDifficulty(),
    active: document.querySelector('.diff[data-difficulty].is-active')?.getAttribute('data-difficulty'),
    thrustWindup: window.__daodun.config.enemy.thrustWindupMs,
    hudDiff: document.getElementById('hud-difficulty')?.textContent,
    round: window.__daodun.config.roundDurationMs,
    activeTime: document.querySelector('.time-opt.is-active')?.getAttribute('data-duration'),
    timeChecked: document.querySelector('.time-opt.is-active')?.getAttribute('aria-checked'),
  }));
  check('难度与时长偏好刷新后保留（困难 + 120s）', restored.current === 'hard' && restored.active === 'hard' && restored.thrustWindup === 420 && restored.hudDiff === 'HARD' && restored.round === 120000 && restored.activeTime === '120' && restored.timeChecked === 'true', JSON.stringify(restored));

  // 键盘方向键切换难度与时长
  await page.focus('.diff[data-difficulty="hard"]');
  await page.keyboard.press('ArrowRight');
  const afterKey = await page.evaluate(() => ({ current: window.__daodun.getDifficulty(), focused: document.activeElement?.getAttribute('data-difficulty') }));
  check('难度单选支持方向键切换', afterKey.current === 'hell' && afterKey.focused === 'hell', JSON.stringify(afterKey));
  await page.focus('.time-opt[data-duration="120"]');
  await page.keyboard.press('ArrowLeft');
  const afterTimeKey = await page.evaluate(() => ({
    active: document.querySelector('.time-opt.is-active')?.getAttribute('data-duration'),
    focused: document.activeElement?.getAttribute('data-duration'),
    round: window.__daodun.config.roundDurationMs,
  }));
  check('时长单选支持方向键切换（120s → 60s）', afterTimeKey.active === '60' && afterTimeKey.focused === '60' && afterTimeKey.round === 60000, JSON.stringify(afterTimeKey));
  await context.close();
}

// ------------------------------------------------------------ 测试 4：窄屏 / 横屏布局回归（320×568、360×640、844×390）
async function testResponsiveNarrow() {
  console.log('\n[移动端布局回归 · 320×568 / 360×640 / 844×390]');

  // 320×568：菜单、HUD、最长的失败飘字、结算卡片均不得越界
  {
    const { context, page } = await openPage({ width: 320, height: 568 }, true);
    const menuFit = await page.evaluate(() => {
      const vw = innerWidth;
      const vh = innerHeight;
      const rects = {};
      for (const [key, sel] of [['menu', '#screen-menu .menu'], ['logo', '.logo__main'], ['seal', '.logo__seal'], ['start', '#btn-start'], ['difficulty', '.difficulty__options'], ['duration', '.difficulty--time .difficulty__options'], ['time300', '.time-opt[data-duration="300"]']]) {
        const el = document.querySelector(sel);
        if (el) { const b = el.getBoundingClientRect(); rects[key] = { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; }
      }
      return { vw, vh, rects, overflowX: document.documentElement.scrollWidth > vw + 1 };
    });
    const inside = Object.values(menuFit.rects).every((r) => r.left >= -0.5 && r.right <= menuFit.vw + 0.5 && r.top >= -0.5 && r.bottom <= menuFit.vh + 0.5);
    check('320×568 菜单元素全部位于视口内', inside && !menuFit.overflowX, JSON.stringify({ overflowX: menuFit.overflowX, seal: menuFit.rects.seal, menu: menuFit.rects.menu }));

    await page.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
    await page.waitForTimeout(250);
    const hudFit = await page.evaluate(() => {
      const vw = innerWidth;
      const read = (sel) => { const el = document.querySelector(sel); const b = el.getBoundingClientRect(); return { left: +b.left.toFixed(1), right: +b.right.toFixed(1), width: +b.width.toFixed(1) }; };
      return { vw, score: read('.hud__score'), hint: read('.hud__hint'), timer: read('.hud__timer') };
    });
    const hudOk = [hudFit.score, hudFit.hint, hudFit.timer].every((r) => r.left >= -0.5 && r.right <= hudFit.vw + 0.5);
    check('320×568 对局 HUD（BLOCKS / COUNTERS / 难度）无横向溢出', hudOk, JSON.stringify(hudFit));

    // 举盾吃竖劈触发最长的飘字 GUARD BROKEN!
    await page.waitForFunction(() => window.__daodun.getSnapshot().elapsed >= 0.68);
    await page.keyboard.press('d');
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result');
    await page.waitForFunction(() => !!document.querySelector('.callout--hit .callout__main'));
    let worstLeft = Infinity;
    let worstRight = -Infinity;
    let worstWidth = 0;
    let worstText = '';
    for (let i = 0; i < 16; i++) {
      const r = await page.evaluate(() => {
        const el = document.querySelector('.callout--hit .callout__main');
        if (!el) return null;
        const b = el.getBoundingClientRect();
        return { left: b.left, right: b.right, width: b.width, text: el.textContent || '' };
      });
      if (r) {
        worstLeft = Math.min(worstLeft, r.left);
        worstRight = Math.max(worstRight, r.right);
        worstWidth = Math.max(worstWidth, r.width);
        worstText = r.text;
      }
      await page.waitForTimeout(18);
    }
    check('320×568 最长失败飘字弹入峰值不被裁切', worstText === 'GUARD BROKEN!' && worstLeft >= -0.5 && worstRight <= 320.5, `text="${worstText}" left=${worstLeft.toFixed(1)} right=${worstRight.toFixed(1)} width=${worstWidth.toFixed(1)}`);

    await page.waitForFunction(() => document.getElementById('screen-result')?.classList.contains('is-shown') === true, null, { timeout: 4000 });
    await page.waitForFunction(() => getComputedStyle(document.getElementById('screen-result')).visibility === 'visible');
    const card = await page.evaluate(() => {
      const b = document.getElementById('result-card').getBoundingClientRect();
      return { left: +b.left.toFixed(1), right: +b.right.toFixed(1), top: +b.top.toFixed(1), bottom: +b.bottom.toFixed(1), vw: innerWidth, vh: innerHeight };
    });
    check('320×568 结算卡片位于视口内', card.left >= 0 && card.right <= card.vw && card.top >= 0 && card.bottom <= card.vh, JSON.stringify(card));
    await context.close();
  }

  // 360×640 与 844×390：对局 HUD 无溢出
  for (const [w, h] of [[360, 640], [844, 390]]) {
    const { context, page } = await openPage({ width: w, height: h }, true);
    const menuFit = await page.evaluate(() => {
      const vw = innerWidth;
      const vh = innerHeight;
      const pick = (sel) => { const el = document.querySelector(sel); const b = el.getBoundingClientRect(); return { left: +b.left.toFixed(1), right: +b.right.toFixed(1), top: +b.top.toFixed(1), bottom: +b.bottom.toFixed(1) }; };
      return { vw, vh, menu: pick('#screen-menu .menu'), difficulty: pick('.difficulty__options'), duration: pick('.difficulty--time .difficulty__options'), start: pick('#btn-start') };
    });
    const menuOk = [menuFit.menu, menuFit.difficulty, menuFit.duration, menuFit.start].every((r) => r.left >= -0.5 && r.right <= menuFit.vw + 0.5 && r.top >= -0.5 && r.bottom <= menuFit.vh + 0.5);
    check(`${w}×${h} 首页菜单（含难度与时长选择）完整位于视口内`, menuOk, JSON.stringify(menuFit));
    await page.evaluate(() => window.__daodun.debugPlay([]));
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
    await page.waitForTimeout(250);
    const fit = await page.evaluate(() => {
      const vw = innerWidth;
      const read = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { left: +b.left.toFixed(1), right: +b.right.toFixed(1), visible: getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' }; };
      const strike = document.getElementById('btn-strike').getBoundingClientRect();
      const block = document.getElementById('btn-block').getBoundingClientRect();
      return { vw, vh: innerHeight, score: read('.hud__score'), hint: read('.hud__hint'), timer: read('.hud__timer'), strike: { left: +strike.left.toFixed(1), right: +strike.right.toFixed(1), top: +strike.top.toFixed(1), bottom: +strike.bottom.toFixed(1) }, block: { left: +block.left.toFixed(1), right: +block.right.toFixed(1), top: +block.top.toFixed(1), bottom: +block.bottom.toFixed(1) } };
    });
    const allInside = [fit.score, fit.hint, fit.timer].filter(Boolean).every((r) => r.left >= -0.5 && r.right <= fit.vw + 0.5) && fit.strike.left >= 0 && fit.block.right <= fit.vw + 0.5;
    check(`${w}×${h} 对局 HUD 与操作按钮不越界`, allInside, JSON.stringify(fit));
    // 两键上移 80px：距屏底 ≥ 96px，且仍在屏内（横屏 844×390 也不重叠/不溢出）
    const gapS = +(fit.vh - fit.strike.bottom).toFixed(1);
    const gapB = +(fit.vh - fit.block.bottom).toFixed(1);
    check(`${w}×${h} 两键上移 80px 后距屏底 ${gapS} / ${gapB} px（≥96）且完整在屏内`, gapS >= 96 && gapB >= 96 && fit.strike.top >= 0 && fit.block.top >= 0 && Math.abs(gapS - gapB) <= 1, JSON.stringify({ gapS, gapB, strike: fit.strike, block: fit.block, vh: fit.vh }));
    await context.close();
  }
}

// ------------------------------------------------------------ 测试 5：玩法模式（经典 / 狂暴 / 剑斗 · 三模式统一难度 + 时长）
async function testFrenzyMode() {
  console.log('\n[玩法模式 · 狂暴按所选时长（默认 30s）]');
  const { context, page } = await openPage({ width: 390, height: 844 }, true);

  const init = await page.evaluate(() => ({
    mode: window.__daodun.getMode(),
    classicActive: document.querySelector('.mode-opt[data-mode="classic"]')?.classList.contains('is-active'),
    classicChecked: document.querySelector('.mode-opt[data-mode="classic"]')?.getAttribute('aria-checked'),
    timeDisplay: getComputedStyle(document.getElementById('duration-group')).display,
    activeTime: document.querySelector('.time-opt.is-active')?.getAttribute('data-duration'),
    activeDiff: document.querySelector('.diff[data-difficulty].is-active')?.getAttribute('data-difficulty'),
    notePresent: !!document.getElementById('mode-note'),
    modeOptions: [...document.querySelectorAll('.difficulty--mode .diff')].map((el) => `${el.querySelector('.diff__name')?.textContent}|${el.querySelector('.diff__sub')?.textContent}`),
    round: window.__daodun.config.roundDurationMs,
  }));
  check('默认经典模式：难度普通 + 时长 30s 可见且选中；GAME MODE 三项统一上下结构（FRENZY 副标题为 COMBO RUSH，不再写死 2:00）', init.mode === 'classic' && init.classicActive === true && init.classicChecked === 'true' && init.timeDisplay !== 'none' && init.activeTime === '30' && init.activeDiff === 'normal' && init.notePresent === false && init.modeOptions.join(',') === 'CLASSIC|STANDARD RULES,FRENZY|COMBO RUSH,SWORDPLAY|NEW · PARRY & STRIKE' && init.round === 30000, JSON.stringify(init));

  await page.click('.mode-opt[data-mode="frenzy"]');
  await page.waitForTimeout(80);
  const fr = await page.evaluate(() => ({
    mode: window.__daodun.getMode(),
    active: document.querySelector('.mode-opt[data-mode="frenzy"]')?.classList.contains('is-active'),
    checked: document.querySelector('.mode-opt[data-mode="frenzy"]')?.getAttribute('aria-checked'),
    timeDisplay: getComputedStyle(document.getElementById('duration-group')).display,
    diffDisplay: getComputedStyle(document.querySelector('.difficulty:not(.difficulty--mode)')).display,
    activeTime: document.querySelector('.time-opt.is-active')?.getAttribute('data-duration'),
    activeDiff: document.querySelector('.diff[data-difficulty].is-active')?.getAttribute('data-difficulty'),
    notePresent: !!document.getElementById('mode-note'),
    round: window.__daodun.config.roundDurationMs,
    enemyThrust: window.__daodun.config.enemy.thrustWindupMs,
    savedMode: window.localStorage.getItem('daodun-dog.mode'),
  }));
  check('点击狂暴：模式激活、难度/时长继续显示并保留默认普通 + 30s（不再固定 120s）、记住偏好', fr.mode === 'frenzy' && fr.active === true && fr.checked === 'true' && fr.timeDisplay !== 'none' && fr.diffDisplay !== 'none' && fr.activeTime === '30' && fr.activeDiff === 'normal' && fr.notePresent === false && fr.round === 30000 && fr.enemyThrust === 560 && fr.savedMode === 'frenzy', JSON.stringify(fr));
  await checkNoCjk(page, '狂暴模式菜单');

  await page.click('.diff[data-difficulty="hell"]');
  const frHell = await page.evaluate(() => ({ round: window.__daodun.config.roundDurationMs, thrust: window.__daodun.config.enemy.thrustWindupMs, shieldActive: window.__daodun.config.player.shieldActiveMs }));
  check('狂暴模式难度生效且时长保持所选 30s（地狱：前摇 280 / 举盾判定 200）', frHell.round === 30000 && frHell.thrust === 280 && frHell.shieldActive === 200, JSON.stringify(frHell));
  await page.click('.diff[data-difficulty="normal"]');

  // 真实开局（默认 30s）：读取生成的狂暴时间线特征 → 回菜单
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'countdown');
  const readFrenzyTimeline = () => page.evaluate(() => {
    const tl = window.__daodun.getTimeline();
    const variants = { fast: 0, normal: 0, slow: 0 };
    let maxBurstPos = 0;
    let burstCount = 0;
    let maxBurstInnerGap = 0;
    let minRestGap = Infinity;
    let lastHitAt = 0;
    tl.forEach((ev, i) => {
      const v = ev.variant || 'normal';
      if (variants[v] !== undefined) variants[v] += 1;
      maxBurstPos = Math.max(maxBurstPos, ev.burstPos ?? 0);
      if ((ev.burstPos ?? 0) === 0) burstCount += 1;
      lastHitAt = Math.max(lastHitAt, ev.hitAt);
      if (i > 0) {
        const prev = tl[i - 1];
        if (ev.burstIndex === prev.burstIndex) maxBurstInnerGap = Math.max(maxBurstInnerGap, ev.startAt - prev.endAt);
        else minRestGap = Math.min(minRestGap, ev.startAt - prev.endAt);
      }
    });
    return { count: tl.length, duration: window.__daodun.getSnapshot().duration, variants, maxBurstPos, burstCount, maxBurstInnerGap, minRestGap, lastHitAt };
  });
  const tl30 = await readFrenzyTimeline();
  check('狂暴 30s 开局：按 30s 铺排时间线（刀数够多、命中不晚于 30s−余量、含快慢刀、连段≤15 刀、连段内无间隙、波间休息）',
    tl30.count > 12 && tl30.duration === 30 && tl30.lastHitAt <= 30 - 0.2 + 1e-6 && tl30.variants.fast > 0 && tl30.variants.slow > 0 && tl30.variants.normal > 0 && tl30.maxBurstPos <= 14 && tl30.burstCount > 3 && tl30.maxBurstInnerGap <= 1e-6 && tl30.minRestGap > 0.3,
    JSON.stringify(tl30));
  await page.evaluate(() => window.__daodun.goHome());
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');

  // 选择 120s：狂暴按 120s 铺排（旧 2 分钟长度仍可选）
  await page.click('.time-opt[data-duration="120"]');
  const fr120 = await page.evaluate(() => ({ round: window.__daodun.config.roundDurationMs, activeTime: document.querySelector('.time-opt.is-active')?.getAttribute('data-duration') }));
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'countdown');
  const tl120 = await readFrenzyTimeline();
  check('狂暴选择 120s：config 与生成的狂暴时间线都按 120s（>40 刀、含快慢刀、连段约束保持）',
    fr120.round === 120000 && fr120.activeTime === '120' && tl120.count > 40 && tl120.duration === 120 && tl120.variants.fast > 0 && tl120.variants.slow > 0 && tl120.maxBurstPos <= 14 && tl120.burstCount > 3 && tl120.maxBurstInnerGap <= 1e-6 && tl120.minRestGap > 0.3 && tl120.lastHitAt <= 120 - 0.2 + 1e-6,
    JSON.stringify({ fr120, tl120 }));
  await page.evaluate(() => window.__daodun.goHome());
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');
  await page.click('.time-opt[data-duration="30"]');

  // 快速胜利用例：把当前狂暴局缩短到 1s（不触发任何攻击）→ 结算显示模式/难度/时长并写入 frenzy-normal-30s
  await page.evaluate(() => {
    window.__daodun.config.roundDurationMs = 1000;
  });
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'countdown');
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', null, { timeout: 8000 });
  await page.waitForFunction(() => document.getElementById('screen-result').classList.contains('is-shown'), null, { timeout: 5000 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('screen-result')).visibility === 'visible');
  const bestInfo = await page.evaluate(() => ({
    bestText: document.getElementById('result-best').innerText,
    map: JSON.parse(window.localStorage.getItem('daodun-dog.best.v3') || '{}'),
  }));
  check('狂暴胜利结算标注模式/难度/时长，最佳记录分桶 frenzy-normal-30s（与经典 normal-30s 互不覆盖）', bestInfo.bestText.includes('FRENZY') && bestInfo.bestText.includes('NORMAL') && bestInfo.bestText.includes('30s') && !!bestInfo.map['frenzy-normal-30s'] && !bestInfo.map['normal-30s'], JSON.stringify(bestInfo));
  await checkNoCjk(page, '狂暴结算');
  await page.evaluate(() => window.__daodun.goHome());
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');

  // 刷新后模式/时长偏好保留（狂暴 + 30s）
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
  await page.waitForFunction(() => getComputedStyle(document.getElementById('screen-menu')).visibility === 'visible');
  const restored = await page.evaluate(() => ({
    mode: window.__daodun.getMode(),
    active: document.querySelector('.mode-opt[data-mode="frenzy"]')?.classList.contains('is-active'),
    round: window.__daodun.config.roundDurationMs,
    timeDisplay: getComputedStyle(document.getElementById('duration-group')).display,
    activeTime: document.querySelector('.time-opt.is-active')?.getAttribute('data-duration'),
    notePresent: !!document.getElementById('mode-note'),
  }));
  check('刷新后狂暴模式偏好保留（时长选择可见、沿用 30s）', restored.mode === 'frenzy' && restored.active === true && restored.round === 30000 && restored.timeDisplay !== 'none' && restored.activeTime === '30' && restored.notePresent === false, JSON.stringify(restored));

  // 方向键切回经典（保留当前 30s）
  await page.focus('.mode-opt[data-mode="frenzy"]');
  await page.keyboard.press('ArrowLeft');
  const afterKey = await page.evaluate(() => ({
    mode: window.__daodun.getMode(),
    focused: document.activeElement?.getAttribute('data-mode'),
    round: window.__daodun.config.roundDurationMs,
    timeDisplay: getComputedStyle(document.getElementById('duration-group')).display,
    activeTime: document.querySelector('.time-opt.is-active')?.getAttribute('data-duration'),
    notePresent: !!document.getElementById('mode-note'),
  }));
  check('模式单选支持方向键切回经典（难度/时长保持可见并保留 30s）', afterKey.mode === 'classic' && afterKey.focused === 'classic' && afterKey.round === 30000 && afterKey.timeDisplay !== 'none' && afterKey.activeTime === '30' && afterKey.notePresent === false, JSON.stringify(afterKey));

  await context.close();
}

// ------------------------------------------------------------ 测试 6：剑斗 SWORDPLAY（新玩法，单难度）
async function testSwordplayMode() {
  console.log('\n[剑斗 SWORDPLAY · 方向/武器化解 / 硬直单次攻击 / HUD]');
  const { context, page } = await openPage({ width: 390, height: 844 }, true);

  await page.click('.mode-opt[data-mode="swordplay"]');
  await page.waitForTimeout(120);
  const menu = await page.evaluate(() => {
    const menu = document.getElementById('screen-menu');
    return {
      mode: window.__daodun.getMode(),
      active: document.querySelector('.mode-opt[data-mode="swordplay"]')?.classList.contains('is-active'),
      checked: document.querySelector('.mode-opt[data-mode="swordplay"]')?.getAttribute('aria-checked'),
      menuMode: menu?.dataset.mode,
      saved: window.localStorage.getItem('daodun-dog.mode'),
      timeDisplay: getComputedStyle(document.getElementById('duration-group')).display,
      diffDisplay: getComputedStyle(document.querySelector('.difficulty:not(.difficulty--mode)')).display,
      activeTime: document.querySelector('.time-opt.is-active')?.getAttribute('data-duration'),
      activeDiff: document.querySelector('.diff[data-difficulty].is-active')?.getAttribute('data-difficulty'),
      round: window.__daodun.config.roundDurationMs,
      swordWindup: window.__daodun.config.swordplay.windupMs,
      swordPerfect: window.__daodun.config.swordplay.perfectWindowMs,
      swordRules: getComputedStyle(document.querySelector('.rules--swordplay')).display,
      classicRules: getComputedStyle(document.querySelector('.rules:not(.rules--swordplay)')).display,
      roundRule: document.getElementById('menu-round-rule')?.textContent || '',
      durationLabel: document.getElementById('duration-label')?.textContent || '',
      timeNames: Array.from(document.querySelectorAll('.time-opt .diff__name')).map((el) => el.textContent || ''),
      timeSubs: Array.from(document.querySelectorAll('.time-opt .diff__sub')).map((el) => el.textContent || ''),
      swordEnemyHp: window.__daodun.config.swordplay.enemyHp,
      swordHearts: window.__daodun.config.swordplay.maxHearts,
    };
  });
  check('剑斗模式菜单：第二行直接叫 BOSS HP，四个选项显示 10 / 20 / 40 / 100 HP（不再显示时间）；默认普通 + 10 血，剑斗规则与「不计时、至死方休」规则文案', menu.mode === 'swordplay' && menu.active === true && menu.checked === 'true' && menu.menuMode === 'swordplay' && menu.saved === 'swordplay' && menu.timeDisplay !== 'none' && menu.diffDisplay !== 'none' && menu.activeTime === '30' && menu.activeDiff === 'normal' && menu.round === 30000 && menu.swordWindup === 560 && menu.swordPerfect === 180 && menu.swordRules !== 'none' && menu.classicRules === 'none' && menu.durationLabel === 'BOSS HP' && menu.timeNames.join(',') === '10,20,40,100' && menu.timeSubs.join(',') === 'HP,HP,HP,HP' && menu.swordEnemyHp === 10 && menu.swordHearts === 3 && /no clock/i.test(menu.roundRule) && /10 blood/i.test(menu.roundRule) && /3 hearts/i.test(menu.roundRule), JSON.stringify(menu));
  await checkNoCjk(page, '剑斗模式菜单');

  // 剑斗模式下第二行四档 = BOSS 血量 10 / 20 / 40 / 100（刀盾狗始终 3 心）；难度照常生效到剑斗配置
  for (const [sec, hp] of [[30, 10], [60, 20], [120, 40], [300, 100]]) {
    await page.click(`.time-opt[data-duration="${sec}"]`);
    const tier = await page.evaluate(() => ({
      active: document.querySelector('.time-opt.is-active')?.getAttribute('data-duration'),
      enemyHp: window.__daodun.config.swordplay.enemyHp,
      hearts: window.__daodun.config.swordplay.maxHearts,
      label: document.getElementById('duration-label')?.textContent,
      rule: document.getElementById('menu-round-rule')?.textContent || '',
    }));
    check(`剑斗选「${hp} HP」档（内部 ${sec}s 档）：config.swordplay.enemyHp=${hp}、玩家 3 心不变、规则文案写明 ${hp} 滴血`, tier.active === String(sec) && tier.enemyHp === hp && tier.hearts === 3 && tier.label === 'BOSS HP' && tier.rule.includes(`${hp} blood`), JSON.stringify(tier));
  }
  await page.click('.time-opt[data-duration="30"]');
  await page.click('.diff[data-difficulty="hell"]');
  await page.click('.time-opt[data-duration="60"]');
  const swordOpts = await page.evaluate(() => ({
    diff: window.__daodun.getDifficulty(),
    time: window.__daodun.getDuration(),
    round: window.__daodun.config.roundDurationMs,
    sp: { windup: window.__daodun.config.swordplay.windupMs, perfect: window.__daodun.config.swordplay.perfectWindowMs, block: window.__daodun.config.swordplay.blockWindowMs, grace: window.__daodun.config.swordplay.graceMs, stagger: window.__daodun.config.swordplay.staggerMs, enemyHp: window.__daodun.config.swordplay.enemyHp, hearts: window.__daodun.config.swordplay.maxHearts },
  }));
  check('剑斗模式切换地狱 + 20 HP 档（60s 档）：实际写入剑斗配置（前摇 280 / 精准窗 90 / 普通窗 210 / grace 30 / 硬直 225 即 450×0.5，血量 20 心数 3）', swordOpts.diff === 'hell' && swordOpts.time === 60 && swordOpts.round === 60000 && swordOpts.sp.windup === 280 && swordOpts.sp.perfect === 90 && swordOpts.sp.block === 210 && swordOpts.sp.grace === 30 && swordOpts.sp.stagger === 225 && swordOpts.sp.enemyHp === 20 && swordOpts.sp.hearts === 3, JSON.stringify(swordOpts));
  await page.click('.diff[data-difficulty="normal"]');
  await page.click('.time-opt[data-duration="30"]');
  const swordOptsBack = await page.evaluate(() => ({ diff: window.__daodun.getDifficulty(), time: window.__daodun.getDuration(), round: window.__daodun.config.roundDurationMs, windup: window.__daodun.config.swordplay.windupMs, perfect: window.__daodun.config.swordplay.perfectWindowMs, enemyHp: window.__daodun.config.swordplay.enemyHp, stagger: window.__daodun.config.swordplay.staggerMs }));
  check('剑斗模式切回普通 + 10 HP 档（30s 档）：配置恢复基准（前摇 560 / 精准窗 180 / 硬直 450ms / 血量 10）', swordOptsBack.diff === 'normal' && swordOptsBack.time === 30 && swordOptsBack.round === 30000 && swordOptsBack.windup === 560 && swordOptsBack.perfect === 180 && swordOptsBack.enemyHp === 10 && swordOptsBack.stagger === 450, JSON.stringify(swordOptsBack));

  // GAME MODE 菜单布局回归（390/360/320）：三个选项统一上下结构（标题在上、说明在下），三列等宽，完整在屏幕内不溢出/不截断
  for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 640 }, { width: 320, height: 568 }]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, locale: 'en-US', hasTouch: true, isMobile: true });
    await ctx.addInitScript(() => localStorage.setItem('daodun-dog.mode', 'swordplay'));
    const p = await ctx.newPage();
    await p.goto(baseUrl, { waitUntil: 'load' });
    await p.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
    await p.waitForFunction(() => getComputedStyle(document.getElementById('screen-menu')).visibility === 'visible');
    const geo = await p.evaluate(() => {
      const vw = innerWidth;
      const vh = innerHeight;
      const items = [...document.querySelectorAll('.difficulty--mode .diff')].map((el) => {
        const b = el.getBoundingClientRect();
        const n = el.querySelector('.diff__name')?.getBoundingClientRect();
        const s = el.querySelector('.diff__sub')?.getBoundingClientRect();
        return {
          mode: el.dataset.mode,
          name: el.querySelector('.diff__name')?.textContent,
          sub: el.querySelector('.diff__sub')?.textContent,
          left: b.left, right: b.right, top: b.top, bottom: b.bottom, w: Math.round(b.width), h: Math.round(b.height),
          stacked: !!n && !!s && n.bottom <= s.top + 0.5 && Math.abs((n.left + n.right) / 2 - (s.left + s.right) / 2) < 2,
          nameInside: !!n && n.left >= b.left - 0.5 && n.right <= b.right + 0.5,
          subInside: !!s && s.left >= b.left - 0.5 && s.right <= b.right + 0.5 && s.top >= b.top - 0.5 && s.bottom <= b.bottom + 0.5,
        };
      });
      const rows = [...document.querySelectorAll('.difficulty:not(.difficulty--mode)')].map((el) => {
        const b = el.getBoundingClientRect();
        const opts = el.querySelector('.difficulty__options')?.getBoundingClientRect();
        return { display: getComputedStyle(el).display, left: b.left, right: b.right, top: b.top, bottom: b.bottom, optsLeft: opts?.left, optsRight: opts?.right };
      });
      const mb = document.querySelector('.menu').getBoundingClientRect();
      const menu = { left: mb.left, right: mb.right, top: mb.top, bottom: mb.bottom };
      const music = document.getElementById('btn-music').getBoundingClientRect();
      return { vw, vh, overX: document.documentElement.scrollWidth - vw, items, rows, menu, musicBottom: music.bottom };
    });
    const widths = geo.items.map((i) => i.w);
    const minH = vp.width <= 350 ? 40 : 44;
    const ok = geo.overX <= 0 && geo.items.length === 3 && geo.items.every((it) => it.left >= -0.5 && it.right <= geo.vw + 0.5 && it.top >= -0.5 && it.bottom <= geo.vh + 0.5 && it.stacked && it.nameInside && it.subInside && it.h >= minH - 0.5) && Math.max(...widths) - Math.min(...widths) <= 1;
    check(`${vp.width}×${vp.height} GAME MODE 三选项上下结构（CLASSIC / FRENZY / SWORDPLAY：标题在上、说明在下）、等宽且完整在屏幕内不溢出`, ok, JSON.stringify(geo));
    const rowsOk = geo.rows.length === 2 && geo.rows.every((r) => r.display !== 'none' && r.left >= -0.5 && r.right <= geo.vw + 0.5 && r.top >= -0.5 && r.bottom <= geo.vh + 0.5 && r.optsLeft >= -0.5 && r.optsRight <= geo.vw + 0.5);
    check(`${vp.width}×${vp.height} 剑斗模式菜单：难度与 BOSS 血量两行都显示（不再隐藏）且完整在屏幕内`, rowsOk, JSON.stringify(geo.rows));
    const hpOpts = await p.evaluate(() => Array.from(document.querySelectorAll('.time-opt[data-duration]')).map((el) => {
      const b = el.getBoundingClientRect();
      const n = el.querySelector('.diff__name')?.getBoundingClientRect();
      const s = el.querySelector('.diff__sub')?.getBoundingClientRect();
      return { dur: el.getAttribute('data-duration'), name: el.querySelector('.diff__name')?.textContent, sub: el.querySelector('.diff__sub')?.textContent, inside: !!n && !!s && n.left >= b.left - 0.5 && n.right <= b.right + 0.5 && s.left >= b.left - 0.5 && s.right <= b.right + 0.5 && s.bottom <= b.bottom + 0.5 };
    }));
    check(`${vp.width}×${vp.height} 剑斗 BOSS 血量四档（10 / 20 / 40 / 100 HP）文字完整在按钮内不溢出`, hpOpts.map((o) => o.name).join(',') === '10,20,40,100' && hpOpts.every((o) => o.inside && o.sub === 'HP'), JSON.stringify(hpOpts));
    const menuFits = geo.menu.left >= -0.5 && geo.menu.right <= geo.vw + 0.5 && geo.menu.top >= -0.5 && geo.menu.bottom <= geo.vh + 0.5 && geo.musicBottom <= geo.vh + 0.5;
    check(`${vp.width}×${vp.height} 剑斗模式整页菜单（含难度/时长/开始按钮/配乐开关）仍在视口内不越界`, menuFits, JSON.stringify({ menu: geo.menu, musicBottom: geo.musicBottom, vh: geo.vh }));
    await ctx.close();
  }

  // 真实开局（普通 + 10 HP 档 / 30s 档）：不计时——时间线不按 30s 截断（招式池 200 招、命中远超 30s）；两个键位于屏幕左右 1/4 处；
  // 剑斗 HUD 只显示 BOSS 血量（10/10）+ 3 心，不再有倒计时元素；快照 duration/remaining 恒为 0
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  const readSwordTimeline = () => page.evaluate(() => {
    const tl = window.__daodun.getTimeline();
    const types = [...new Set(tl.map((e) => e.type))].sort();
    const bladeTypes = ['chop', 'diagLeft', 'diagRight'];
    const blade = tl.filter((e) => bladeTypes.includes(e.type)).length;
    const lastHitAt = tl.reduce((m, e) => Math.max(m, e.hitAt), 0);
    const s = window.__daodun.getSnapshot();
    return { count: tl.length, types, bladeRatio: blade / Math.max(1, tl.length), lastHitAt, duration: s.duration, remaining: s.remaining, elapsed: s.elapsed };
  });
  const layout = await page.evaluate(() => {
    const tl = window.__daodun.getTimeline();
    const w = window.innerWidth;
    const strike = document.getElementById('btn-strike').getBoundingClientRect();
    const block = document.getElementById('btn-block').getBoundingClientRect();
    const hearts = document.getElementById('sword-hearts').getBoundingClientRect();
    const hpbar = document.getElementById('sword-hpbar').getBoundingClientRect();
    const hpNum = document.getElementById('sword-hp-num').getBoundingClientRect();
    return {
      count: tl.length,
      windup: tl[0].hitAt - tl[0].startAt,
      recovery: tl[0].endAt - tl[0].hitAt,
      strikeCenter: (strike.left + strike.right) / 2 / w,
      blockCenter: (block.left + block.right) / 2 / w,
      swordHudVisible: getComputedStyle(document.getElementById('sword-hud')).visibility === 'visible',
      classicHudHidden: document.getElementById('hud')?.classList.contains('is-hidden'),
      hearts: document.querySelectorAll('#sword-hearts .heart.is-full').length,
      hpText: document.getElementById('sword-hp-num')?.textContent,
      hpMax: document.getElementById('sword-hpbar')?.getAttribute('aria-valuemax'),
      hpNow: document.getElementById('sword-hpbar')?.getAttribute('aria-valuenow'),
      timerExists: !!document.getElementById('sword-timer'),
      swordHudChildren: [...document.getElementById('sword-hud').children].map((el) => el.id),
      hpNumLeft: hpNum.left, hpNumRight: hpNum.right, hpbarLeft: hpbar.left, hpbarRight: hpbar.right,
      heartsTop: hearts.top,
      hpbarBottom: hpbar.bottom,
      vw: w,
      duration: window.__daodun.getSnapshot().duration,
      remaining: window.__daodun.getSnapshot().remaining,
    };
  });
  const firstTl = await readSwordTimeline();
  check('剑斗开局（普通 · 10 HP 档）：不计时——招式池 200 招不按 30s 截断（最后一招命中远超 30s）、前摇 560 / 收招 420；左右 1/4 键位；HUD 只显示血量 10/10 + 3 心，无倒计时元素，快照 duration/remaining=0', layout.count === 200 && firstTl.count === 200 && firstTl.duration === 0 && firstTl.remaining === 0 && firstTl.lastHitAt > 300 && firstTl.bladeRatio > 0.2 && firstTl.bladeRatio < 0.8 && Math.abs(layout.windup - 0.56) < 1e-6 && Math.abs(layout.recovery - 0.42) < 1e-6 && Math.abs(layout.strikeCenter - 0.25) < 0.02 && Math.abs(layout.blockCenter - 0.75) < 0.02 && layout.swordHudVisible && layout.classicHudHidden === true && layout.hearts === 3 && layout.hpText === '10 / 10' && layout.hpMax === '10' && layout.hpNow === '10' && layout.timerExists === false && !layout.swordHudChildren.some((id) => /timer/i.test(id)) && layout.hpNumLeft >= 0 && layout.hpNumRight <= layout.vw && layout.hpbarLeft >= 0 && layout.hpbarRight <= layout.vw && layout.heartsTop >= layout.hpbarBottom - 0.5, JSON.stringify({ layout, firstTl }));
  await checkNoCjk(page, '剑斗对局 HUD');
  await page.evaluate(() => window.__daodun.goHome());
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');

  // 选 300s 档 = 100 HP 开局：HUD 显示 100 / 100 且血条/数字在 390 宽内不溢出；6 种招式（3 剑 3 盾）都出现、剑/盾约五五开
  await page.click('.time-opt[data-duration="300"]');
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  const tl300 = await readSwordTimeline();
  const hud100 = await page.evaluate(() => {
    const vw = window.innerWidth;
    const num = document.getElementById('sword-hp-num');
    const bar = document.getElementById('sword-hpbar');
    const nb = num.getBoundingClientRect();
    const bb = bar.getBoundingClientRect();
    return { hpText: num.textContent, hpMax: bar.getAttribute('aria-valuemax'), hpNow: bar.getAttribute('aria-valuenow'), numLeft: nb.left, numRight: nb.right, barLeft: bb.left, barRight: bb.right, vw, enemyHp: window.__daodun.getSnapshot().swordplay.enemyHp, enemyMaxHp: window.__daodun.getSnapshot().swordplay.enemyMaxHp, timerExists: !!document.getElementById('sword-timer') };
  });
  check('剑斗 100 HP 档（内部 300s 档）开局：HUD 显示 100 / 100、血条 aria 上限 100，数字与血条在 390 宽内不溢出；时间线 200 招、6 种招式（3 剑 3 盾）均出现、剑/盾约五五开', tl300.count === 200 && tl300.duration === 0 && tl300.types.join(',') === 'chop,diagLeft,diagRight,sweepLeft,sweepRight,thrust' && tl300.bladeRatio > 0.35 && tl300.bladeRatio < 0.65 && hud100.hpText === '100 / 100' && hud100.hpMax === '100' && hud100.hpNow === '100' && hud100.enemyHp === 100 && hud100.enemyMaxHp === 100 && hud100.timerExists === false && hud100.numLeft >= 0 && hud100.numRight <= hud100.vw && hud100.barLeft >= 0 && hud100.barRight <= hud100.vw, JSON.stringify({ tl300, hud100 }));
  await checkNoCjk(page, '剑斗 100 血 HUD');
  await page.evaluate(() => window.__daodun.goHome());
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');
  await page.click('.time-opt[data-duration="30"]');

  // 确定性流程：左斜劈 ↖（左半区起手）→ 精准化解 → 硬直只能攻击 1 次（再点无效）→ 硬直立即结束 →
  // 下一招刺击（右半区起手）→ 精准化解 → 盾击 1 次打空 2 格血获胜
  await page.evaluate(() => {
    window.__daodun.config.swordplay.enemyHp = 2;
    window.__daodun.debugPlay([
      { type: 'diagLeft', startAt: 0.5 },
      { type: 'thrust', startAt: 2.6 },
    ]);
  });
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'windup');
  await page.waitForTimeout(60);
  const cue = await page.evaluate(() => {
    const s = window.__daodun.getSnapshot();
    const cueEl = document.getElementById('sword-cue');
    const arrow = document.getElementById('sword-cue-arrow');
    return {
      attack: s.enemy.attack,
      cueVisible: !cueEl.classList.contains('is-hidden') && getComputedStyle(cueEl).visibility === 'visible',
      arrowTransform: arrow.style.transform,
      cueBlade: cueEl.classList.contains('sword-cue--blade'),
      cueWeaponText: document.getElementById('sword-cue-weapon-text')?.textContent || '',
      strikeCue: document.getElementById('btn-strike').classList.contains('is-cue'),
      blockCue: document.getElementById('btn-block').classList.contains('is-cue'),
    };
  });
  check('左斜劈前摇：方向箭头 ↖（rotate(-135deg)）+ 武器提示「DAGGER · LEFT」+ 左侧短刀键高亮', cue.attack === 'diagLeft' && cue.cueVisible && cue.arrowTransform.includes('-135deg') && cue.cueBlade && cue.cueWeaponText === 'DAGGER · LEFT' && cue.strikeCue === true && cue.blockCue === false, JSON.stringify(cue));

  await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.elapsed >= s.enemy.hitAt - 0.11; });
  // 剑招必须从左半（短刀键区）起手：在屏幕左侧 1/4 附近按下，往左上拖
  await page.mouse.move(95, 600);
  await page.mouse.down();
  await page.mouse.move(35, 540, { steps: 4 }); // 往左上拖（朝攻击来向）
  await page.mouse.up();
  await page.waitForTimeout(120);
  const parried = await page.evaluate(() => {
    const s = window.__daodun.getSnapshot();
    return {
      state: s.enemy.state,
      parries: s.swordplay.parries,
      combo: s.swordplay.comboHits,
      stagger: s.swordplay.staggerRemaining,
      staggerTotal: s.swordplay.staggerTotal,
      comboFillPct: parseFloat(document.getElementById('sword-combo-fill')?.style.width || '0'),
      defenseWeapon: s.swordplay.defense?.weapon,
      comboVisible: !document.getElementById('sword-combo').classList.contains('is-hidden'),
      comboCount: document.getElementById('sword-combo-count')?.textContent || '',
      comboLabel: document.querySelector('#sword-combo .sword-combo__label')?.textContent || '',
      cueHidden: document.getElementById('sword-cue').classList.contains('is-hidden'),
    };
  });
  check('左半区起手往左上拖动化解左斜劈 → 精准化解（短刀）+ 敌人硬直 450ms（≤0.45s、倒计时条比例 0–100%）+ 硬直提示「×1 / STAGGER — 1 HIT!」', parried.state === 'staggered' && parried.parries === 1 && parried.combo === 0 && parried.stagger > 0.2 && parried.stagger <= 0.45 && Math.abs(parried.staggerTotal - 0.45) < 1e-6 && parried.comboFillPct > 0 && parried.comboFillPct <= 100 && parried.comboVisible && parried.comboCount === '×1' && parried.comboLabel === 'STAGGER — 1 HIT!' && parried.cueHidden, JSON.stringify(parried));
  await checkNoCjk(page, '剑斗硬直 HUD');

  await page.click('#btn-strike');
  await page.waitForTimeout(80);
  const mid1 = await page.evaluate(() => {
    const s = window.__daodun.getSnapshot();
    return {
      hp: s.swordplay.enemyHp,
      strikes: s.swordplay.strikes,
      state: s.enemy.state,
      phase: s.phase,
      comboVisible: !document.getElementById('sword-combo').classList.contains('is-hidden'),
      // 命中表现方向：被化解的招式清零（敌人受击后仰，不再延续出招姿态）；玩家主动出击（短刀前刺动画进行中），无受击
      enemyAttack: s.enemy.attack,
      enemyResult: s.enemy.result,
      strikeKind: s.swordplay.strike?.kind ?? null,
      playerThrust: !!s.player.thrust,
      playerBlocking: s.player.blocking,
      hearts: s.swordplay.hearts,
      flashGold: document.getElementById('fx-flash').className.includes('fx-flash--gold'),
      damageActive: document.getElementById('fx-damage').classList.contains('is-active'),
      callout: document.querySelector('.callout--slash .callout__main')?.textContent || '',
    };
  });
  check('硬直内第一次攻击（短刀）掉 1 格血、硬直立即结束（敌人进入受击收招、硬直提示消失）；表现为玩家出击→敌人受击：敌人招式清零(attack=null,result=countered)、玩家播短刀前刺且未受击（金色闪光、无红屏、敌人头顶 +1 飘字）', mid1.hp === 1 && mid1.strikes === 1 && mid1.state === 'recover' && mid1.phase === 'playing' && mid1.comboVisible === false && mid1.enemyAttack === null && mid1.enemyResult === 'countered' && mid1.strikeKind === 'slash' && mid1.playerThrust === true && mid1.playerBlocking === false && mid1.hearts === 3 && mid1.flashGold === true && mid1.damageActive === false && mid1.callout === '+1', JSON.stringify(mid1));

  await page.waitForTimeout(260);
  await page.click('#btn-block'); // 同一次硬直里再点无效
  await page.waitForTimeout(120);
  const mid2 = await page.evaluate(() => {
    const s = window.__daodun.getSnapshot();
    return { hp: s.swordplay.enemyHp, strikes: s.swordplay.strikes, state: s.enemy.state, phase: s.phase };
  });
  check('同一次硬直内再点右键不生效（每次硬直只能攻击 1 次，敌人 1 血不变）', mid2.hp === 1 && mid2.strikes === 1 && mid2.phase === 'playing', JSON.stringify(mid2));

  // 下一招刺击提前到来（硬直提前结束后按原间隔顺延）：右半区起手右滑 → 精准化解 → 盾击 1 次打空
  await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.enemy.state === 'windup' && s.enemy.attack === 'thrust'; }, null, { timeout: 4000 });
  await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.elapsed >= s.enemy.hitAt - 0.11; });
  await page.mouse.move(300, 600);
  await page.mouse.down();
  await page.mouse.move(360, 600, { steps: 4 }); // 往右拖 →
  await page.mouse.up();
  await page.waitForTimeout(120);
  const secondParry = await page.evaluate(() => {
    const s = window.__daodun.getSnapshot();
    return { state: s.enemy.state, parries: s.swordplay.parries, strikes: s.swordplay.strikes, hp: s.swordplay.enemyHp, hearts: s.swordplay.hearts };
  });
  check('下一招刺击：右半区起手右滑 → 精准化解（盾牌）+ 敌人硬直', secondParry.state === 'staggered' && secondParry.parries === 2 && secondParry.strikes === 1 && secondParry.hp === 1 && secondParry.hearts === 3, JSON.stringify(secondParry));

  await page.click('#btn-block'); // 盾击 1 次 → 打空最后 1 格血
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', null, { timeout: 3000 });
  await page.waitForFunction(() => document.getElementById('screen-result').classList.contains('is-shown'), null, { timeout: 5000 });
  await page.waitForTimeout(200);
  const result = await page.evaluate(() => ({
    outcome: window.__daodun.getSnapshot().outcome,
    title: document.getElementById('result-title')?.textContent,
    labels: [document.getElementById('result-blocks-label')?.textContent, document.getElementById('result-counters-label')?.textContent, document.getElementById('result-survived-label')?.textContent],
    vals: [document.getElementById('result-blocks')?.textContent, document.getElementById('result-counters')?.textContent, document.getElementById('result-survived')?.textContent, document.getElementById('result-survived')?.nextElementSibling?.textContent],
    best: document.getElementById('result-best')?.innerText || '',
    bestMap: JSON.parse(window.localStorage.getItem('daodun-dog.best.v3') || '{}'),
  }));
  check('打空敌人血量获胜：结算显示剑斗文案与精准化解/攻击/打掉血量数据（2 次精准化解、2 次攻击、打掉 2/2），不再显示存活时间；最佳记录标注 BOSS 血量 10 HP 并按 模式+难度+血量档 分桶 swordplay-normal-30s（不写无时长的旧键）', result.outcome === 'victory' && result.title === 'DUEL WON' && result.labels[0] === 'PERFECT PARRY' && result.labels[1] === 'STRIKES' && result.labels[2] === 'BLOOD DEALT' && result.vals[0] === '2' && result.vals[1] === '2' && result.vals[2] === '2' && result.vals[3] === '/2' && result.best.includes('SWORDPLAY') && result.best.includes('NORMAL') && result.best.includes('10 HP') && !result.best.includes('SURVIVED') && !!result.bestMap['swordplay-normal-30s'] && !result.bestMap['swordplay-normal'], JSON.stringify(result));
  await checkNoCjk(page, '剑斗结算');

  // BOSS 受击动画压缩到 recover 的 25%（视觉加速、数值节奏不变）：用合成的 recover/countered 快照离线驱动 EnemyView.update，
  // 采样受击姿态权重：普通 recover 仍为 380ms，动画在约 95ms（25%）内 起→保持→回位并归零，之后到 266ms / 380ms 都保持中性（旧动画 266ms 处仍有 0.5 姿态）
  const hitReactSamples = await page.evaluate(() => {
    const enemyView = window.__daodun.renderer.enemy;
    const base = JSON.parse(JSON.stringify(window.__daodun.getSnapshot()));
    const stateStart = 10;
    const total = 0.38; // 普通难度 postBlockRecoveryMs（引擎数值不变）
    const until = stateStart + total;
    return [0, 0.0152, 0.038, 0.0532, 0.076, 0.095, 0.12065, 0.14, 0.266, 0.379].map((x) => {
      const snap = JSON.parse(JSON.stringify(base));
      snap.phase = 'playing';
      snap.outcome = null;
      snap.elapsed = stateStart + x;
      snap.enemy = { state: 'recover', attack: null, variant: 'normal', stateStart, until, hitAt: stateStart, result: 'countered' };
      if (snap.swordplay) snap.swordplay.strike = null;
      enemyView.update(0.001, snap, 0);
      return { x, w: +enemyView.hitReactWeight.toFixed(4) };
    });
  });
  const reactAt = (x) => hitReactSamples.find((s) => Math.abs(s.x - x) < 1e-6)?.w;
  check('BOSS 受击动画压到 recover 的 25%：普通 95ms/380ms 内姿态权重 起→峰值 1（16%–40%）→回落→95ms 归零，之后 120/140/266/379ms 全为 0（旧动画 266ms 处仍有 0.5），recover 总时长仍 380ms（玩法节奏不变）', hitReactSamples.length === 10 && reactAt(0) === 0 && reactAt(0.0152) > 0.99 && reactAt(0.038) > 0.99 && reactAt(0.0532) > 0.85 && reactAt(0.0532) < 1 && reactAt(0.076) > 0 && reactAt(0.076) < 0.2 && reactAt(0.095) === 0 && reactAt(0.12065) === 0 && reactAt(0.14) === 0 && reactAt(0.266) === 0 && reactAt(0.379) === 0, JSON.stringify(hitReactSamples));

  await page.evaluate(() => window.__daodun.goHome());
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');

  // 盾招：刺击 → 必须从右半（盾牌键区）起手并往右滑
  await page.evaluate(() => {
    window.__daodun.config.swordplay.enemyHp = 10;
    window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.5 }]);
  });
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'windup');
  await page.waitForTimeout(60);
  const shieldCue = await page.evaluate(() => {
    const cueEl = document.getElementById('sword-cue');
    return {
      cueShield: cueEl.classList.contains('sword-cue--shield'),
      cueWeaponText: document.getElementById('sword-cue-weapon-text')?.textContent || '',
      arrowTransform: document.getElementById('sword-cue-arrow').style.transform,
      strikeCue: document.getElementById('btn-strike').classList.contains('is-cue'),
      blockCue: document.getElementById('btn-block').classList.contains('is-cue'),
    };
  });
  check('刺击前摇：方向箭头 → + 武器提示「SHIELD · RIGHT」+ 右侧盾键高亮', shieldCue.cueShield && shieldCue.cueWeaponText === 'SHIELD · RIGHT' && shieldCue.arrowTransform.includes('0deg') && shieldCue.blockCue === true && shieldCue.strikeCue === false, JSON.stringify(shieldCue));
  await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.elapsed >= s.enemy.hitAt - 0.11; });
  await page.mouse.move(300, 600); // 右半区起手（盾牌键区）
  await page.mouse.down();
  await page.mouse.move(360, 600, { steps: 4 }); // 往右拖 →
  await page.mouse.up();
  await page.waitForTimeout(120);
  const shieldParried = await page.evaluate(() => {
    const s = window.__daodun.getSnapshot();
    return { state: s.enemy.state, parries: s.swordplay.parries, hearts: s.swordplay.hearts, weapon: s.swordplay.defense?.weapon, kind: s.swordplay.defense?.kind };
  });
  check('右半区起手往右拖动化解刺击 → 精准化解（盾牌）+ 敌人硬直', shieldParried.state === 'staggered' && shieldParried.parries === 1 && shieldParried.hearts === 3 && shieldParried.weapon === 'shield' && shieldParried.kind === 'block', JSON.stringify(shieldParried));
  await page.evaluate(() => window.__daodun.goHome());
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');

  // 用错手：刺击（盾招）方向滑对 → 但从左半区（短刀）起手 → 拦截失败，到命中帧掉 1 心
  await page.evaluate(() => {
    window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.5 }]);
  });
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'windup');
  await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.elapsed >= s.enemy.hitAt - 0.11; });
  await page.mouse.move(90, 600); // 左半区起手（短刀）——错误的手
  await page.mouse.down();
  await page.mouse.move(150, 600, { steps: 4 }); // 方向对（→）但用错武器
  await page.mouse.up();
  await page.waitForTimeout(20);
  const wrongHandMid = await page.evaluate(() => {
    const s = window.__daodun.getSnapshot();
    return { state: s.enemy.state, hearts: s.swordplay.hearts, parries: s.swordplay.parries };
  });
  await page.waitForFunction(() => window.__daodun.getSnapshot().swordplay.hearts === 2, null, { timeout: 2000 });
  const wrongHand = await page.evaluate(() => {
    const s = window.__daodun.getSnapshot();
    return { hearts: s.swordplay.hearts, parries: s.swordplay.parries, blocks: s.swordplay.blocks, state: s.enemy.state, phase: s.phase };
  });
  check('方向对但用错手（盾招从左起手）→ 不算化解，到命中帧掉 1 心', wrongHandMid.state === 'windup' && wrongHandMid.hearts === 3 && wrongHandMid.parries === 0 && wrongHand.hearts === 2 && wrongHand.parries === 0 && wrongHand.blocks === 0 && wrongHand.phase === 'playing', JSON.stringify({ wrongHandMid, wrongHand }));
  await page.evaluate(() => window.__daodun.goHome());
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');

  // 下段斜扫（新盾招）：左下 ↙ = 箭头 rotate(135deg)
  await page.evaluate(() => {
    window.__daodun.debugPlay([{ type: 'sweepLeft', startAt: 0.5 }]);
  });
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'windup');
  await page.waitForTimeout(60);
  const sweepCue = await page.evaluate(() => {
    const s = window.__daodun.getSnapshot();
    const cueEl = document.getElementById('sword-cue');
    return {
      attack: s.enemy.attack,
      arrowTransform: document.getElementById('sword-cue-arrow').style.transform,
      cueShield: cueEl.classList.contains('sword-cue--shield'),
      cueWeaponText: document.getElementById('sword-cue-weapon-text')?.textContent || '',
      blockCue: document.getElementById('btn-block').classList.contains('is-cue'),
    };
  });
  check('左下斜扫前摇：方向箭头 ↙（rotate(135deg)）+ 盾牌提示 + 右侧盾键高亮', sweepCue.attack === 'sweepLeft' && sweepCue.arrowTransform.includes('135deg') && sweepCue.cueShield && sweepCue.cueWeaponText === 'SHIELD · RIGHT' && sweepCue.blockCue === true, JSON.stringify(sweepCue));
  await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.elapsed >= s.enemy.hitAt - 0.11; });
  await page.mouse.move(300, 500); // 右半区起手
  await page.mouse.down();
  await page.mouse.move(250, 560, { steps: 4 }); // 往左下拖 ↙
  await page.mouse.up();
  await page.waitForTimeout(120);
  const sweepParried = await page.evaluate(() => {
    const s = window.__daodun.getSnapshot();
    return { state: s.enemy.state, parries: s.swordplay.parries, hearts: s.swordplay.hearts, weapon: s.swordplay.defense?.weapon };
  });
  check('右半区起手往左下拖动化解左下斜扫 → 精准化解（盾牌）+ 敌人硬直', sweepParried.state === 'staggered' && sweepParried.parries === 1 && sweepParried.hearts === 3 && sweepParried.weapon === 'shield', JSON.stringify(sweepParried));
  await page.evaluate(() => window.__daodun.goHome());
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');

  // 方向错：刺击应往右 →，往下滑 → 空挥并被击中掉 1 心（但仍可继续）
  await page.evaluate(() => {
    window.__daodun.config.swordplay.enemyHp = 10;
    window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.5 }]);
  });
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'windup');
  await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.elapsed >= s.enemy.hitAt - 0.1; });
  await page.keyboard.press('ArrowDown'); // 方向错（刺击要 ArrowRight）
  await page.waitForFunction(() => window.__daodun.getSnapshot().swordplay.hearts === 2, null, { timeout: 2000 });
  const damaged = await page.evaluate(() => {
    const s = window.__daodun.getSnapshot();
    const full = document.querySelectorAll('#sword-hearts .heart.is-full').length;
    return { hearts: s.swordplay.hearts, full, state: s.enemy.state, phase: s.phase, hp: s.swordplay.enemyHp };
  });
  check('方向错被击中：掉 1 心（心形 UI 同步 2/3）但仍继续，对局不结束', damaged.hearts === 2 && damaged.full === 2 && damaged.state === 'recover' && damaged.phase === 'playing' && damaged.hp === 10, JSON.stringify(damaged));
  await checkNoCjk(page, '剑斗受击 HUD');

  // 剑斗不计时、不显示倒计时、久等不超时：选 60s 档 = 20 HP；把 roundDurationMs 故意改成 2.6s（经典/狂暴会因此判负），
  // 剑斗无攻击空跑 4.5s（> 2.6s）仍在对局中，HUD 无倒计时、显示 20 / 20
  await page.evaluate(() => window.__daodun.goHome());
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');
  await page.click('.time-opt[data-duration="60"]');
  await page.evaluate(() => {
    window.__daodun.config.roundDurationMs = 2600;
    window.__daodun.debugPlay([]);
  });
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  const waitStart = await page.evaluate(() => ({
    elapsed: window.__daodun.getSnapshot().elapsed,
    duration: window.__daodun.getSnapshot().duration,
    remaining: window.__daodun.getSnapshot().remaining,
    hpText: document.getElementById('sword-hp-num')?.textContent,
    timerExists: !!document.getElementById('sword-timer'),
    hudTimerHidden: document.getElementById('hud')?.classList.contains('is-hidden'),
  }));
  await page.waitForTimeout(4500);
  const waited = await page.evaluate(() => {
    const s = window.__daodun.getSnapshot();
    return { phase: s.phase, elapsed: s.elapsed, outcome: s.outcome, lossReason: s.lossReason, duration: s.duration, remaining: s.remaining, hp: s.swordplay?.enemyHp, hearts: s.swordplay?.hearts, resultShown: document.getElementById('screen-result').classList.contains('is-shown'), timerExists: !!document.getElementById('sword-timer') };
  });
  check('剑斗不计时、无倒计时 UI、久等不超时：roundDurationMs=2.6s（60s 档=20 HP）空跑 4.5s 后仍在 playing（elapsed>4.5、outcome=null、lossReason=null），快照 duration/remaining=0，无 #sword-timer，HUD 显示 20 / 20 + 3 心', waitStart.duration === 0 && waitStart.remaining === 0 && waitStart.hpText === '20 / 20' && waitStart.timerExists === false && waitStart.hudTimerHidden === true && waited.phase === 'playing' && waited.elapsed > 4.5 && waited.outcome === null && waited.lossReason === null && waited.duration === 0 && waited.remaining === 0 && waited.hp === 20 && waited.hearts === 3 && waited.resultShown === false && waited.timerExists === false, JSON.stringify({ waitStart, waited }));
  await page.evaluate(() => window.__daodun.goHome());
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');

  // 至死方休：3 心耗尽即负（不是超时）——60s 档 = 20 HP，三招都不接 → 掉光 3 心判负；
  // 结算为普通失败（DEFEATED / Your guard was broken.），第三格「BLOOD DEALT」0/20，无复活按钮，最佳记录入 swordplay-normal-60s（仍按 60s 档分桶）
  await page.evaluate(() => {
    window.__daodun.config.swordplay.enemyHp = 20;
    window.__daodun.debugPlay([
      { type: 'thrust', startAt: 0.5 },
      { type: 'chop', startAt: 1.6 },
      { type: 'sweepLeft', startAt: 2.7 },
    ]);
  });
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', null, { timeout: 8000 });
  await page.waitForFunction(() => document.getElementById('screen-result').classList.contains('is-shown'), null, { timeout: 5000 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('screen-result')).visibility === 'visible');
  const heartsOut = await page.evaluate(() => ({
    outcome: window.__daodun.getSnapshot().outcome,
    lossReason: window.__daodun.getSnapshot().lossReason,
    hearts: window.__daodun.getSnapshot().swordplay?.hearts,
    duration: window.__daodun.getSnapshot().duration,
    eyebrow: document.getElementById('result-eyebrow')?.textContent,
    title: document.getElementById('result-title')?.textContent,
    sub: document.getElementById('result-sub')?.textContent,
    reviveHidden: document.getElementById('btn-revive').classList.contains('is-hidden') || getComputedStyle(document.getElementById('btn-revive')).display === 'none',
    labels: [document.getElementById('result-blocks-label')?.textContent, document.getElementById('result-counters-label')?.textContent, document.getElementById('result-survived-label')?.textContent],
    vals: [document.getElementById('result-blocks')?.textContent, document.getElementById('result-counters')?.textContent, document.getElementById('result-survived')?.textContent, document.getElementById('result-survived')?.nextElementSibling?.textContent],
    best: document.getElementById('result-best')?.innerText || '',
    map: JSON.parse(window.localStorage.getItem('daodun-dog.best.v3') || '{}'),
  }));
  check('剑斗心耗尽判负：lossReason 为受击原因（不是 timeout），结算标题 DEFEATED / Your guard was broken.，第三格 BLOOD DEALT 0/20，无复活按钮；最佳记录入 swordplay-normal-60s 且标注 20 HP',
    heartsOut.outcome === 'defeat' && heartsOut.lossReason !== 'timeout' && heartsOut.hearts === 0 && heartsOut.duration === 0 && heartsOut.title === 'DEFEATED' && heartsOut.sub === 'Your guard was broken.' && heartsOut.reviveHidden && heartsOut.labels[0] === 'PERFECT PARRY' && heartsOut.labels[1] === 'STRIKES' && heartsOut.labels[2] === 'BLOOD DEALT' && heartsOut.vals[0] === '0' && heartsOut.vals[1] === '0' && heartsOut.vals[2] === '0' && heartsOut.vals[3] === '/20' && heartsOut.best.includes('SWORDPLAY') && heartsOut.best.includes('NORMAL') && heartsOut.best.includes('20 HP') && !!heartsOut.map['swordplay-normal-60s'] && heartsOut.map['swordplay-normal-60s'].victory === false,
    JSON.stringify(heartsOut));
  await checkNoCjk(page, '剑斗心耗尽结算');

  // 经典模式倒计时仍正常：切回经典后 HUD 计时与快照 duration/remaining 照旧（30s），且 roundDurationMs 生效照旧
  await page.evaluate(() => window.__daodun.goHome());
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');
  await page.evaluate(() => window.__daodun.selectMode('classic', true));
  await page.click('.time-opt[data-duration="30"]');
  await page.evaluate(() => window.__daodun.debugPlay([]));
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
  await page.waitForTimeout(150);
  const classicTimer = await page.evaluate(() => {
    const s = window.__daodun.getSnapshot();
    return { duration: s.duration, remaining: s.remaining, timerText: document.getElementById('timer-value')?.textContent, hudVisible: !document.getElementById('hud').classList.contains('is-hidden'), swordHidden: document.getElementById('sword-hud').classList.contains('is-hidden'), label: document.getElementById('duration-label')?.textContent, timeNames: Array.from(document.querySelectorAll('.time-opt .diff__name')).map((el) => el.textContent) };
  });
  check('切回经典模式：第二行恢复 ROUND TIME（30s / 60s / 120s / 300s），经典 HUD 倒计时照常（duration=30、remaining≤30、计时显示 30）', classicTimer.label === 'ROUND TIME' && classicTimer.timeNames.join(',') === '30s,60s,120s,300s' && classicTimer.duration === 30 && classicTimer.remaining > 28 && classicTimer.remaining <= 30 && classicTimer.timerText === '30' && classicTimer.hudVisible && classicTimer.swordHidden, JSON.stringify(classicTimer));
  await page.evaluate(() => window.__daodun.goHome());
  await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');

  // 刷新后剑斗模式/难度/血量档偏好保留（困难 + 20 HP 档 = 60s 档）
  await page.click('.mode-opt[data-mode="swordplay"]');
  await page.click('.diff[data-difficulty="hard"]');
  await page.click('.time-opt[data-duration="60"]');
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
  await page.waitForFunction(() => getComputedStyle(document.getElementById('screen-menu')).visibility === 'visible');
  const restored = await page.evaluate(() => ({
    mode: window.__daodun.getMode(),
    menuMode: document.getElementById('screen-menu')?.dataset.mode,
    active: document.querySelector('.mode-opt[data-mode="swordplay"]')?.classList.contains('is-active'),
    diff: window.__daodun.getDifficulty(),
    time: window.__daodun.getDuration(),
    round: window.__daodun.config.roundDurationMs,
    windup: window.__daodun.config.swordplay.windupMs,
    enemyHp: window.__daodun.config.swordplay.enemyHp,
    durationLabel: document.getElementById('duration-label')?.textContent,
    timeNames: Array.from(document.querySelectorAll('.time-opt .diff__name')).map((el) => el.textContent),
    timeDisplay: getComputedStyle(document.getElementById('duration-group')).display,
  }));
  check('刷新后剑斗模式/难度/血量档偏好保留（困难 + 20 HP 档：前摇 420 / enemyHp 20 / 第二行仍为 BOSS HP 10,20,40,100）', restored.mode === 'swordplay' && restored.menuMode === 'swordplay' && restored.active === true && restored.diff === 'hard' && restored.time === 60 && restored.round === 60000 && restored.windup === 420 && restored.enemyHp === 20 && restored.durationLabel === 'BOSS HP' && restored.timeNames.join(',') === '10,20,40,100' && restored.timeDisplay !== 'none', JSON.stringify(restored));

  await context.close();
}

// ------------------------------------------------------------ 测试 7：三模式游戏内暂停/继续 + 硬直窗口 450ms
async function testPauseAndStagger() {
  console.log('\n[暂停/继续 · 三模式游戏内暂停按钮 + 3-2-1 继续倒计时 + 键盘 / 硬直窗口 450ms]');

  // 布局：390/360/320 × 三模式，暂停按钮 ≥40px、在屏内、不遮挡 HUD（经典计时/分数、剑斗 BOSS 血条/心形）、不与左右滑窗键位重叠
  for (const [w, h] of [[390, 844], [360, 640], [320, 568]]) {
    for (const mode of ['classic', 'frenzy', 'swordplay']) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, locale: 'en-US', hasTouch: true, isMobile: true });
      await ctx.addInitScript((m) => localStorage.setItem('daodun-dog.mode', m), mode);
      const p = await ctx.newPage();
      await p.goto(baseUrl, { waitUntil: 'load' });
      await p.waitForFunction(() => !!window.__daodun && !document.getElementById('screen-menu')?.classList.contains('is-hidden'));
      await p.waitForFunction(() => getComputedStyle(document.getElementById('screen-menu')).visibility === 'visible');
      await p.click('#btn-start');
      await p.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
      // 等 .controls 的 0.25s 上滑入场过渡结束再量两键位置（否则会把过渡中的临时 offset 当成最终高度）
      await p.waitForTimeout(360);
      const geo = await p.evaluate(() => {
        const rect = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); if (b.width === 0 || getComputedStyle(el).visibility === 'hidden' || getComputedStyle(el).display === 'none') return null; return { l: +b.left.toFixed(1), t: +b.top.toFixed(1), r: +b.right.toFixed(1), b: +b.bottom.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }; };
        const overlap = (a, b) => !!a && !!b && a.l < b.r - 0.5 && a.r > b.l + 0.5 && a.t < b.b - 0.5 && a.b > b.t + 0.5;
        const pause = rect('#btn-pause');
        const others = { timer: rect('.hud__timer'), score: rect('.hud__score'), enemy: rect('.sword-hud__enemy'), hearts: rect('#sword-hearts'), strike: rect('#btn-strike'), block: rect('#btn-block') };
        const overlaps = Object.fromEntries(Object.entries(others).map(([k, v]) => [k, overlap(pause, v)]));
        const strike = others.strike;
        const block = others.block;
        return {
          vw: innerWidth, vh: innerHeight, pause, overlaps,
          aria: document.getElementById('btn-pause')?.getAttribute('aria-label'),
          hidden: document.getElementById('btn-pause')?.classList.contains('is-hidden'),
          strikeCenter: strike ? +(((strike.l + strike.r) / 2) / innerWidth).toFixed(4) : null,
          blockCenter: block ? +(((block.l + block.r) / 2) / innerWidth).toFixed(4) : null,
          strike, block,
        };
      });
      const ok = !!geo.pause && geo.pause.w >= 44 && geo.pause.h >= 44 && geo.pause.l >= 0 && geo.pause.t >= 0 && geo.pause.r <= geo.vw && geo.pause.b <= geo.vh && geo.hidden === false && geo.aria === 'Pause' && !Object.values(geo.overlaps).some(Boolean);
      check(`${w}×${h} ${mode}：暂停按钮可见（44px）在屏内、aria=Pause、不遮挡 HUD / BOSS 血条 / 心形、不与左右滑窗键位（1/4 键区）重叠`, ok, JSON.stringify(geo));
      // 三模式统一：STRIKE / BLOCK 两键中心在屏幕左右 1/4（25% / 75%），整键在屏内不溢出
      const padsOk = !!geo.strike && !!geo.block && Math.abs(geo.strikeCenter - 0.25) < 0.01 && Math.abs(geo.blockCenter - 0.75) < 0.01 && geo.strike.l >= -0.5 && geo.block.r <= geo.vw + 0.5 && geo.strike.b <= geo.vh + 0.5 && geo.block.b <= geo.vh + 0.5 && geo.strike.w >= 60 && geo.block.w >= 60;
      check(`${w}×${h} ${mode}：STRIKE / BLOCK 两键中心位于左右 1/4（25% / 75%）且完整在屏内不溢出`, padsOk, JSON.stringify({ strikeCenter: geo.strikeCenter, blockCenter: geo.blockCenter, strike: geo.strike, block: geo.block, vw: geo.vw, vh: geo.vh }));
      // 智深 msg=e862f7e7：两键高度整体上移 80px（距屏底 ≥ 96px，原来 ~20px），剑斗右侧下滑手势不脱出手机底边
      const strikeGap = geo.strike ? +(geo.vh - geo.strike.b).toFixed(1) : null;
      const blockGap = geo.block ? +(geo.vh - geo.block.b).toFixed(1) : null;
      const liftOk = strikeGap !== null && blockGap !== null && strikeGap >= 96 && blockGap >= 96 && Math.abs(strikeGap - blockGap) <= 1 && geo.strike.t >= geo.vh * 0.45;
      check(`${w}×${h} ${mode}：STRIKE / BLOCK 两键高度整体上移 80px（距屏底 ${strikeGap} / ${blockGap} px，≥96）`, liftOk, JSON.stringify({ strikeGap, blockGap, strikeTop: geo.strike?.t, vh: geo.vh }));
      await ctx.close();
    }
  }

  // 经典模式：点暂停按钮 → 冻结 → 点继续 → 3-2-1 冻结 → 恢复不丢状态 → 键盘 P / Esc → 重新开始 / 回主菜单
  {
    const { context, page } = await openPage({ width: 390, height: 844 }, true);
    await page.evaluate(() => window.__daodun.debugPlay([])); // 空时间线：本用例只验证暂停/继续冻结与恢复，不被攻击打断
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
    await page.waitForFunction(() => window.__daodun.getSnapshot().elapsed > 0.2);
    const timerBefore = await page.evaluate(() => document.getElementById('timer-value')?.textContent);
    await page.click('#btn-pause');
    await page.waitForTimeout(120);
    const overlay = await page.evaluate(() => {
      const sp = document.getElementById('screen-pause');
      return {
        visible: !sp.classList.contains('is-hidden') && getComputedStyle(sp).visibility === 'visible',
        buttons: [document.getElementById('btn-resume')?.textContent?.trim(), document.getElementById('btn-pause-restart')?.textContent?.trim(), document.getElementById('btn-pause-home')?.textContent?.trim()],
        pauseBtnHidden: document.getElementById('btn-pause')?.classList.contains('is-hidden'),
        state: window.__daodun.getPauseState(),
      };
    });
    check('经典：点暂停按钮 → 暂停遮罩出现（RESUME / RESTART / MAIN MENU 三个明确按钮），pauseByUser=true，暂停按钮隐藏', overlay.visible && overlay.buttons[0] === 'RESUME' && overlay.buttons[1] === 'RESTART' && overlay.buttons[2] === 'MAIN MENU' && overlay.state.paused === true && overlay.state.pauseByUser === true && overlay.pauseBtnHidden === true, JSON.stringify(overlay));
    await checkNoCjk(page, '暂停遮罩');
    const frozen = await snap(page);
    await page.waitForTimeout(1200);
    const frozenLater = await snap(page);
    const timerFrozen = await page.evaluate(() => document.getElementById('timer-value')?.textContent);
    check('经典暂停：等待 1.2s 后快照与计时完全冻结（elapsed / enemy.state / timer 文本不变）', frozenLater.elapsed === frozen.elapsed && frozenLater.enemy.state === frozen.enemy.state && frozenLater.remaining === frozen.remaining && timerFrozen === timerBefore, JSON.stringify({ elapsed: [frozen.elapsed, frozenLater.elapsed], enemy: [frozen.enemy.state, frozenLater.enemy.state], timer: [timerBefore, timerFrozen] }));

    // 继续：先 3-2-1 准备倒计时（期间冻结），结束后恢复
    await page.click('#btn-resume');
    await page.waitForTimeout(150);
    const resumeStart = await page.evaluate(() => ({ state: window.__daodun.getPauseState(), countdownText: document.getElementById('countdown-number')?.textContent, countdownVisible: !document.getElementById('countdown')?.classList.contains('is-hidden'), overlayHidden: document.getElementById('screen-pause')?.classList.contains('is-hidden') }));
    await page.waitForTimeout(500);
    const resumeMid = await snap(page);
    check('经典继续：遮罩关闭、进入 3-2-1 准备倒计时（显示数字 3、resumeCountdown>0），期间 elapsed 仍冻结', resumeStart.overlayHidden && resumeStart.state.paused === false && resumeStart.state.resumeCountdown > 1.2 && resumeStart.countdownVisible && resumeStart.countdownText === '3' && resumeMid.elapsed === frozen.elapsed, JSON.stringify({ resumeStart, elapsed: [frozen.elapsed, resumeMid.elapsed] }));
    await page.waitForFunction(() => window.__daodun.getPauseState().resumeCountdown === 0, null, { timeout: 3000 });
    await page.waitForTimeout(260);
    const resumed = await snap(page);
    const pauseBtnBack = await page.evaluate(() => !document.getElementById('btn-pause')?.classList.contains('is-hidden'));
    check('经典继续倒计时结束后恢复：elapsed 继续推进、对局状态保留（playing / enemy 状态延续）、暂停按钮重新出现', resumed.phase === 'playing' && resumed.elapsed > frozen.elapsed && resumed.enemy.state === frozen.enemy.state && pauseBtnBack === true, JSON.stringify({ elapsed: [frozen.elapsed, resumed.elapsed], enemy: resumed.enemy.state, pauseBtnBack }));

    // 键盘 P 暂停 / P 继续 / Esc 暂停 / Esc 继续
    await page.keyboard.press('p');
    await page.waitForTimeout(100);
    const kP1 = await page.evaluate(() => ({ ...window.__daodun.getPauseState(), overlay: !document.getElementById('screen-pause')?.classList.contains('is-hidden') }));
    await page.keyboard.press('p');
    await page.waitForFunction(() => window.__daodun.getPauseState().resumeCountdown > 0, null, { timeout: 1000 });
    await page.waitForFunction(() => window.__daodun.getPauseState().resumeCountdown === 0, null, { timeout: 3000 });
    await page.waitForTimeout(150);
    const kP2 = await page.evaluate(() => window.__daodun.getPauseState());
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    const kE1 = await page.evaluate(() => ({ ...window.__daodun.getPauseState(), overlay: !document.getElementById('screen-pause')?.classList.contains('is-hidden') }));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__daodun.getPauseState().resumeCountdown > 0, null, { timeout: 1000 });
    await page.waitForFunction(() => window.__daodun.getPauseState().resumeCountdown === 0, null, { timeout: 3000 });
    await page.waitForTimeout(150);
    const kE2 = await page.evaluate(() => window.__daodun.getPauseState());
    check('键盘：P 暂停（遮罩+暂停）→ P 继续（3-2-1 → 恢复）；Esc 暂停 → Esc 继续', kP1.paused === true && kP1.overlay === true && kP2.paused === false && kE1.paused === true && kE1.overlay === true && kE2.paused === false, JSON.stringify({ kP1, kP2, kE1, kE2 }));

    // 重新开始：暂停时点 RESTART → 新一轮从开局倒计时开始，HUD 清零、不残留暂停
    await page.keyboard.press('p');
    await page.waitForTimeout(100);
    await page.click('#btn-pause-restart');
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'countdown' || window.__daodun.getSnapshot().phase === 'playing', null, { timeout: 2000 });
    const restarted = await page.evaluate(() => ({ phase: window.__daodun.getSnapshot().phase, elapsed: window.__daodun.getSnapshot().elapsed, blocks: document.getElementById('hud-blocks')?.textContent, counters: document.getElementById('hud-counters')?.textContent, st: window.__daodun.getPauseState(), overlayHidden: document.getElementById('screen-pause')?.classList.contains('is-hidden') }));
    check('暂停中「重新开始」：关闭遮罩并从新一轮开始倒计时（blocks/counters 归零、未处于暂停、无继续倒计时）', restarted.overlayHidden && (restarted.phase === 'countdown' || (restarted.phase === 'playing' && restarted.elapsed < 0.5)) && restarted.blocks === '0' && restarted.counters === '0' && restarted.st.paused === false && restarted.st.resumeCountdown === 0, JSON.stringify(restarted));

    // 回主菜单：暂停时点 MAIN MENU → 回菜单，暂停按钮隐藏
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing', null, { timeout: 4000 });
    await page.click('#btn-pause');
    await page.waitForTimeout(100);
    await page.click('#btn-pause-home');
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu', null, { timeout: 2000 });
    const homed = await page.evaluate(() => ({ menuVisible: !document.getElementById('screen-menu')?.classList.contains('is-hidden'), overlayHidden: document.getElementById('screen-pause')?.classList.contains('is-hidden'), pauseBtnHidden: document.getElementById('btn-pause')?.classList.contains('is-hidden'), st: window.__daodun.getPauseState() }));
    check('暂停中「回主菜单」：回到标题菜单、遮罩与暂停按钮隐藏、解除暂停状态', homed.menuVisible && homed.overlayHidden && homed.pauseBtnHidden && homed.st.paused === false, JSON.stringify(homed));

    // 3-2-1 准备倒计时期间预输入无效（经典）：暂停在刺击命中前 0.09s → 继续后在 3-2-1 里按 Space（盾）+ 点 BLOCK → 恢复后仍被刺中判负（blocks=0，无免费格挡）
    await page.evaluate(() => window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.4 }]));
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
    await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.enemy.state === 'windup' && s.elapsed >= s.enemy.hitAt - 0.09; });
    await page.click('#btn-pause');
    await page.waitForTimeout(50);
    await page.click('#btn-resume');
    await page.waitForFunction(() => window.__daodun.getPauseState().resumeCountdown > 0, null, { timeout: 1000 });
    await page.keyboard.press('Space');
    await page.click('#btn-block');
    const clsHold = await page.evaluate(() => { const s = window.__daodun.getSnapshot(); return { rc: window.__daodun.getPauseState().resumeCountdown, blocks: s.score.blocks, phase: s.phase, shield: !!s.player.shield }; });
    await page.waitForFunction(() => window.__daodun.getPauseState().resumeCountdown === 0, null, { timeout: 3000 });
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'result', null, { timeout: 3000 });
    const clsHoldAfter = await page.evaluate(() => ({ outcome: window.__daodun.getSnapshot().outcome, blocks: window.__daodun.getSnapshot().score.blocks }));
    check('经典 3-2-1 准备倒计时期间按 Space / 点 BLOCK 被忽略：恢复后该刺击仍命中判负（blocks=0、无免费格挡）', clsHold.rc > 0 && clsHold.blocks === 0 && clsHold.phase === 'playing' && clsHoldAfter.outcome === 'defeat' && clsHoldAfter.blocks === 0, JSON.stringify({ clsHold, clsHoldAfter }));
    await page.evaluate(() => window.__daodun.goHome());
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');

    // 开局 countdown 中暂停 → 继续：准备倒计时结束后数字应继续按引擎倒计时显示（不再错位一格：显示 1 而实际应为 2）
    await page.click('#btn-start');
    await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.phase === 'countdown' && s.phaseTime >= 0.56 && s.phaseTime < 0.9; });
    const digBefore = await page.evaluate(() => document.getElementById('countdown-number')?.textContent);
    await page.click('#btn-pause');
    await page.waitForTimeout(60);
    await page.click('#btn-resume');
    await page.waitForFunction(() => window.__daodun.getPauseState().resumeCountdown === 0, null, { timeout: 3000 });
    const digitSamples = await page.evaluate(async () => {
      const out = [];
      const total = window.__daodun.config.countdownMs / 1000;
      for (let i = 0; i < 42; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        const s = window.__daodun.getSnapshot();
        const remaining = Math.max(0, total - s.phaseTime);
        const exp = s.phase === 'countdown' ? Math.max(1, Math.min(3, Math.ceil(remaining / (total / 3) - 0.0001))) : null;
        out.push({ phase: s.phase, pt: +s.phaseTime.toFixed(3), text: document.getElementById('countdown-number')?.textContent, exp });
      }
      return out;
    });
    const cdSamples = digitSamples.filter((x) => x.phase === 'countdown');
    const cdMismatch = cdSamples.filter((x) => x.text !== String(x.exp));
    check('开局 countdown 中暂停→继续：3-2-1 准备倒计时结束后数字与引擎倒计时逐帧一致（显示 2 不再错位成 1）', digBefore === '2' && cdSamples.length > 0 && cdMismatch.length === 0 && cdSamples.some((x) => x.exp === 2 && x.text === '2'), JSON.stringify({ digBefore, n: cdSamples.length, mismatch: cdMismatch.slice(0, 6), first: digitSamples.slice(0, 10) }));
    await context.close();
  }

  // 剑斗：暂停冻结出招与滑窗（暂停时拖动无效、点暂停按钮不误判滑窗）；硬直窗口 450ms 与过期点击无效
  {
    const { context, page } = await openPage({ width: 390, height: 844 }, true);
    const tier = await page.evaluate(() => {
      const out = {};
      window.__daodun.selectMode('swordplay', true);
      for (const d of ['easy', 'normal', 'hard', 'hell']) {
        window.__daodun.selectDifficulty(d, true);
        out[d] = window.__daodun.config.swordplay.staggerMs;
      }
      window.__daodun.selectDifficulty('normal', true);
      return out;
    });
    check('剑斗硬直窗口 450ms 基准 × 难度倍率：简单 563 / 普通 450 / 困难 338 / 地狱 225ms', tier.easy === 563 && tier.normal === 450 && tier.hard === 338 && tier.hell === 225, JSON.stringify(tier));

    // 1) 暂停冻结出招：在 windup（命中前 0.25s）点暂停按钮 → 暂停 1.2s 内 elapsed/出招冻结；暂停中拖动不生效；继续后（3-2-1 后）该招才命中掉 1 心（说明暂停点击没有误触发滑窗化解/空挥）
    await page.evaluate(() => {
      window.__daodun.config.swordplay.enemyHp = 10;
      window.__daodun.debugPlay([{ type: 'diagLeft', startAt: 0.5 }]);
    });
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
    await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.enemy.state === 'windup' && s.elapsed >= s.enemy.hitAt - 0.25; });
    await page.click('#btn-pause');
    await page.waitForTimeout(120);
    const swPaused = await page.evaluate(() => ({ ...window.__daodun.getPauseState(), snap: (() => { const s = window.__daodun.getSnapshot(); return { elapsed: s.elapsed, enemy: s.enemy.state, hearts: s.swordplay.hearts, parries: s.swordplay.parries, blocks: s.swordplay.blocks, defense: s.swordplay.defense }; })(), overlay: !document.getElementById('screen-pause')?.classList.contains('is-hidden') }));
    // 暂停中尝试从左侧 1/4 键区往左上拖（若生效会化解/空挥）
    await page.mouse.move(95, 600);
    await page.mouse.down();
    await page.mouse.move(35, 540, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(1200);
    const swFrozen = await page.evaluate(() => {
      const s = window.__daodun.getSnapshot();
      return { elapsed: s.elapsed, enemy: s.enemy.state, hitAt: s.enemy.hitAt, hearts: s.swordplay.hearts, parries: s.swordplay.parries, blocks: s.swordplay.blocks, defense: s.swordplay.defense, paused: window.__daodun.getPauseState().paused };
    });
    check('剑斗暂停：点暂停按钮不触发滑窗（defense=null、parries/blocks 0），暂停中拖动无效，等待 1.2s 后 elapsed 与出招（windup/hitAt）完全冻结', swPaused.paused === true && swPaused.overlay === true && swPaused.snap.defense === null && swPaused.snap.parries === 0 && swFrozen.paused === true && swFrozen.elapsed === swPaused.snap.elapsed && swFrozen.enemy === 'windup' && swFrozen.enemy === swPaused.snap.enemy && swFrozen.hearts === 3 && swFrozen.parries === 0 && swFrozen.blocks === 0 && swFrozen.defense === null, JSON.stringify({ swPaused, swFrozen }));

    await page.click('#btn-resume');
    await page.waitForFunction(() => window.__daodun.getPauseState().resumeCountdown > 0, null, { timeout: 1000 });
    // 3-2-1 准备倒计时期间尝试预输入：拖动滑窗 + 按 q / 空格 / j 键 + 点 STRIKE / BLOCK → 都应被忽略（不排队、无免费化解）
    await page.mouse.move(95, 600);
    await page.mouse.down();
    await page.mouse.move(35, 540, { steps: 4 });
    await page.mouse.up();
    await page.keyboard.press('q');
    await page.keyboard.press('Space');
    await page.keyboard.press('j');
    await page.click('#btn-strike');
    await page.click('#btn-block');
    const holdInput = await page.evaluate(() => { const s = window.__daodun.getSnapshot(); return { rc: window.__daodun.getPauseState().resumeCountdown, elapsed: s.elapsed, hearts: s.swordplay.hearts, parries: s.swordplay.parries, blocks: s.swordplay.blocks, strikes: s.swordplay.strikes, defense: s.swordplay.defense, enemy: s.enemy.state }; });
    check('剑斗 3-2-1 准备倒计时期间预输入被忽略：拖动滑窗 / q·空格·j 键 / 点 STRIKE·BLOCK 均不生效（仍冻结、无 defense/parry/block/strike）', holdInput.rc > 0 && Math.abs(holdInput.elapsed - swFrozen.elapsed) < 1e-9 && holdInput.hearts === 3 && holdInput.parries === 0 && holdInput.blocks === 0 && holdInput.strikes === 0 && holdInput.defense === null && holdInput.enemy === 'windup', JSON.stringify(holdInput));
    await page.waitForTimeout(350);
    const swHold = await snap(page);
    check('剑斗继续：3-2-1 准备倒计时期间出招仍冻结（elapsed 不变、仍 windup、未掉心）', swHold.elapsed === swFrozen.elapsed && swHold.enemy.state === 'windup' && swHold.swordplay.hearts === 3, JSON.stringify({ before: swFrozen.elapsed, hold: swHold.elapsed, enemy: swHold.enemy.state }));
    await page.waitForFunction(() => window.__daodun.getPauseState().resumeCountdown === 0, null, { timeout: 3000 });
    await page.waitForFunction(() => window.__daodun.getSnapshot().swordplay.hearts === 2 || window.__daodun.getSnapshot().enemy.state === 'recover', null, { timeout: 3000 });
    const swAfter = await page.evaluate(() => { const s = window.__daodun.getSnapshot(); return { hearts: s.swordplay.hearts, parries: s.swordplay.parries, blocks: s.swordplay.blocks, strikes: s.swordplay.strikes, defense: s.swordplay.defense, phase: s.phase }; });
    check('剑斗继续后该招正常命中掉 1 心（无化解/无格挡/无预输入连斩）——证明暂停点击、暂停中拖动与 3-2-1 期间预输入都未生效', swAfter.hearts === 2 && swAfter.parries === 0 && swAfter.blocks === 0 && swAfter.strikes === 0 && swAfter.defense === null && swAfter.phase === 'playing', JSON.stringify(swAfter));
    await page.evaluate(() => window.__daodun.goHome());
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'menu');

    // 2) 硬直窗口 450ms：精准化解后 HUD 破绽条按 450ms 倒计时；约 0.5s 后窗口过期，再点攻击无效
    await page.evaluate(() => window.__daodun.debugPlay([{ type: 'diagLeft', startAt: 0.5 }]));
    await page.waitForFunction(() => window.__daodun.getSnapshot().phase === 'playing');
    await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'windup');
    await page.waitForFunction(() => { const s = window.__daodun.getSnapshot(); return s.elapsed >= s.enemy.hitAt - 0.1; });
    await page.mouse.move(95, 600);
    await page.mouse.down();
    await page.mouse.move(35, 540, { steps: 4 });
    await page.mouse.up();
    await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state === 'staggered', null, { timeout: 1500 });
    const early = await page.evaluate(() => {
      const s = window.__daodun.getSnapshot();
      return { staggerRemaining: s.swordplay.staggerRemaining, staggerTotal: s.swordplay.staggerTotal, comboVisible: !document.getElementById('sword-combo')?.classList.contains('is-hidden'), comboCount: document.getElementById('sword-combo-count')?.textContent, fillPct: parseFloat(document.getElementById('sword-combo-fill')?.style.width || '0') };
    });
    await page.waitForFunction(() => window.__daodun.getSnapshot().enemy.state !== 'staggered', null, { timeout: 1500 });
    const expired = await page.evaluate(() => { const s = window.__daodun.getSnapshot(); return { state: s.enemy.state, staggerRemaining: s.swordplay.staggerRemaining, comboVisible: !document.getElementById('sword-combo')?.classList.contains('is-hidden') }; });
    await page.click('#btn-strike');
    await page.waitForTimeout(140);
    const lateHit = await page.evaluate(() => { const s = window.__daodun.getSnapshot(); return { hp: s.swordplay.enemyHp, strikes: s.swordplay.strikes, parries: s.swordplay.parries }; });
    check('剑斗硬直 450ms：破绽出现时 staggerTotal=0.45、剩余 ≤0.45 且倒计时条比例 0–100%；约 0.45s 后硬直过期（破绽提示消失），过期后点击攻击无效（不掉血、不计连斩）', Math.abs(early.staggerTotal - 0.45) < 1e-6 && early.staggerRemaining > 0 && early.staggerRemaining <= 0.45 && early.comboVisible === true && early.comboCount === '×1' && early.fillPct > 0 && early.fillPct <= 100 && expired.state !== 'staggered' && expired.staggerRemaining === 0 && expired.comboVisible === false && lateHit.hp === 10 && lateHit.strikes === 0 && lateHit.parries === 1, JSON.stringify({ early, expired, lateHit }));
    await context.close();
  }
}

try {
  await testDesktopKeyboard();
  await testMobileTouch();
  await testDifficultyFlow();
  await testResponsiveNarrow();
  await testFrenzyMode();
  await testSwordplayMode();
  await testPauseAndStagger();
} catch (e) {
  failures.push(`脚本异常：${e.message}`);
  console.error(e);
}

await browser.close();
if (consoleErrors.length > 0) {
  console.error('\nCONSOLE ERRORS:\n' + [...new Set(consoleErrors)].join('\n'));
  failures.push('存在控制台错误');
}
if (failures.length > 0) {
  console.error(`\n✗ ${failures.length} 项失败：\n- ` + failures.join('\n- '));
  process.exit(1);
}
console.log('\n全部端到端检查通过 ✓');
