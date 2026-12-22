#!/usr/bin/env node
/**
 * 构建抖音小站独立工程：Vite 只作为 TS 打包器，three 外部化给 dist-douyin/vendor/three/build/three.module.js（r160），
 * 不触碰根项目 dist-* 与其他平台构建配置。
 *
 * 变体（#35）：
 * - 默认 / `--variant full`：三模式完整版 → dist-douyin/
 * - `--variant classic|frenzy|swordplay`：单模式版 → dist-douyin-<variant>/
 * - `--variant all`：依次构建 classic / frenzy / swordplay 三版
 * 变体通过 Vite define `__DOUYIN_VARIANT__` 注入（见 douyin/src/variant.ts）。
 */
import { build } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcRoot = path.join(root, 'douyin', 'src');
const VARIANTS = ['classic', 'frenzy', 'swordplay'];
const argv = process.argv.slice(2);
function argValue(name) {
  const i = argv.indexOf(name);
  if (i >= 0 && argv[i + 1]) return argv[i + 1];
  const eq = argv.find((a) => a.startsWith(`${name}=`));
  return eq ? eq.slice(name.length + 1) : undefined;
}
const requested = argValue('--variant') ?? process.env.DOUYIN_VARIANT ?? 'full';
const targets = requested === 'all' ? VARIANTS : requested === 'full' || VARIANTS.includes(requested) ? [requested] : null;
if (!targets) {
  console.error(`[build-douyin] 未知变体：${requested}（可选 full / classic / frenzy / swordplay / all）`);
  process.exit(1);
}

function distDirFor(variant) {
  return path.join(root, variant === 'full' ? 'dist-douyin' : `dist-douyin-${variant}`);
}

async function buildVariant(variant) {
  const outDir = distDirFor(variant);
  fs.rmSync(outDir, { recursive: true, force: true });
  await build({
    configFile: false,
    root: srcRoot,
    base: './',
    publicDir: false,
    logLevel: 'warn',
    define: { __DOUYIN_VARIANT__: JSON.stringify(variant) },
    build: {
      outDir,
      emptyOutDir: true,
      target: 'es2020',
      minify: false,
      cssCodeSplit: false,
      sourcemap: false,
      modulePreload: false,
      rollupOptions: {
        input: {
          main: path.join(srcRoot, 'main.ts'),
          'scenes/feed': path.join(srcRoot, 'scenes/feed.ts'),
          'scenes/detail': path.join(srcRoot, 'scenes/detail.ts'),
        },
        external: ['three', /^three\//],
        output: {
          format: 'es',
          entryFileNames: '[name].js',
          chunkFileNames: 'chunks/[name]-[hash].js',
          assetFileNames: 'assets/[name][extname]',
          preserveModules: false,
        },
      },
    },
  });

  const copyFile = (rel) => {
    const from = path.join(root, rel);
    const to = path.join(outDir, rel.replace(/^douyin\//, ''));
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
  };
  const copyDir = (fromRel, destRel, filter = () => true) => {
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
  };

  copyFile('douyin/index.html');
  copyFile('douyin/openplay.json');
  copyFile('douyin/douyin-interact-bridge-sdk.js');
  copyDir('douyin/vendor/three', 'vendor/three');
  copyDir('douyin/assets/audio', 'assets/audio', (name) => name.endsWith('.mp3'));

  const required = [
    'index.html',
    'openplay.json',
    'main.js',
    'scenes/feed.js',
    'scenes/detail.js',
    'douyin-interact-bridge-sdk.js',
    'vendor/three/build/three.module.js',
    'vendor/three/examples/jsm/utils/BufferGeometryUtils.js',
    'assets/audio/block.mp3',
    'assets/audio/enemy_strike_sweep.mp3',
    'assets/audio/bgm.mp3',
  ];
  for (const rel of required) {
    if (!fs.existsSync(path.join(outDir, rel))) {
      console.error(`[build-douyin] 缺少产物：${rel}`);
      process.exit(1);
    }
  }
  // 去掉 Vite 的 modulePreload 包装，保留标准动态 import 供抖音小站 CLI 识别 detailEntry
  const mainPath = path.join(outDir, 'main.js');
  let mainJs = fs.readFileSync(mainPath, 'utf8');
  mainJs = mainJs.replace(
    /__vitePreload\(\(\) => import\("([^"]+)"\), \[[^\]]*\], import\.meta\.url\)/g,
    'import("$1")',
  );
  const helperStart = mainJs.indexOf('var scriptRel =');
  const helperStartLegacy = mainJs.indexOf('var __vitePreload = function preload(');
  const from = helperStart >= 0 ? helperStart : helperStartLegacy;
  const anchorMatch = from >= 0 ? /^\/\/ [^\n]*main\.ts\s*$/m.exec(mainJs.slice(from)) : null;
  const mainAnchor = anchorMatch && from >= 0 ? from + anchorMatch.index : -1;
  const cutFrom = from >= 0 && mainAnchor > from ? from : -1;
  if (cutFrom >= 0) {
    mainJs = mainJs.slice(0, cutFrom) + mainJs.slice(mainAnchor);
  }
  if (mainJs.includes('__vitePreload')) {
    console.warn('[build-douyin] 警告：仍存在 __vitePreload 引用');
  }
  fs.writeFileSync(mainPath, mainJs);
  const variantMarker = `__DOUYIN_VARIANT__ 残留`;
  // 变体常量应被 define 替换，检查 main.js 里没有未替换的占位标识
  if (mainJs.includes('__DOUYIN_VARIANT__')) {
    console.error(`[build-douyin] ${variantMarker}：main.js 仍含未替换标识`);
    process.exit(1);
  }
  console.log(`[build-douyin] ${variant} → ${path.basename(outDir)} 完成；main.js ${(mainJs.length / 1024).toFixed(1)} KiB`);
}

for (const variant of targets) {
  await buildVariant(variant);
}
