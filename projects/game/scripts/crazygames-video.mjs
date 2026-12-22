#!/usr/bin/env node
/**
 * 生成 CrazyGames 预览视频（2026-12-22 难度卖点版）：15-20 秒、无音轨、≤50MB、以静态封面开场、真实游戏画面。
 * 输出 store/crazygames-preview-16x9.mp4（1920x1080）与 store/crazygames-preview-2x3.mp4（1080x1620）。
 *
 * 高难向内容（HELL 难度真实实机，见 scripts/hard-demo.mjs）：
 *   经典 HELL 发呆 → 被竖劈击败 DEFEATED → PLAY AGAIN → 经典 HELL 连续格挡/抢攻通关 VIGIL KEPT
 *   → 剑斗 HELL 10 血：精准化解 225ms 破绽 → 连斩 / 盾击 → DUEL WON（BLOOD DEALT 10/10）。
 * CrazyGames 规则：封面/预览视频内只允许游戏标题，不加「BRUTALLY HARD」等额外文字 → 难度靠实机画面表达。
 * 需先 `npm run build:itch`（无平台 SDK 的同一游戏构建）。
 */
import path from 'node:path';
import { recordHardPreview } from './hard-demo.mjs';

const root = process.cwd();
const dist = path.join(root, 'dist-itch');

await recordHardPreview({
  label: 'CrazyGames 16:9',
  dist,
  viewport: { width: 1280, height: 720 },
  outSize: { width: 1920, height: 1080 },
  coverPath: path.join(root, 'store', 'crazygames-cover-1920x1080.png'),
  outPath: path.join(root, 'store', 'crazygames-preview-16x9.mp4'),
  classicCount: 4,
});
await recordHardPreview({
  label: 'CrazyGames 2:3',
  dist,
  viewport: { width: 720, height: 1080 },
  outSize: { width: 1080, height: 1620 },
  coverPath: path.join(root, 'store', 'crazygames-cover-800x1200.png'),
  outPath: path.join(root, 'store', 'crazygames-preview-2x3.mp4'),
  classicCount: 4,
});
