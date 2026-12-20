import { clamp01, easeInOutCubic, easeOutCubic } from './easing';

/**
 * 剑斗 BOSS 受击（被玩家短刀/盾击命中）后仰/击退视觉动画占整段 recover 的比例。
 * 引擎的玩法时长（`swordplay.postBlockRecoveryMs`，普通 380ms，按难度 475/380/285/190ms）不变；
 * 只是把受击姿态动画压到这段时长的 **25%**（普通约 95ms）内完成「起 → 保持 → 回位」，
 * 余下时间回到中性待机，直到原 recover 结束 / 下一招起手。
 */
export const SWORD_HIT_REACT_ANIM_SCALE = 0.25;

/**
 * 受击动画的归一化进度（0..1）：elapsed 为进入受击 recover 后的秒数，total 为整段 recover 时长（秒）。
 * 前 `scale`（默认 25%）跑完 0→1，之后恒为 1（动画结束、回到中性）。
 */
export function swordHitReactProgress(elapsed: number, total: number, scale: number = SWORD_HIT_REACT_ANIM_SCALE): number {
  if (!(total > 0) || !(scale > 0)) return 1;
  return clamp01(elapsed / (total * scale));
}

/**
 * 受击姿态权重 w（0 = 中性待机，1 = 最大受击后仰/击退姿态）：
 * 起（前 16% 快速后仰）→ 保持 → 回（40%→100% 回位）；进度到 1 时回落为 0。
 * 曲线与原动画完全一致，只是把时间轴压缩到整段 recover 的前 25%。
 */
export function swordHitReactWeight(elapsed: number, total: number, scale: number = SWORD_HIT_REACT_ANIM_SCALE): number {
  const p = swordHitReactProgress(elapsed, total, scale);
  return easeOutCubic(clamp01(p / 0.16)) * (1 - easeInOutCubic(clamp01((p - 0.4) / 0.6)));
}
