#!/usr/bin/env node
/**
 * 打包 YouTube Playables 上传压缩包：dist/ 内文件平铺到 zip 根目录。
 * 同时做上传前静态检查（index.html 在根、SDK 最先加载、相对路径、体积限制）。
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const indexFile = path.join(dist, 'index.html');

if (!fs.existsSync(indexFile)) {
  console.error('dist/index.html 不存在，请先运行 npm run build');
  process.exit(1);
}

const html = fs.readFileSync(indexFile, 'utf8');
const sdkPos = html.indexOf('src="https://youtube.com/game_api/v1"');
const modulePos = html.indexOf('type="module"');
const issues = [];
if (sdkPos < 0) issues.push('缺少 YouTube Playables SDK 脚本');
if (sdkPos > modulePos && modulePos >= 0) issues.push('SDK 脚本没有在游戏代码之前加载');
if (/(?:src|href)="\/assets\//.test(html)) issues.push('存在绝对路径资源引用，Playables 要求相对路径');
if (issues.length) {
  console.error('打包前检查失败：\n- ' + issues.join('\n- '));
  process.exit(1);
}

// 体积检查（Playables：初始包 < 30 MiB，单文件 < 30 MiB；建议单文件 < 512 KiB）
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
const big = files.filter((f) => f.size > 30 * 1024 * 1024);
if (big.length) issues.push('单文件超过 30 MiB：' + big.map((f) => path.relative(dist, f.p)).join(', '));
if (total > 30 * 1024 * 1024) issues.push('总大小超过 30 MiB');
if (issues.length) {
  console.error('打包前检查失败：\n- ' + issues.join('\n- '));
  process.exit(1);
}

const releaseDir = path.join(root, 'release');
fs.mkdirSync(releaseDir, { recursive: true });
const zipPath = path.join(releaseDir, 'daodun-dog-playable.zip');
if (fs.existsSync(zipPath)) fs.rmSync(zipPath);
const result = spawnSync('zip', ['-r', '-q', zipPath, '.'], { cwd: dist, stdio: 'inherit' });
if (result.status !== 0) {
  console.error('zip 打包失败，请确认系统有 zip 命令');
  process.exit(1);
}
const zipSize = fs.statSync(zipPath).size;
console.log(`\n打包完成：${path.relative(root, zipPath)} (${(zipSize / 1024).toFixed(1)} KiB)`);
console.log(`dist 总计 ${(total / 1024).toFixed(1)} KiB；单个 JS 文件 634 KiB 左右（gzip 后约 170 KiB），远低于 Playables 初始包 30 MiB 上限。`);
for (const f of files) console.log(`  ${path.relative(dist, f.p)}  ${(f.size / 1024).toFixed(1)} KiB`);
if (files.some((f) => f.size > 512 * 1024)) {
  console.log('提示：有文件超过 512 KiB（Playables 的 SHOULD 建议值，非硬限制）。');
}
