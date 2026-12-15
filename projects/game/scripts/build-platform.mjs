#!/usr/bin/env node
/**
 * 按平台调用 Vite 构建，并从 my-ai-config/aksk/daodun-dog.jsonc 读取 Facebook 广告位 ID（环境变量优先）。
 * 用法：node scripts/build-platform.mjs youtube|facebook|crazygames|poki|itch|taptap|web
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const platform = process.argv[2] || 'youtube';
if (!['youtube', 'facebook', 'crazygames', 'poki', 'y8', 'gamemonetize', 'itch', 'taptap', 'web'].includes(platform)) {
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

const env = { ...process.env, GAME_PLATFORM: platform === 'itch' || platform === 'taptap' ? 'web' : platform };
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
  itch: 'dist-itch',
  taptap: 'dist-taptap',
  web: 'dist-web',
};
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
