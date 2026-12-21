#!/usr/bin/env node
/**
 * TapTap 16:9 宣传图（1920×1080，JPEG < 2MB）—— 主视觉 + 标题字标 + 卖点排版的「后期排版宣传图」。
 *
 * 背景：TapTap 审核驳回「宣传图（16:9）-android 直接使用了游戏原生截图」，
 * 宣传图位需要后期排版设计（不是游戏内 UI 截图）。本脚本用 HTML/CSS 排版 + Playwright 渲染，
 * 底图用 gpt-image-2 生成的主视觉 `store/raw/taptap-promo-hero-16x9.png`
 * （由 `scripts/generate-art.mjs <prompt> store/raw/taptap-promo-hero-16x9.png 1536x1024 high` 生成；
 *  提示词在 `store/raw/taptap-promo-hero.prompt.txt`），缺少底图时回退到 `store/keyart-16x9.png`。
 *
 * 两个版式：
 *   - 默认「纯标题版」（TapTap 机审要求：宣传图除完整游戏标题外不得有其他文字/副标题/卖点/标语）：
 *     只保留「刀盾狗 / 暗夜拼刀」（中文两行字标）或「BLADE & BARK」（英文）标题 + 主视觉 + 装饰边框/金色花纹。
 *   - `--full`「完整排版版」（含眉标、副标题、守夜印章、底部 4 张卖点卡）：供允许卖点文字的其它渠道/复用；
 *     TapTap 16:9 宣传图位**不要**用这版（机审 precheck 会判 rejected）。
 *
 * 用法：
 *   node scripts/taptap-promo.mjs            # 纯标题版：中文 + 英文两版
 *   node scripts/taptap-promo.mjs zh         # 仅中文 → store/taptap/zh/cover-1920x1080.jpg
 *   node scripts/taptap-promo.mjs en         # 仅英文 → store/taptap/cover-1920x1080.jpg
 *   node scripts/taptap-promo.mjs --full     # 完整排版版（覆盖同名输出，谨慎）
 * 可选 `--keep-png`：另存 PNG 母版到 store/tmp/promo-{zh,en}[-full].png（不随平台包上传）。
 */
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const args = process.argv.slice(2);
const keepPng = args.includes('--keep-png');
const variant = args.includes('--full') ? 'full' : 'title';
const only = args.find((a) => a === 'zh' || a === 'en');
const locales = only ? [only] : ['zh', 'en'];

const heroFile = [
  path.join(root, 'store', 'raw', 'taptap-promo-hero-16x9.png'),
  path.join(root, 'store', 'keyart-16x9.png'),
].find((p) => fs.existsSync(p));
if (!heroFile) {
  console.error('找不到主视觉底图：store/raw/taptap-promo-hero-16x9.png 或 store/keyart-16x9.png');
  process.exit(1);
}
const heroDataUrl = `data:image/png;base64,${fs.readFileSync(heroFile).toString('base64')}`;

const exe = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ffmpeg = fs.existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';

const W = 1920;
const H = 1080;

/** 文案（中/英）：标题字标、副标题、卖点。改文案只改这里。 */
const COPY = {
  zh: {
    out: path.join(root, 'store', 'taptap', 'zh', 'cover-1920x1080.jpg'),
    eyebrow: '暗夜墓园 · 节奏格挡 · 一刀定生死',
    title: '刀盾狗',
    titleSub: '暗夜拼刀',
    pureTitle: '刀盾狗',
    pureSub: '暗夜拼刀',
    seal: '守夜',
    tagline: '看清前摇，见招拆招——血月之下的拼刀对决',
    chips: [
      { icon: 'modes', title: '三模式', sub: '经典 · 狂暴 · 剑斗' },
      { icon: 'arrows', title: '剑斗方向化解', sub: '六向箭标 · 短刀 / 盾牌起手' },
      { icon: 'burst', title: '硬直破绽', sub: '精准化解 → 破绽一刀反击' },
      { icon: 'tiers', title: '四档难度 × BOSS 血量', sub: '10 / 20 / 40 / 100 滴血 · 至死方休' },
    ],
  },
  en: {
    out: path.join(root, 'store', 'taptap', 'cover-1920x1080.jpg'),
    eyebrow: 'A DUEL UNDER THE BLOOD MOON',
    title: 'BLADE & BARK',
    titleSub: '',
    pureTitle: 'BLADE & BARK',
    pureSub: '',
    seal: 'VIGIL',
    tagline: 'Read the wind-up. Answer in kind.',
    chips: [
      { icon: 'modes', title: '3 MODES', sub: 'CLASSIC · FRENZY · SWORDPLAY' },
      { icon: 'arrows', title: 'DIRECTIONAL PARRY', sub: '6 cues · dagger / shield swipe' },
      { icon: 'burst', title: 'STAGGER BREAK', sub: 'Perfect parry → one-hit punish' },
      { icon: 'tiers', title: 'DIFFICULTY × BOSS HP', sub: '10 / 20 / 40 / 100 HP · no timer' },
    ],
  },
};

