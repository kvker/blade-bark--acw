#!/usr/bin/env node
/**
 * 按平台打包上传压缩包（dist 内文件平铺到 zip 根目录），并做上传前静态检查。
 * 用法：node scripts/package.mjs --platform=youtube|facebook|crazygames|poki|itch
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const platformArg = process.argv.find((arg) => arg.startsWith('--platform='));
const platform = platformArg ? platformArg.split('=')[1] : 'youtube';

const SDK_URLS = {
  youtube: 'https://youtube.com/game_api/v1',
  facebook: 'https://connect.facebook.net/en_US/fbinstant.8.0.js',
  crazygames: 'https://sdk.crazygames.com/crazygames-sdk-v3.js',
  poki: 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js',
  y8: 'https://cdn.y8.com/minimal-sdk/2-0/y8.min.js',
  gamemonetize: 'https://api.gamemonetize.com/sdk.js',
  gamedistribution: 'https://html5.api.gamedistribution.com/main.min.js',
};

const PLATFORMS = {
  youtube: {
    dist: 'dist',
    zip: 'daodun-dog-playable.zip',
    label: 'YouTube Playables',
    sdkLabel: 'YouTube Playables SDK',
  },
  facebook: {
    dist: 'dist-facebook',
    zip: 'daodun-dog-facebook.zip',
    label: 'Facebook Instant Games',
    sdkLabel: 'Facebook Instant Games SDK',
  },
  crazygames: {
    dist: 'dist-crazygames',
    zip: 'daodun-dog-crazygames.zip',
    label: 'CrazyGames',
    sdkLabel: 'CrazyGames SDK v3',
  },
  poki: {
    dist: 'dist-poki',
    zip: 'daodun-dog-poki.zip',
    label: 'Poki',
    sdkLabel: 'Poki SDK',
  },
  itch: {
    dist: 'dist-itch',
    zip: 'daodun-dog-itch.zip',
    label: 'itch.io HTML5',
    sdkLabel: null,
  },
  taptap: {
    dist: 'dist-taptap',
    zip: 'daodun-dog-taptap.zip',
    label: 'TapTap H5',
    sdkLabel: null,
  },
  y8: {
    dist: 'dist-y8',
    zip: 'daodun-dog-y8.zip',
    label: 'Y8',
    sdkLabel: 'Y8 SDK',
  },
  gamemonetize: {
    dist: 'dist-gamemonetize',
    zip: 'daodun-dog-gamemonetize.zip',
    label: 'GameMonetize',
    sdkLabel: 'GameMonetize SDK',
  },
  gamedistribution: {
    dist: 'dist-gamedistribution',
    zip: 'daodun-dog-gamedistribution.zip',
    label: 'GameDistribution',
    sdkLabel: 'GameDistribution SDK',
  },
};

const cfg = PLATFORMS[platform];
if (!cfg) {
  console.error(`未知平台：${platform}（支持 ${Object.keys(PLATFORMS).join(' / ')}）`);
  process.exit(1);
}

const dist = path.join(root, cfg.dist);
const indexFile = path.join(dist, 'index.html');
const zipPath = path.join(root, 'release', cfg.zip);

if (!fs.existsSync(indexFile)) {
  console.error(`${path.relative(root, indexFile)} 不存在，请先运行对应 build 命令`);
  process.exit(1);
}

if (platform === 'facebook') {
  const configSrc = path.join(root, 'platforms', 'facebook', 'fbapp-config.json');
  const configDest = path.join(dist, 'fbapp-config.json');
  if (!fs.existsSync(configDest)) fs.copyFileSync(configSrc, configDest);
  try {
    const cfgJson = JSON.parse(fs.readFileSync(configDest, 'utf8'));
    const nav = cfgJson?.instant_games?.navigation_menu_version;
    if (nav !== 'NAV_BAR' && nav !== 'NAV_FLOATING') {
      throw new Error('navigation_menu_version 必须为 NAV_BAR 或 NAV_FLOATING');
    }
  } catch (error) {
    console.error('fbapp-config.json 校验失败：' + error.message);
    process.exit(1);
  }
}

const html = fs.readFileSync(indexFile, 'utf8');
const issues = [];
const localeFile = path.join(dist, 'i18n.json');
if (!fs.existsSync(localeFile)) {
  issues.push('缺少文本配置文件 i18n.json（请先按平台重新构建）');
} else {
  try {
    const loc = JSON.parse(fs.readFileSync(localeFile, 'utf8'));
    if (typeof loc?.lang !== 'string' || !loc?.text || typeof loc.text !== 'object' || Object.keys(loc.text).length === 0) {
      issues.push('i18n.json 缺少 lang 或 text 配置');
    }
  } catch (error) {
    issues.push('i18n.json 解析失败：' + error.message);
  }
}
const modulePos = html.indexOf('type="module"');
const sdkUrl = cfg.sdkLabel ? `src="${SDK_URLS[platform]}"` : null;

if (sdkUrl) {
  const sdkPos = html.indexOf(sdkUrl);
  if (sdkPos < 0) issues.push(`缺少 ${cfg.sdkLabel} 脚本`);
  if (sdkPos > modulePos && modulePos >= 0) issues.push('平台 SDK 脚本没有在游戏代码之前加载');
  for (const [otherPlatform, otherUrl] of Object.entries(SDK_URLS)) {
    if (otherPlatform !== platform && html.includes(`src="${otherUrl}"`)) {
      issues.push(`打包产物包含其他平台的 SDK 脚本：${otherPlatform}`);
    }
  }
} else {
  // itch / taptap 构建不加载任何平台 SDK
  for (const [otherPlatform, otherUrl] of Object.entries(SDK_URLS)) {
    if (html.includes(otherUrl)) issues.push(`${platform} 构建不应加载平台 SDK：${otherPlatform}`);
  }
}
if (platform === 'gamemonetize' && /gameId:\s*""/.test(html)) issues.push('GameMonetize Game ID 为空（SDK_OPTIONS.gameId）');
if (platform === 'gamedistribution') {
  if (!html.includes('window.GD_OPTIONS')) issues.push('缺少 GD_OPTIONS 注入');
  if (/gameId:\s*""/.test(html)) issues.push('GameDistribution Game ID 为空（GD_OPTIONS.gameId）');
  if (!html.includes('id="gamedistribution-jssdk"')) issues.push('缺少 GameDistribution SDK 脚本（id="gamedistribution-jssdk"）');
  if ((html.match(/gamedistribution\.com\/main\.min\.js/g) || []).length !== 1) issues.push('GameDistribution SDK 脚本应只加载一次');
}
if (/(?:src|href)="\/assets\//.test(html)) issues.push('存在绝对路径资源引用，要求相对路径');
if (platform === 'facebook' && !fs.existsSync(path.join(dist, 'fbapp-config.json'))) issues.push('缺少 fbapp-config.json');

// 体积与文件数检查
const files = [];
let total = 0;
const walk = (dir) => {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p);
    else {
      files.push({ p, size: st.size });
      total += st.size;
    }
  }
};
walk(dist);
const MAX_FILES = { facebook: 35000, crazygames: 1500, itch: 1000 };
if (MAX_FILES[platform] && files.length > MAX_FILES[platform]) {
  issues.push(`文件数 ${files.length} 超过 ${cfg.label} 上限 ${MAX_FILES[platform]}`);
}
if (platform === 'facebook') {
  if (total > 400 * 1024 * 1024) issues.push('压缩包内容超过 Facebook 400 MiB 上限');
  if (total > 5 * 1024 * 1024) console.log('提示：首包大于 Facebook 建议的 5 MiB，但远低于 400 MiB 上限。');
} else if (platform === 'crazygames') {
  if (total > 250 * 1024 * 1024) issues.push('总大小超过 CrazyGames 250 MiB 上限');
  if (total > 50 * 1024 * 1024) issues.push('初始下载大小超过 CrazyGames 50 MiB 上限');
} else if (platform === 'poki') {
  if (total > 8 * 1024 * 1024) issues.push('总大小超过 Poki 建议的 8 MiB 初始下载目标');
} else if (platform === 'itch') {
  if (total > 500 * 1024 * 1024) issues.push('解压后超过 itch.io HTML5 500 MiB 上限');
} else if (platform === 'taptap') {
  if (total > 60 * 1024 * 1024) issues.push('总大小超过 TapTap 小游戏/ H5 60 MiB 首包上限');
} else if (platform === 'y8') {
  if (total > 30 * 1024 * 1024) issues.push('总大小超过 Y8 30 MiB 保守上限');
} else if (platform === 'gamemonetize') {
  if (total > 100 * 1024 * 1024) issues.push('总大小超过 GameMonetize 保守上限');
} else if (platform === 'gamedistribution') {
  if (total > 100 * 1024 * 1024) issues.push('总大小超过 GameDistribution 保守上限');
  if (files.some((f) => path.basename(f.p).startsWith('.'))) issues.push('GameDistribution 包不应包含隐藏文件');
} else {
  const big = files.filter((f) => f.size > 30 * 1024 * 1024);
  if (big.length) issues.push('单文件超过 30 MiB：' + big.map((f) => path.relative(dist, f.p)).join(', '));
  if (total > 30 * 1024 * 1024) issues.push('总大小超过 30 MiB');
}
if (issues.length) {
  console.error('打包前检查失败：\n- ' + issues.join('\n- '));
  process.exit(1);
}

fs.mkdirSync(path.dirname(zipPath), { recursive: true });
if (fs.existsSync(zipPath)) fs.rmSync(zipPath);
let zipCwd = dist;
let cleanupDir = null;
if (platform === 'taptap') {
  // TapTap H5 要求 zip 根目录有且只有一个游戏文件夹，index.html 直接位于该文件夹内
  const os = await import('node:os');
  const staging = fs.mkdtempSync(path.join(os.tmpdir(), 'taptap-h5-'));
  cleanupDir = staging;
  const folder = path.join(staging, 'blade-and-bark');
  fs.cpSync(dist, folder, { recursive: true });
  zipCwd = staging;
  const entries = fs.readdirSync(staging);
  if (entries.length !== 1 || !fs.existsSync(path.join(folder, 'index.html'))) {
    issues.push('TapTap H5 zip 结构校验失败：根目录必须只有一个游戏文件夹且含 index.html');
  }
  if (issues.length) { console.error('打包前检查失败：\n- ' + issues.join('\n- ')); fs.rmSync(staging, { recursive: true, force: true }); process.exit(1); }
}
const result = spawnSync('zip', ['-r', '-q', zipPath, '.', '-x', '*.DS_Store', '-x', '__MACOSX/*'], {
  cwd: zipCwd,
  stdio: 'inherit',
});
if (cleanupDir) fs.rmSync(cleanupDir, { recursive: true, force: true });
if (result.status !== 0) {
  console.error('zip 打包失败，请确认系统有 zip 命令');
  process.exit(1);
}
const zipSize = fs.statSync(zipPath).size;
console.log(`\n打包完成（${cfg.label}）：${path.relative(root, zipPath)} (${(zipSize / 1024).toFixed(1)} KiB)`);
console.log(`dist 总计 ${(total / 1024).toFixed(1)} KiB，共 ${files.length} 个文件。`);
for (const f of files) console.log(`  ${path.relative(dist, f.p)}  ${(f.size / 1024).toFixed(1)} KiB`);
if (platform === 'youtube' && files.some((f) => f.size > 512 * 1024)) {
  console.log('提示：有文件超过 512 KiB（Playables 的 SHOULD 建议值，非硬限制）。');
}
