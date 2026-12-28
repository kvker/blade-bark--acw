import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../assets/scripts/config';
import { applyDifficulty, SWORDPLAY_TIMING_SCALE, type DifficultyId } from '../../assets/scripts/game/difficulty';
import { clamp01, easeInOutCubic, easeOutCubic } from '../../assets/scripts/render/easing';
import { SWORD_HIT_REACT_ANIM_SCALE, swordHitReactProgress, swordHitReactWeight } from '../../assets/scripts/render/swordHitReact';

/** 各难度剑斗命中后敌人 recover（= postBlockRecoveryMs，已按难度节奏缩放）：475 / 380 / 285 / 190ms。 */
const RECOVER_SEC: Record<DifficultyId, number> = {
  easy: 0.475,
  normal: 0.38,
  hard: 0.285,
  hell: 0.19,
};

describe('剑斗 BOSS 受击动画（视觉压缩到 recover 的 25%）', () => {
  it('动画比例常量为 25%，且四档难度 recover 时长保持 475 / 380 / 285 / 190ms 不变', () => {
    expect(SWORD_HIT_REACT_ANIM_SCALE).toBe(0.25);
    expect(SWORDPLAY_TIMING_SCALE).toEqual({ easy: 1.25, normal: 1, hard: 0.75, hell: 0.5 });
    expect(DEFAULT_CONFIG.swordplay.postBlockRecoveryMs).toBe(380);
    // 硬直窗口已按 #21 砍到 25%：基准 450ms（视觉动画相关数值 postBlockRecoveryMs 仍 380）
    expect(DEFAULT_CONFIG.swordplay.staggerMs).toBe(450);
    expect(DEFAULT_CONFIG.swordplay.gapMinMs).toBe(650);
    expect(DEFAULT_CONFIG.swordplay.gapMaxMs).toBe(1250);
    expect(DEFAULT_CONFIG.swordplay.perfectWindowMs).toBe(180);
    expect(DEFAULT_CONFIG.swordplay.enemyHp).toBe(10);
    expect(DEFAULT_CONFIG.swordplay.strikeDamage).toBe(1);
    for (const id of Object.keys(RECOVER_SEC) as DifficultyId[]) {
      const sp = applyDifficulty(DEFAULT_CONFIG, id).swordplay;
      expect(sp.postBlockRecoveryMs, id).toBe(Math.round(RECOVER_SEC[id] * 1000));
      expect(sp.staggerMs, id).toBe(Math.round(450 * SWORDPLAY_TIMING_SCALE[id]));
    }
  });

  it.each(Object.entries(RECOVER_SEC) as Array<[DifficultyId, number]>)('难度 %s（recover %ims）：受击动画在 25%% 处结束，之后权重恒为 0（回到中性待机）', (diff, total) => {
    const anim = total * SWORD_HIT_REACT_ANIM_SCALE;
    expect(anim).toBeCloseTo(total * 0.25, 12);
    // 起点中性
    expect(swordHitReactProgress(0, total)).toBe(0);
    expect(swordHitReactWeight(0, total)).toBe(0);
    // 动画前半段（16% 处起势完成）达到最大受击姿态，40% 处仍为 1
    expect(swordHitReactWeight(anim * 0.16, total)).toBeCloseTo(1, 12);
    expect(swordHitReactWeight(anim * 0.4, total)).toBeCloseTo(1, 12);
    // 回位过程中（70%）已回落约一半
    const midFall = swordHitReactWeight(anim * 0.7, total);
    expect(midFall).toBeGreaterThan(0.2);
    expect(midFall).toBeLessThan(0.8);
    // 到 25% 时刻动画完成、权重归零；整段 recover 的后 75% 都保持 0（中性待机）
    expect(swordHitReactProgress(anim, total)).toBe(1);
    expect(swordHitReactWeight(anim, total)).toBe(0);
    for (const fraction of [0.3, 0.5, 0.75, 0.99, 1]) {
      expect(swordHitReactWeight(total * fraction, total), `${diff}@${fraction}`).toBe(0);
    }
    // 超出 recover 也保持 0（不回弹/不重播）
    expect(swordHitReactWeight(total * 2, total)).toBe(0);
  });

  it('对比旧动画（整段 recover 铺满）：原 70% 处仍有一半受击姿态，现在早已回到中性（不拖沓）', () => {
    const total = 0.38;
    const elapsed = total * 0.7; // 266ms：旧动画 r=0.7 → w=0.5（还在回位）
    const oldWeightAt = (r: number): number => easeOutCubic(clamp01(r / 0.16)) * (1 - easeInOutCubic(clamp01((r - 0.4) / 0.6)));
    expect(oldWeightAt(0.7)).toBeCloseTo(0.5, 6);
    expect(oldWeightAt(0.3)).toBeCloseTo(1, 6);
    expect(oldWeightAt(1)).toBe(0);
    expect(swordHitReactWeight(elapsed, total)).toBe(0);
    // 新动画在 40% 时间点（152ms）仍保持满姿态，之后才回位（受击看得清、不糊）
    expect(swordHitReactWeight(total * 0.1, total)).toBeCloseTo(1, 12);
  });

  it('权重曲线在动画段内先升后降（单峰），且夹在 [0,1] 内', () => {
    const total = 0.38;
    const anim = total * SWORD_HIT_REACT_ANIM_SCALE;
    let prev = 0;
    let peak = 0;
    for (let i = 0; i <= 100; i++) {
      const w = swordHitReactWeight((anim * i) / 100, total);
      expect(w).toBeGreaterThanOrEqual(0);
      expect(w).toBeLessThanOrEqual(1);
      peak = Math.max(peak, w);
      if (i >= 40) expect(w).toBeLessThanOrEqual(prev + 1e-12);
      prev = w;
    }
    expect(peak).toBeCloseTo(1, 6);
    // 相邻帧采样：普通 380ms 受击动画约 95ms（60fps 约 6 帧内完成）
    expect(anim).toBeCloseTo(0.095, 6);
  });

  it('异常输入兜底：total 或 scale 非正数时视为动画已结束（权重 0）', () => {
    expect(swordHitReactProgress(0.05, 0)).toBe(1);
    expect(swordHitReactWeight(0.05, 0)).toBe(0);
    expect(swordHitReactProgress(0.05, 0.38, 0)).toBe(1);
    expect(swordHitReactWeight(0.05, 0.38, -1)).toBe(0);
    // 可自定义比例（默认 0.25）
    expect(swordHitReactWeight(0.38 * 0.5, 0.38, 0.5)).toBe(0);
    expect(swordHitReactWeight(0.38 * 0.1, 0.38, 0.5)).toBeCloseTo(1, 12);
  });
});
