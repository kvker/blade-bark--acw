#!/usr/bin/env node
/**
 * web-mobile 构建产物的浏览器冒烟测试（Chrome 手机视口 + CDP 触控）：
 * 菜单交互/偏好持久化/音乐开关 → 经典模式倒计时/格挡/抢攻/暂停/重开/回主菜单 → 结算 → 狂暴 → 剑斗滑动化解/硬击 →
 * 横竖屏切换。运行前需先构建 build/web-mobile：
 *   node tests/browser-smoke.mjs --out /path/to/screenshots
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..');
const buildDir = path.join(projectRoot, 'build', 'web-mobile');
const args = process.argv.slice(2);
const outArgIndex = args.indexOf('--out');
const shotDir = outArgIndex >= 0 && args[outArgIndex + 1] ? path.resolve(args[outArgIndex + 1]) : path.join(projectRoot, 'tests', 'screenshots');
fs.mkdirSync(shotDir, { recursive: true });

if (!fs.existsSync(path.join(buildDir, 'index.html'))) {
    console.error('未找到 build/web-mobile，请先在项目根目录执行构建（见 README）。');
    process.exit(1);
}

function resolvePlaywright() {
    const candidates = [
        process.env.PLAYWRIGHT_PATH,
        path.join(projectRoot, 'node_modules', 'playwright-core'),
        path.resolve(projectRoot, '..', 'game', 'node_modules', 'playwright-core'),
    ].filter(Boolean);
    for (const dir of candidates) {
        if (fs.existsSync(path.join(dir, 'package.json'))) {
            const req = createRequire(path.join(dir, 'noop.js'));
            return req(dir);
        }
    }
    throw new Error('找不到 playwright-core；请设置 PLAYWRIGHT_PATH 或安装依赖');
}

const MIME = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
    '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.bin': 'application/octet-stream',
    '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
};

function startServer() {
    const server = http.createServer((req, res) => {
        const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        let filePath = path.join(buildDir, urlPath === '/' ? 'index.html' : urlPath);
        if (!path.resolve(filePath).startsWith(path.resolve(buildDir))) {
            res.writeHead(403); res.end('forbidden'); return;
        }
        if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, 'index.html');
        if (!fs.existsSync(filePath)) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        fs.createReadStream(filePath).pipe(res);
    });
    return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

const results = [];
function check(cond, message) {
    results.push({ ok: !!cond, message });
    if (!cond) console.error(`  ✗ ${message}`);
    else console.log(`  ✓ ${message}`);
}

const { chromium } = resolvePlaywright();
const { server, port } = await startServer();
const chromePath = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({
    headless: true,
    executablePath: chromePath,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await context.newPage();
const pageErrors = [];
const consoleErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));
page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('favicon')) consoleErrors.push(m.text());
});

const cdp = await context.newCDPSession(page);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function tap(x, y) { await page.touchscreen.tap(x, y); await sleep(90); }
async function swipe(x0, y0, dx, dy, steps = 3, stepDelay = 5) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1 }] });
    for (let i = 1; i <= steps; i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + dx * i / steps, y: y0 + dy * i / steps, id: 1 }] });
        await sleep(stepDelay);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function waitFor(desc, fn, timeout = 8000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
        const v = await page.evaluate(fn);
        if (v) return v;
        await sleep(12);
    }
    throw new Error(`等待超时：${desc}`);
}
const snap = () => page.evaluate(() => window.__daodun.getSnapshot());

// 竖屏菜单固定坐标（设计稿 390×844，scale=1）
const P = {
    modeClassic: [75, 309], modeFrenzy: [195, 309], modeSwordplay: [315, 309],
    diffNormal: [150, 368], diffHell: [329, 368],
    dur30: [61, 427], dur120: [240, 427],
    start: [195, 522], music: [195, 590],
    padStrike: [97, 698], padBlock: [292, 698],
    pauseResume: [195, 431], pauseRestart: [195, 487], pauseHome: [195, 543],
    resultRetry: [195, 526], resultHome: [195, 576],
};
const SWORD_DIR = { thrust: 'right', chop: 'up', diagLeft: 'upLeft', diagRight: 'upRight', sweepLeft: 'downLeft', sweepRight: 'downRight' };
const SWORD_WEAPON = { chop: 'blade', diagLeft: 'blade', diagRight: 'blade', thrust: 'shield', sweepLeft: 'shield', sweepRight: 'shield' };
const SWORD_VEC = { right: [90, 0], up: [0, -90], upLeft: [-70, -70], upRight: [70, -70], downLeft: [-70, 70], downRight: [70, 70] };

try {
    console.log('1. 加载与菜单');
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
    await waitFor('游戏入口就绪', () => !!window.__daodun, 15000);
    await sleep(700);
    const meta = await page.evaluate(() => ({
        title: document.title, lang: document.documentElement.lang, desc: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
        hookKeys: Object.keys(window.__daodun),
        audio: window.__daodun.getAudioState(),
    }));
    check(meta.title === 'Blade & Bark — A Duel Under the Blood Moon', '页面标题为英文游戏标题');
    check(meta.lang === 'en' && meta.desc.includes('vampire'), '页面语言 en 与英文 meta 描述已设置');
    check(['startRound', 'debugPlay', 'selectMode', 'selectDifficulty', 'selectDuration', 'swipe', 'swordTap', 'getPauseState', 'goHome', 'pauseGame', 'resumeGame', 'getSnapshot', 'getTimeline'].every((k) => meta.hookKeys.includes(k)), '__daodun 调试钩子完整');
    check((await snap()).phase === 'menu', '初始处于菜单阶段');
    await page.screenshot({ path: path.join(shotDir, '01-menu.png') });

    console.log('2. 菜单选择 / 音乐 / 本地存储');
    await tap(...P.diffHell);
    await tap(...P.dur120);
    await tap(...P.music);
    await sleep(150);
    const prefs1 = await page.evaluate(() => ({
        diff: window.__daodun.getDifficulty(), dur: window.__daodun.getDuration(), music: window.__daodun.getMusicEnabled(),
        audio: window.__daodun.getAudioState(), ls: Object.fromEntries(Object.entries(localStorage)),
    }));
    check(prefs1.diff === 'hell' && prefs1.dur === 120, '难度/时长选择生效');
    check(prefs1.music === false && prefs1.ls['daodun-dog.music'] === '0', '音乐开关关闭并写入偏好');
    check(prefs1.audio.unlocked === true, '首次触摸后音频解锁');
    await tap(...P.music);
    await tap(...P.diffNormal);
    await tap(...P.dur30);
    await tap(...P.modeSwordplay);
    check(await page.evaluate(() => window.__daodun.getMode()) === 'swordplay', '模式切换到 SWORDPLAY');
    await page.screenshot({ path: path.join(shotDir, '02-menu-swordplay.png') });
    await tap(...P.modeClassic);

    console.log('3. 经典模式：倒计时 / 双键 / 格挡 / 抢攻');
    await page.evaluate(() => window.__daodun.debugPlay([{ type: 'thrust', startAt: 0.7 }, { type: 'chop', startAt: 2.2 }]));
    await sleep(200);
    check((await snap()).phase === 'countdown', '开始后进入 countdown');
    await page.screenshot({ path: path.join(shotDir, '03-countdown.png') });
    await waitFor('进入对局', () => window.__daodun.getSnapshot().phase === 'playing', 5000);
    await sleep(800);
    // 刺击前突：点按盾挡
    await waitFor('等待刺击前摇', () => { const s = window.__daodun.getSnapshot(); return s.enemy.state === 'windup' && s.enemy.attack === 'thrust'; }, 3000);
    await tap(...P.padBlock);
    await waitFor('格挡成功计数', () => window.__daodun.getSnapshot().score.blocks === 1, 2000);
    check(true, '盾挡成功 +1');
    // 竖劈前摇：点按刺击抢攻
    await waitFor('等待竖劈前摇', () => { const s = window.__daodun.getSnapshot(); return s.enemy.state === 'windup' && s.enemy.attack === 'chop'; }, 3000);
    await tap(...P.padStrike);
    await waitFor('抢攻成功计数', () => window.__daodun.getSnapshot().score.counters === 1, 2000);
    check(true, '刺击抢攻 +1');
    await page.screenshot({ path: path.join(shotDir, '04-classic-counter.png') });
    const audioAfterPlay = await page.evaluate(() => window.__daodun.getAudioState());
    check(audioAfterPlay.state === 'running' && audioAfterPlay.bars >= 1, '对局中 WebAudio 运行且 BGM 调度正常');

    console.log('4. 暂停 / 继续 / 重新开始 / 回主菜单');
    await page.keyboard.press('p');
    await sleep(150);
    check((await page.evaluate(() => window.__daodun.getPauseState())).paused === true, 'P 键暂停');
    await page.screenshot({ path: path.join(shotDir, '05-pause.png') });
    await tap(...P.pauseResume);
    const resumed = await page.evaluate(() => window.__daodun.getPauseState());
    check(resumed.paused === false && resumed.resumeCountdown > 0, 'RESUME 后进入 3-2-1 准备倒计时');
    await waitFor('准备倒计时结束', () => window.__daodun.getSnapshot().phase === 'playing', 4000);
    await page.keyboard.press('p');
    await sleep(120);
    await tap(...P.pauseRestart);
    await sleep(150);
    const restarted = await snap();
    check(restarted.phase === 'countdown' && restarted.score.blocks === 0 && restarted.score.counters === 0, 'RESTART 重开本局并清零得分');
    await page.keyboard.press('p');
    await sleep(120);
    await tap(...P.pauseHome);
    await sleep(200);
    check((await snap()).phase === 'menu', '暂停遮罩 MAIN MENU 回到菜单');

    console.log('5. 结算 / 重试 / 最佳记录');
    const before = await page.evaluate(() => localStorage.getItem('daodun-dog.best.v3'));
    await page.evaluate(() => window.__daodun.debugPlay([{ type: 'chop', startAt: 0.4 }]));
    await waitFor('失败结算', () => window.__daodun.getSnapshot().phase === 'result', 8000);
    await sleep(1400);
    const result = await snap();
    check(result.outcome === 'defeat', '被竖劈击中后结算为失败');
    const afterBest = await page.evaluate(() => localStorage.getItem('daodun-dog.best.v3'));
    check(afterBest && afterBest !== before && afterBest.includes('chop') === false, '最佳记录写入 localStorage');
    await page.screenshot({ path: path.join(shotDir, '06-result-defeat.png') });
    await tap(...P.resultRetry);
    await sleep(150);
    check((await snap()).phase === 'countdown', 'PLAY AGAIN 重新开局');
    await page.keyboard.press('p');
    await sleep(100);
    await page.evaluate(() => { const d = window.__daodun; if (d.getPauseState().paused) d.resumeGame(); });
    await sleep(100);
    await page.evaluate(() => window.__daodun.goHome());
    await sleep(150);

    console.log('6. 狂暴模式');
    await page.evaluate(() => window.__daodun.selectMode('frenzy'));
    await page.evaluate(() => window.__daodun.startRound());
    await waitFor('狂暴对局进行中', () => window.__daodun.getSnapshot().phase === 'playing', 5000);
    const frenzyTimeline = await page.evaluate(() => window.__daodun.getTimeline());
    check(Array.isArray(frenzyTimeline) && frenzyTimeline.length > 10 && frenzyTimeline.some((e) => typeof e.burstIndex === 'number'), '狂暴时间线包含连段与多刀');
    await page.screenshot({ path: path.join(shotDir, '07-frenzy.png') });
    await page.evaluate(() => window.__daodun.goHome());
    await sleep(120);

    console.log('7. 剑斗模式：六向滑动化解 + 破绽重击');
    await page.evaluate(() => window.__daodun.selectMode('swordplay'));
    await page.evaluate(() => window.__daodun.startRound());
    await waitFor('剑斗对局进行中', () => window.__daodun.getSnapshot().phase === 'playing', 5000);
    const sp0 = await snap();
    check(sp0.swordplay?.enemyHp === 10 && sp0.swordplay?.hearts === 3, '剑斗初始 BOSS 10 血 / 3 心');
    let parried = false;
    let hit = false;
    const start = Date.now();
    while (Date.now() - start < 12000 && !hit) {
        const s = await page.evaluate(() => {
            const x = window.__daodun.getSnapshot();
            return { phase: x.phase, state: x.enemy.state, attack: x.enemy.attack, hitAt: x.enemy.hitAt, elapsed: x.elapsed, hp: x.swordplay?.enemyHp, hearts: x.swordplay?.hearts };
        });
        if (s.phase === 'result') break;
        if (s.state === 'windup' && s.attack) {
            const remain = s.hitAt - s.elapsed;
            if (remain < 0.17 && remain > 0) {
                const d = SWORD_DIR[s.attack];
                const w = SWORD_WEAPON[s.attack];
                const vec = SWORD_VEC[d];
                await swipe(w === 'blade' ? 120 : 270, 520, vec[0], vec[1]);
                await sleep(25);
                const st = await snap();
                if (st.enemy.state === 'staggered') {
                    parried = true;
                    if (!fs.existsSync(path.join(shotDir, '08-swordplay-parry.png'))) {
                        // 先截图会拖过硬直窗口，因此只在首次命中后再截图
                    }
                    await tap(...P.padStrike);
                    await sleep(60);
                    const got = await snap();
                    if ((got.swordplay?.enemyHp ?? 10) < s.hp) {
                        hit = true;
                        await page.screenshot({ path: path.join(shotDir, '08-swordplay-hit.png') });
                    }
                }
                await sleep(60);
            }
        }
        await sleep(5);
    }
    check(parried, '剑斗六向滑动触发精准化解');
    check(hit, '硬直期间点击短刀攻击命中，BOSS 掉血');
    const sp1 = await snap();
    check((sp1.swordplay?.parries ?? 0) >= 1 && (sp1.swordplay?.strikes ?? 0) >= 1, '剑斗统计记录精准化解与命中');
    await page.evaluate(() => window.__daodun.goHome());
    await sleep(120);

    console.log('8. 横竖屏切换与横屏交互');
    await page.setViewportSize({ width: 844, height: 390 });
    await sleep(500);
    check((await snap()).phase === 'menu', '旋转到横屏后仍在菜单');
    await page.screenshot({ path: path.join(shotDir, '09-landscape-menu.png') });
    await tap(604, 145); // 横屏 SWORDPLAY 按钮
    await sleep(150);
    check(await page.evaluate(() => window.__daodun.getMode()) === 'swordplay', '横屏点击 SWORDPLAY 生效');
    await tap(422, 145); // FRENZY
    check(await page.evaluate(() => window.__daodun.getMode()) === 'frenzy', '横屏点击 FRENZY 生效');
    await tap(240, 145); // CLASSIC
    await tap(422, 328); // 横屏开始
    await waitFor('横屏经典对局开始', () => window.__daodun.getSnapshot().phase === 'playing', 5000);
    await page.screenshot({ path: path.join(shotDir, '10-landscape-game.png') });
    await page.setViewportSize({ width: 390, height: 844 });
    await sleep(500);
    check((await page.evaluate(() => window.__daodun.getSnapshot().phase)) === 'playing', '转回竖屏后对局继续');
    await page.evaluate(() => window.__daodun.goHome());
    await sleep(150);

    console.log('9. 页面错误检查');
    check(pageErrors.length === 0, `无未捕获页面错误（${pageErrors.length}）`);
    if (consoleErrors.length) console.error('  console errors:', consoleErrors);
    check(consoleErrors.length === 0, `无控制台错误（${consoleErrors.length}）`);
} catch (error) {
    console.error('冒烟测试异常：', error.message);
    results.push({ ok: false, message: error.message });
    try { await page.screenshot({ path: path.join(shotDir, 'error.png') }); } catch { /* ignore */ }
} finally {
    await browser.close();
    server.close();
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n浏览器冒烟：${results.length - failed} passed, ${failed} failed, 共 ${results.length} 项`);
if (failed > 0) process.exit(1);
