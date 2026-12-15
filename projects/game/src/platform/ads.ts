/** 插屏广告频率控制（纯逻辑，便于单测）。 */

export const INTERSTITIAL_EVERY_ROUNDS = 2;
export const INTERSTITIAL_MIN_INTERVAL_MS = 30_000;

export interface InterstitialPolicyState {
  /** 已结算的局数（只统计已经展示结算页的对局）。 */
  roundsCompleted: number;
  /** 上一次请求插屏的时间戳（毫秒），从未展示过为 null。 */
  lastShownAt: number | null;
  /** 当前时间戳（毫秒）。 */
  now: number;
}

/**
 * 是否应该请求一次插屏广告：
 * - 每完成 INTERSTITIAL_EVERY_ROUNDS 局触发一次；
 * - 两次请求间隔至少 INTERSTITIAL_MIN_INTERVAL_MS（Meta 平台也强制 30 秒）。
 */
export function shouldRequestInterstitial(state: InterstitialPolicyState): boolean {
  if (state.roundsCompleted <= 0) return false;
  if (state.roundsCompleted % INTERSTITIAL_EVERY_ROUNDS !== 0) return false;
  if (state.lastShownAt !== null && state.now - state.lastShownAt < INTERSTITIAL_MIN_INTERVAL_MS) {
    return false;
  }
  return true;
}