const ICONS = {
  modes: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h6v10H4z"/><path d="M10 7h5v10h-5z"/><path d="M15 7h5v10h-5z"/><path d="M7 10v4M12.5 10v4M17.5 10v4"/></svg>`,
  arrows: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18"/><path d="M8 7l4-4 4 4"/><path d="M8 17l4 4 4-4"/><path d="M3 12h18"/><path d="M7 8l-4 4 4 4"/><path d="M17 8l4 4-4 4"/></svg>`,
  burst: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.2 5.6L20 6l-3 5 3 5-5.8-1.6L12 20l-2.2-5.6L4 16l3-5-3-5 5.8 1.6z"/><circle cx="12" cy="11" r="1.6" fill="currentColor" stroke="none"/></svg>`,
  tiers: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19V9M10 19V5M15 19v-7M20 19V8"/><path d="M3 19h18"/></svg>`,
};

function html(locale, variant = 'title') {
  const c = COPY[locale];
  const isTitle = variant === 'title';
  const chips = c.chips
    .map(
      (chip) => `
      <div class="chip">
        <div class="chip__icon">${ICONS[chip.icon]}</div>
        <div class="chip__text">
          <div class="chip__title">${chip.title}</div>
          <div class="chip__sub">${chip.sub}</div>
        </div>
      </div>`,
    )
    .join('');
  const isZh = locale === 'zh';
  return `<!doctype html>
<html lang="${isZh ? 'zh-CN' : 'en'}">
<head>
<meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #05040c; }
  body { font-family: "PingFang SC", "Avenir Next", "Helvetica Neue", sans-serif; color: #fff; }
  .poster { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; isolation: isolate; }
  .hero {
    position: absolute; inset: 0; width: 100%; height: 100%;
    object-fit: cover; object-position: 50% 46%;
    filter: saturate(1.08) contrast(1.04);
  }
  /* 顶部与左侧压暗，保证标题可读；底部渐变压暗托住卖点条 */
  .scrim-top { position: absolute; inset: 0 0 auto 0; height: 460px;
    background: linear-gradient(180deg, rgba(5,4,13,.94) 0%, rgba(5,4,13,.72) 34%, rgba(5,4,13,.25) 72%, rgba(5,4,13,0) 100%); }
  .scrim-left { position: absolute; inset: 0;
    background: radial-gradient(ellipse 58% 52% at 22% 26%, rgba(5,4,13,.80) 0%, rgba(5,4,13,.42) 48%, rgba(5,4,13,0) 78%); }
  .scrim-bottom { position: absolute; inset: auto 0 0 0; height: 360px;
    background: linear-gradient(0deg, rgba(5,4,13,.97) 0%, rgba(5,4,13,.86) 34%, rgba(5,4,13,.35) 72%, rgba(5,4,13,0) 100%); }
  .vignette { position: absolute; inset: 0;
    box-shadow: inset 0 0 220px 40px rgba(0,0,0,.72); pointer-events: none; }
  .grain { position: absolute; inset: 0; opacity: .05; mix-blend-mode: overlay;
    background-image: radial-gradient(rgba(255,255,255,.7) .6px, transparent .7px); background-size: 3px 3px; }

  .frame { position: absolute; inset: 30px; border: 1px solid rgba(246, 205, 128, .26); pointer-events: none; }
  .frame::before, .frame::after { content: ""; position: absolute; width: 52px; height: 52px; border: 2px solid rgba(246, 205, 128, .70); }
  .frame::before { left: -2px; top: -2px; border-right: none; border-bottom: none; }
  .frame::after { right: -2px; bottom: -2px; border-left: none; border-top: none; }
  .frame b::before, .frame b::after { content: ""; position: absolute; width: 52px; height: 52px; border: 2px solid rgba(246, 205, 128, .70); }
  .frame b::before { right: -2px; top: -2px; left: auto; border-left: none; border-bottom: none; }
  .frame b::after { left: -2px; bottom: -2px; right: auto; border-right: none; border-top: none; }

  /* 标题区（左上） */
  .title { position: absolute; left: 104px; top: 78px; display: flex; flex-direction: column; align-items: flex-start; }
  .eyebrow { display: flex; align-items: center; gap: 18px; font-family: "Avenir Next", "PingFang SC", sans-serif;
    font-size: ${isZh ? 30 : 27}px; font-weight: 600; letter-spacing: ${isZh ? '.30em' : '.36em'};
    color: #f7cf8b; text-shadow: 0 2px 10px rgba(0,0,0,.85); }
  .eyebrow::before { content: ""; width: 70px; height: 2px; background: linear-gradient(90deg, rgba(247,207,139,0), #f7cf8b); }
  .wordmark { display: flex; align-items: flex-end; gap: 28px; margin-top: 14px; }
  .wordmark__main {
    font-family: ${isZh ? '"Songti SC", "STSong", Georgia, serif' : '"Baskerville", "Iowan Old Style", Georgia, serif'};
    font-weight: 900; font-size: ${isZh ? 196 : 148}px; line-height: .98;
    letter-spacing: ${isZh ? '.04em' : '.035em'};
    background: linear-gradient(180deg, #fff7e2 0%, #ffe0a0 30%, #f6b24a 58%, #d9862a 82%, #a95c18 100%);
    -webkit-background-clip: text; background-clip: text; color: transparent;
    filter: drop-shadow(0 5px 0 rgba(40,16,4,.72)) drop-shadow(0 14px 34px rgba(0,0,0,.78)) drop-shadow(0 0 26px rgba(255,170,60,.28));
    padding-right: 8px;
  }
  .wordmark__side { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; padding-bottom: ${isZh ? 26 : 22}px; }
  .wordmark__sub { font-family: "Songti SC", "STSong", Georgia, serif; font-weight: 800; font-size: ${isZh ? 58 : 40}px;
    letter-spacing: ${isZh ? '.22em' : '.30em'}; color: #ffe9c2;
    text-shadow: 0 3px 0 rgba(40,16,4,.7), 0 8px 22px rgba(0,0,0,.8); }
  .seal { display: inline-flex; align-items: center; justify-content: center; padding: 6px 12px 5px;
    border: 2px solid #e6553f; border-radius: 7px; color: #ffd9c8; background: rgba(160, 28, 26, .78);
    font-family: "Songti SC", "STSong", serif; font-weight: 800; font-size: ${isZh ? 30 : 24}px; letter-spacing: ${isZh ? '.18em' : '.22em'};
    box-shadow: 0 4px 16px rgba(0,0,0,.55); }
  .tagline { margin-top: 20px; font-family: "PingFang SC", "Avenir Next", sans-serif; font-weight: 600;
    font-size: ${isZh ? 40 : 38}px; letter-spacing: ${isZh ? '.12em' : '.05em'}; color: #f4ead9;
    text-shadow: 0 2px 0 rgba(12,8,18,.85), 0 6px 22px rgba(0,0,0,.9); }
  .tagline i { font-style: normal; color: #ffc36b; }

  /* 纯标题版（TapTap 机审：只有完整游戏标题） */
  .title--pure { left: 104px; top: 64px; }
  .title--pure .wordmark { margin-top: 0; gap: 34px; align-items: flex-end; }
  .title--pure .wordmark__main { font-size: ${isZh ? 238 : 172}px; }
  .title--pure .wordmark__sub { font-size: ${isZh ? 90 : 40}px; line-height: 1; }
  .title--pure .wordmark__side { padding-bottom: ${isZh ? 30 : 0}px; gap: 0; }
  .ornament { display: flex; align-items: center; gap: 14px; margin-top: 14px; margin-left: 6px; }
  .ornament span { display: block; height: 2px; width: 220px; background: linear-gradient(90deg, rgba(247,207,139,.85), rgba(247,207,139,0)); }
  .ornament span:last-child { transform: scaleX(-1); }
  .ornament svg { width: 26px; height: 26px; color: #f7cf8b; filter: drop-shadow(0 2px 6px rgba(0,0,0,.8)); }

  /* 卖点条（底部） */
  .chips { position: absolute; left: 70px; right: 70px; bottom: 62px; display: flex; justify-content: space-between; gap: 14px; }
  .chip { flex: 0 0 auto; display: flex; align-items: center; gap: 16px; height: 116px; padding: 0 22px;
    background: linear-gradient(180deg, rgba(26,20,48,.86) 0%, rgba(12,10,26,.90) 100%);
    border: 1.5px solid rgba(246, 196, 112, .46); border-radius: 18px;
    box-shadow: 0 12px 34px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,226,170,.18); }
  .chip__icon { flex: 0 0 56px; width: 56px; height: 56px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    color: #ffd48a; background: radial-gradient(circle at 35% 30%, rgba(255,196,100,.28), rgba(120,64,20,.25) 70%);
    border: 1.5px solid rgba(246, 196, 112, .62); box-shadow: 0 0 18px rgba(255,170,70,.22); }
  .chip__icon svg { width: 33px; height: 33px; }
  .chip__text { min-width: 0; }
  .chip__title { font-family: "PingFang SC", "Avenir Next", sans-serif; font-weight: 800; font-size: ${isZh ? 31 : 25}px;
    letter-spacing: ${isZh ? '.06em' : '.05em'}; color: #ffe7b8; white-space: nowrap; line-height: 1.2; }
  .chip__sub { margin-top: 6px; font-family: "PingFang SC", "Avenir Next", sans-serif; font-weight: 500; font-size: ${isZh ? 23 : 20}px;
    letter-spacing: ${isZh ? '.04em' : '.03em'}; color: #c9c2dd; white-space: nowrap; line-height: 1.2; }
</style>
</head>
<body>
  <div class="poster">
    <img class="hero" src="${heroDataUrl}" alt="">
    <div class="scrim-left"></div>
    <div class="scrim-top"></div>
    <div class="scrim-bottom"></div>
    <div class="vignette"></div>
    <div class="grain"></div>
    <div class="frame"><b></b></div>
    ${isTitle ? `
    <div class="title title--pure">
      <div class="wordmark">
        <div class="wordmark__main">${c.pureTitle}</div>
        ${c.pureSub ? `<div class="wordmark__side"><div class="wordmark__sub">${c.pureSub}</div></div>` : ''}
      </div>
      <div class="ornament"><span></span><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8l3.1 7.1 7.1 3.1-7.1 3.1L12 22.2l-3.1-7.1L1.8 12l7.1-3.1z"/></svg><span></span></div>
    </div>` : `
    <div class="title">
      <div class="eyebrow">${c.eyebrow}</div>
      <div class="wordmark">
        <div class="wordmark__main">${c.title}</div>
        <div class="wordmark__side">
          ${c.titleSub ? `<div class="wordmark__sub">${c.titleSub}</div>` : ''}
          <div class="seal">${c.seal}</div>
        </div>
      </div>
      <div class="tagline">${c.tagline}</div>
    </div>
    <div class="chips">${chips}</div>`}
  </div>
</body>
</html>`;
}

