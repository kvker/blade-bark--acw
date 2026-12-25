#!/usr/bin/env node
/**
 * 构建微信小游戏工程：Vite（lib IIFE 单文件）打包 src/main.ts -> <out>/game.js，
 * 并复制 game.json / project.config.json / 离线 MP3 音效 / 分享封面。
 * 广告位与 AppID 从 my-ai-config/aksk/daodun-dog.jsonc 的 WECHAT_* 字段读取（环境变量优先），不硬编码进源码。
 *
 * 用法：node scripts/build.mjs [--out dist] [--locale zh|en]
 */
import { build } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ------------------------------------------------------------ 参数

const argv = process.argv.slice(2);
function argValue(name, fallback) {
  const idx = argv.indexOf(name);
  if (idx >= 0 && argv[idx + 1]) return argv[idx + 1];
  const eq = argv.find((a) => a.startsWith(`${name}=`));
  if (eq) return eq.slice(name.length + 1);
  return fallback;
}
const outName = argValue('--out', 'dist');
const outDir = path.resolve(root, outName);
const locale = argValue('--locale', process.env.WECHAT_LOCALE ?? 'zh');
if (locale !== 'zh' && locale !== 'en') {
  console.error(`不支持的 locale：${locale}（只支持 zh / en）`);
  process.exit(1);
}

// ------------------------------------------------------------ 读取 my-ai-config（只读需要的字段）

function stripJsonc(text) {
  return text.replace(/("(?:\\.|[^"\\])*")|(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/g, (_, str) => str ?? '');
}

function findPortalJsonc() {
  const candidates = [
    process.env.WECHAT_PORTAL_JSONC,
    path.resolve(root, '../../../my-ai-config/aksk/daodun-dog.jsonc'),
    path.resolve(root, '../../my-ai-config/aksk/daodun-dog.jsonc'),
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

let portal = {};
const portalPath = findPortalJsonc();
if (portalPath) {
  try {
    portal = JSON.parse(stripJsonc(fs.readFileSync(portalPath, 'utf8')));
  } catch (error) {
    console.error(`门户配置解析失败：${portalPath}\n${error.message}`);
    process.exit(1);
  }
}

const pick = (envKey, portalKey, fallback = '') => {
  const envValue = process.env[envKey];
  if (envValue !== undefined && envValue !== '') return String(envValue).trim();
  const v = portal[portalKey];
  return typeof v === 'string' ? v.trim() : fallback;
};

const appId = pick('WECHAT_APP_ID', 'WECHAT_APP_ID', 'wx2b80c820f60647ba');
const bannerAdUnitId = pick('WECHAT_BANNER_AD_UNIT_ID', 'WECHAT_BANNER_AD_UNIT_ID');
const interstitialAdUnitId = pick('WECHAT_INTERSTITIAL_AD_UNIT_ID', 'WECHAT_INTERSTITIAL_AD_UNIT_ID');
const rewardedAdUnitId = pick('WECHAT_REWARDED_AD_UNIT_ID', 'WECHAT_REWARDED_AD_UNIT_ID');
// 游戏圈入口 openlink（后台「游戏圈基础设置」拿；为空 = 不显示游戏圈入口，不阻塞提审）
const gameClubOpenlink = pick('WECHAT_GAME_CLUB_OPENLINK', 'WECHAT_GAME_CLUB_OPENLINK');

console.log(`[build] out=${outName} locale=${locale} appid=${appId}`);
console.log(
  `[build] ads: banner=${bannerAdUnitId ? 'configured' : 'empty'} interstitial=${interstitialAdUnitId ? 'configured' : 'empty'} rewarded=${rewardedAdUnitId ? 'configured' : 'empty'}`,
);
console.log(`[build] growth: gameClub=${gameClubOpenlink ? 'configured' : 'empty (entry hidden)'}`);

// ------------------------------------------------------------ Vite 打包

fs.rmSync(outDir, { recursive: true, force: true });

const threeEntry = path.join(root, 'vendor/three/build/three.module.js');
const threeAddons = path.join(root, 'vendor/three/examples/jsm');

await build({
  configFile: false,
  root,
  base: './',
  publicDir: false,
  logLevel: 'warn',
  define: {
    __WX_LOCALE__: JSON.stringify(locale),
    __WX_APP_ID__: JSON.stringify(appId),
    __WX_BANNER_AD_UNIT_ID__: JSON.stringify(bannerAdUnitId),
    __WX_INTERSTITIAL_AD_UNIT_ID__: JSON.stringify(interstitialAdUnitId),
    __WX_REWARDED_AD_UNIT_ID__: JSON.stringify(rewardedAdUnitId),
    __WX_GAME_CLUB_OPENLINK__: JSON.stringify(gameClubOpenlink),
  },
  resolve: {
    alias: [
      { find: /^three$/, replacement: threeEntry },
      { find: /^three\/addons\/(.*)$/, replacement: `${threeAddons}/$1` },
    ],
  },
  build: {
    outDir,
    emptyOutDir: true,
    target: 'es2017',
    minify: true,
    cssCodeSplit: false,
    sourcemap: false,
    modulePreload: false,
    chunkSizeWarningLimit: 4000,
    lib: {
      entry: path.join(root, 'src/main.ts'),
      formats: ['iife'],
      name: 'BladeBarkWechat',
      fileName: () => 'game.js',
    },
  },
});

// ------------------------------------------------------------ 静态文件

function copyDir(fromRel, destRel, filter = () => true) {
  const from = path.join(root, fromRel);
  const walk = (dir, prefix = '') => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const src = path.join(dir, entry.name);
      const rel = path.join(prefix, entry.name);
      if (entry.isDirectory()) walk(src, rel);
      else if (filter(entry.name, rel)) {
        const dest = path.join(outDir, destRel, rel);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(src, dest);
      }
    }
  };
  walk(from);
}

