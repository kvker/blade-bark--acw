/**
 * 真机帧率自适应的纯逻辑状态机（与渲染器解耦，便于单测）：
 * - 每秒一次统计窗口拿到平均 fps；
 * - fps < 50：3D 像素比降 20%（最低 1.0），并把上限压到当前档位以下，避免回升后再次掉到同一档；
 * - fps > 56.5 连续 3 个窗口：像素比回升 12%，但不超过降级时记录的上限，防止反复抖动；
 * - 中间区间（50..56.5）视为可接受，重置连续高档计数。
 */

export interface QualityState {
  dpr: number;
  /** 运行期允许回升的上限（发生降级后会收紧）。 */
  ceiling: number;
  highStreak: number;
}

export const LOW_FPS = 50;
export const HIGH_FPS = 56.5;
export const HIGH_STREAK_NEEDED = 3;
export const DROP_FACTOR = 0.8;
export const RAISE_FACTOR = 1.12;

export function createQualityState(maxDpr: number, initialDpr?: number): QualityState {
  const max = Math.max(1, maxDpr);
  const dpr = Math.max(1, Math.min(max, initialDpr ?? 2));
  return { dpr, ceiling: max, highStreak: 0 };
}

export function adaptQuality(
  state: QualityState,
  fps: number,
  canAdapt: boolean,
): { state: QualityState; changed: boolean } {
  if (!canAdapt || !Number.isFinite(fps) || fps <= 0) return { state, changed: false };
  const { dpr, ceiling } = state;

  if (fps < LOW_FPS) {
    if (dpr <= 1.01) return { state: { ...state, highStreak: 0 }, changed: false };
    const next = Math.max(1, dpr * DROP_FACTOR);
    return {
      state: {
        dpr: next,
        ceiling: Math.min(ceiling, Math.max(1, dpr - 0.05)),
        highStreak: 0,
      },
      changed: true,
    };
  }

  if (fps > HIGH_FPS) {
    const highStreak = state.highStreak + 1;
    if (highStreak >= HIGH_STREAK_NEEDED) {
      const target = Math.min(ceiling, dpr * RAISE_FACTOR);
      if (target > dpr + 0.01) {
        return { state: { dpr: target, ceiling, highStreak: 0 }, changed: true };
      }
      return { state: { dpr, ceiling, highStreak: 0 }, changed: false };
    }
    return { state: { ...state, highStreak }, changed: false };
  }

  return { state: { ...state, highStreak: 0 }, changed: false };
}