const browser = await chromium.launch({ headless: true, executablePath: exe });
for (const locale of locales) {
  const c = COPY[locale];
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: locale === 'zh' ? 'zh-CN' : 'en-US' });
  const page = await ctx.newPage();
  await page.setContent(html(locale, variant), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  const suffix = variant === 'full' ? '-full' : '';
  const png = keepPng ? path.join(root, 'store', 'tmp', `promo-${locale}${suffix}.png`) : path.join(root, `store/taptap/.cover-${locale}.png`);
  fs.mkdirSync(path.dirname(png), { recursive: true });
  fs.mkdirSync(path.dirname(c.out), { recursive: true });
  await page.screenshot({ path: png });
  await ctx.close();
  const r = spawnSync(ffmpeg, ['-y', '-i', png, '-q:v', '2', '-pix_fmt', 'yuvj420p', '-vf', 'scale=1920:1080', c.out], { stdio: 'ignore' });
  if (r.status !== 0) throw new Error('ffmpeg convert failed');
  if (!keepPng) fs.rmSync(png);
  console.log(`${locale} [${variant}]: ${path.relative(root, c.out)} ${(fs.statSync(c.out).size / 1024).toFixed(1)} KiB (hero: ${path.relative(root, heroFile)})`);
}
await browser.close();
