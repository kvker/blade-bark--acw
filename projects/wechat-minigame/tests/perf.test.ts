import { describe, expect, it } from 'vitest';
import { adaptQuality, createQualityState, HIGH_FPS, HIGH_STREAK_NEEDED, LOW_FPS } from '../src/platform/perf';

describe('帧率自适应画质', () => {
  it('初始像素比不超过 maxDpr 且默认 2 倍起步', () => {
    expect(createQualityState(2.5).dpr).toBe(2);
    expect(createQualityState(1.5).dpr).toBe(1.5);
    expect(createQualityState(1).dpr).toBe(1);
  });

  it('低帧率时降低像素比并收紧回升上限', () => {
    let { state, changed } = adaptQuality(createQualityState(2.5), LOW_FPS - 10, true);
    expect(changed).toBe(true);
    expect(state.dpr).toBeCloseTo(1.6, 5);
    expect(state.ceiling).toBeCloseTo(1.95, 5);
    // 持续低帧率继续降到 1.0 为止
    for (let i = 0; i < 10; i++) ({ state } = adaptQuality(state, 30, true));
    expect(state.dpr).toBe(1);
    expect(adaptQuality(state, 30, true).changed).toBe(false);
  });

  it('高帧率连续 3 个窗口才回升，且不超过降级后收紧的上限', () => {
    let { state } = adaptQuality(createQualityState(2.5), 40, true); // 2.0 -> 1.6，ceiling 1.95
    let changed = false;
    for (let i = 0; i < HIGH_STREAK_NEEDED; i++) ({ state, changed } = adaptQuality(state, HIGH_FPS + 5, true));
    expect(changed).toBe(true);
    expect(state.dpr).toBeCloseTo(1.6 * 1.12, 5);
    // 继续高帧率会逐步升到 ceiling 为止，不会回到 2.0 以上
    for (let i = 0; i < 30; i++) ({ state } = adaptQuality(state, 60, true));
    expect(state.dpr).toBeLessThanOrEqual(state.ceiling + 1e-9);
    expect(state.dpr).toBeLessThanOrEqual(1.95 + 1e-9);
    expect(state.ceiling).toBeLessThanOrEqual(2.5);
  });

  it('中等帧率（50..56.5）保持当前档位并重置连续高档计数', () => {
    let state = createQualityState(2.5);
    state = adaptQuality(state, 60, true).state;
    state = adaptQuality(state, 60, true).state;
    expect(state.highStreak).toBe(2);
    state = adaptQuality(state, 53, true).state;
    expect(state.highStreak).toBe(0);
    expect(state.dpr).toBe(2);
  });

  it('canAdapt=false（预热/冷却期间）不做任何调整', () => {
    const before = createQualityState(2.5);
    const { state, changed } = adaptQuality(before, 20, false);
    expect(changed).toBe(false);
    expect(state).toBe(before);
  });

  it('非法 fps 被忽略', () => {
    const before = createQualityState(2.5);
    expect(adaptQuality(before, Number.NaN, true).changed).toBe(false);
    expect(adaptQuality(before, 0, true).changed).toBe(false);
  });
});
