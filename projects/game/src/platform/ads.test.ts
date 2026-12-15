import { describe, expect, it } from 'vitest';
import { INTERSTITIAL_MIN_INTERVAL_MS, shouldRequestInterstitial } from './ads';

describe('shouldRequestInterstitial', () => {
  it('未完成任何对局时不请求', () => {
    expect(shouldRequestInterstitial({ roundsCompleted: 0, lastShownAt: null, now: 1000 })).toBe(false);
  });

  it('只在偶数局触发', () => {
    expect(shouldRequestInterstitial({ roundsCompleted: 1, lastShownAt: null, now: 1000 })).toBe(false);
    expect(shouldRequestInterstitial({ roundsCompleted: 2, lastShownAt: null, now: 1000 })).toBe(true);
    expect(shouldRequestInterstitial({ roundsCompleted: 3, lastShownAt: null, now: 1000 })).toBe(false);
    expect(shouldRequestInterstitial({ roundsCompleted: 4, lastShownAt: null, now: 1000 })).toBe(true);
  });

  it('两次请求间隔不足 30 秒时跳过', () => {
    expect(
      shouldRequestInterstitial({ roundsCompleted: 2, lastShownAt: 1000, now: 1000 + INTERSTITIAL_MIN_INTERVAL_MS - 1 }),
    ).toBe(false);
    expect(
      shouldRequestInterstitial({ roundsCompleted: 2, lastShownAt: 1000, now: 1000 + INTERSTITIAL_MIN_INTERVAL_MS }),
    ).toBe(true);
  });
});
