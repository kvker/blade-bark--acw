#!/usr/bin/env node
/**
 * 按平台调用 Vite 构建，并从 my-ai-config/aksk/daodun-dog.jsonc 读取 Facebook 广告位 ID（环境变量优先）。
 * 用法：node scripts/build-platform.mjs youtube|facebook|crazygames|poki|itch|taptap|y8|gamemonetize|gamedistribution|web
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const platform = process.argv[2] || 'youtube';
if (!['youtube', 'facebook', 'crazygames', 'poki', 'y8', 'gamemonetize', 'gamedistribution', 'itch', 'taptap', 'ios', 'web'].includes(platform)) {
  console.error(`未知平台：${platform}`);
  process.exit(1);
}
const root = process.cwd();

function stripJsonc(text) {
  return text.replace(/("(?:\\.|[^"\\])*")|(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/g, (_, str) => str ?? '');
}

function findPortalConfig() {
  const candidates = [
    process.env.GAME_PORTAL_JSONC,
    path.resolve(root, '../../../my-ai-config/aksk/daodun-dog.jsonc'),
    path.resolve(root, '../../my-ai-config/aksk/daodun-dog.jsonc'),
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

let portal = {};
const portalPath = findPortalConfig();
if (portalPath) {
  try {
    portal = JSON.parse(stripJsonc(fs.readFileSync(portalPath, 'utf8')));
  } catch (error) {
    console.error(`门户配置解析失败：${portalPath}\n${error.message}`);
    process.exit(1);
  }
}

const env = { ...process.env, GAME_PLATFORM: platform === 'itch' || platform === 'ios' ? 'web' : platform };
// 语言配置：TapTap 默认中文，其余默认英文；可用 GAME_LOCALE=en|zh 覆盖
const locale = env.GAME_LOCALE ?? (platform === 'taptap' ? 'zh' : 'en');
if (locale !== 'en' && locale !== 'zh') { console.error(`不支持的 GAME_LOCALE：${locale}`); process.exit(1); }
env.GAME_LOCALE = locale;
console.log(`[build] platform=${platform} locale=${locale}`);
if (platform === 'y8') {
  if (env.Y8_APP_ID === undefined) env.Y8_APP_ID = portal.Y8_APP_ID || '';
  if (env.Y8_GAME_ID === undefined) env.Y8_GAME_ID = portal.Y8_GAME_ID || '';
}
if (platform === 'gamemonetize') {
  if (env.GM_GAME_ID === undefined) env.GM_GAME_ID = portal.GAMEMONETIZE_GAME_ID || '';
}
if (platform === 'gamedistribution') {
  // 优先 env GD_GAME_ID，其次 my-ai-config 的 GAMEDISTRIBUTION_GAME_ID，最后回退已知 GameDistribution gameId
  if (env.GD_GAME_ID === undefined) {
    env.GD_GAME_ID = portal.GAMEDISTRIBUTION_GAME_ID || 'e4668c1945f3408d83771ca7531e9fa8';
  }
}
if (platform === 'facebook') {
  if (env.FB_INTERSTITIAL_PLACEMENT_ID === undefined) {
    env.FB_INTERSTITIAL_PLACEMENT_ID = portal.FACEBOOK_INTERSTITIAL_PLACEMENT_ID || '';
  }
  if (env.FB_REWARDED_PLACEMENT_ID === undefined) {
    env.FB_REWARDED_PLACEMENT_ID = portal.FACEBOOK_REWARDED_PLACEMENT_ID || '';
  }
}

const OUT_DIRS = {
  facebook: 'dist-facebook',
  crazygames: 'dist-crazygames',
  poki: 'dist-poki',
  y8: 'dist-y8',
  gamemonetize: 'dist-gamemonetize',
  gamedistribution: 'dist-gamedistribution',
  itch: 'dist-itch',
  taptap: 'dist-taptap',
  ios: 'dist-ios',
  web: 'dist-web',
};
// 必需平台凭据校验：缺失时直接失败，避免静默产出无 SDK/广告能力的包
if (platform === 'y8' && (!env.Y8_APP_ID || !env.Y8_GAME_ID)) {
  console.error('Y8 构建需要 Y8_APP_ID 与 Y8_GAME_ID（在 my-ai-config/aksk/daodun-dog.jsonc 配置）');
  process.exit(1);
}
if (platform === 'gamemonetize' && !env.GM_GAME_ID) {
  console.error('GameMonetize 构建需要 GAMEMONETIZE_GAME_ID（在 my-ai-config/aksk/daodun-dog.jsonc 配置）');
  process.exit(1);
}
if (platform === 'gamedistribution' && !env.GD_GAME_ID) {
  console.error('GameDistribution 构建需要 GD_GAME_ID（或 my-ai-config/aksk/daodun-dog.jsonc 的 GAMEDISTRIBUTION_GAME_ID）');
  process.exit(1);
}
if (platform === 'facebook' && !env.FB_INTERSTITIAL_PLACEMENT_ID) {
  console.warn('[warn] FACEBOOK_INTERSTITIAL_PLACEMENT_ID 为空：Facebook 包不会请求插屏广告，正式上传前请回填 jsonc 并重打包');
}

const viteBin = path.join(root, 'node_modules', '.bin', 'vite');
const args = ['build'];
if (OUT_DIRS[platform]) args.push('--outDir', OUT_DIRS[platform], '--emptyOutDir');

const result = spawnSync(viteBin, args, { cwd: root, env, stdio: 'inherit' });
if (result.status === 0 && platform === 'facebook') {
  // fbapp-config.json 必须在包根目录；构建时同步一份，打包脚本还会再次校验
  fs.copyFileSync(
    path.join(root, 'platforms', 'facebook', 'fbapp-config.json'),
    path.join(root, 'dist-facebook', 'fbapp-config.json'),
  );
}
process.exit(result.status ?? 1);
