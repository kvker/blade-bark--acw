#!/usr/bin/env node
/**
 * 生成 Y8 要求的连续实机游玩视频（无剪接、无封面片头、无音轨，16:9，≥15 秒）。
 * 输出 store/y8/gameplay-16x9.mp4（1920×1080）；需先 `npm run build:itch`。
 *
 * 2026-12-22 难度卖点版（HELL 难度真实实机，见 scripts/hard-demo.mjs）：
 *   经典 HELL 被竖劈击败 DEFEATED → PLAY AGAIN → 经典 HELL 连续格挡/抢攻通关 VIGIL KEPT
 *   → 剑斗 HELL 10 血：精准化解 225ms 破绽 → 连斩 / 盾击 → DUEL WON。
 */
import path from 'node:path';
import { recordHardPreview } from './hard-demo.mjs';

const root = process.cwd();
const dist = path.join(root, 'dist-itch');

await recordHardPreview({
  label: 'Y8 16:9',
  dist,
  viewport: { width: 1280, height: 720 },
  outSize: { width: 1920, height: 1080 },
  coverPath: null,
  outPath: path.join(root, 'store', 'y8', 'gameplay-16x9.mp4'),
  classicCount: 5,
});
