#!/usr/bin/env node
/**
 * 用 butler 上传 itch.io HTML5 构建。
 * 用法：node scripts/upload-itch.mjs <page-slug> [version]
 * 读取 my-ai-config/aksk/daodun-dog.jsonc 的 ITCH_API_KEY / ITCH_USERNAME；也可用 BUTLER_API_KEY 覆盖。
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = process.cwd();
const slug = process.argv[2];
const version = process.argv[3] || '1.0.0';
if (!slug) {
  console.error('用法：node scripts/upload-itch.mjs <page-slug> [version]');
  process.exit(1);
}
const candidates = [
  process.env.BUTLER_BIN,
  path.join(os.homedir(), '.local/share/daodun-butler/butler'),
  '/tmp/butler-dist/butler',
  'butler',
].filter(Boolean);
const butler = candidates.find((p) => p === 'butler' || fs.existsSync(p));
if (!butler) {
  console.error('未找到 butler，请先安装或设置 BUTLER_BIN');
  process.exit(1);
}
function stripJsonc(text) {
  return text.replace(/("(?:\\.|[^"\\])*")|(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/g, (_, str) => str ?? '');
}
let portal = {};
const cfgPath = process.env.GAME_PORTAL_JSONC || path.resolve(root, '../../../my-ai-config/aksk/daodun-dog.jsonc');
if (fs.existsSync(cfgPath)) portal = JSON.parse(stripJsonc(fs.readFileSync(cfgPath, 'utf8')));
const apiKey = process.env.BUTLER_API_KEY || portal.ITCH_API_KEY || '';
const username = portal.ITCH_USERNAME || 'zweizhao';
if (!apiKey) {
  console.error('缺少 ITCH_API_KEY / BUTLER_API_KEY');
  process.exit(1);
}
const dist = path.join(root, 'dist-itch');
if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('dist-itch/index.html 不存在，请先运行 npm run build:itch');
  process.exit(1);
}
const target = `${username}/${slug}:${portal.ITCH_HTML_CHANNEL || 'html5'}`;
const result = spawnSync(butler, ['push', dist, target, '--userversion', version], {
  cwd: root,
  env: { ...process.env, BUTLER_API_KEY: apiKey },
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