fs.copyFileSync(path.join(root, 'game.json'), path.join(outDir, 'game.json'));
const projectConfig = fs
  .readFileSync(path.join(root, 'project.config.template.json'), 'utf8')
  .replace('__APPID__', appId);
fs.writeFileSync(path.join(outDir, 'project.config.json'), projectConfig);
copyDir('assets/audio', 'assets/audio', (name) => name.endsWith('.mp3'));
copyDir('share', 'share', (name) => name.endsWith('.png'));

// ------------------------------------------------------------ 产物校验

const required = [
  'game.js',
  'game.json',
  'project.config.json',
  'assets/audio/click.mp3',
  'assets/audio/ambient.mp3',
  'assets/audio/defeat_my_shield.mp3',
  'share/cover-share.png',
];
for (const rel of required) {
  if (!fs.existsSync(path.join(outDir, rel))) {
    console.error(`[build] 缺少产物：${rel}`);
    process.exit(1);
  }
}

const bundle = fs.readFileSync(path.join(outDir, 'game.js'), 'utf8');
if (/\b__WX_(LOCALE|APP_ID|BANNER_AD_UNIT_ID|INTERSTITIAL_AD_UNIT_ID|REWARDED_AD_UNIT_ID|GAME_CLUB_OPENLINK)__\b/.test(bundle)) {
  console.error('[build] 产物仍含未替换的构建常量占位符');
  process.exit(1);
}
if (/\bgame\.js\b/.test(bundle) && /import\s+.*from\s+['"]three/.test(bundle)) {
  console.error('[build] 产物仍含 three 外部 import');
  process.exit(1);
}

function dirSize(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    total += entry.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return total;
}
const totalBytes = dirSize(outDir);
const bundleKb = (bundle.length / 1024).toFixed(1);
const totalMb = (totalBytes / 1024 / 1024).toFixed(2);
console.log(`[build] game.js ${bundleKb} KiB；整包 ${totalMb} MB（小游戏主包上限 4MB）`);
if (totalBytes > 4 * 1024 * 1024) {
  console.error('[build] 包体超过 4MB 主包上限');
  process.exit(1);
}
console.log(`[build] 完成：${outDir}`);
