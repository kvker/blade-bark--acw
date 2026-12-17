import { describe, expect, it } from 'vitest';
import { RESULT_FADE_SEC, resultFadeBucket } from '../src/ui/draw';

describe('结算卡片淡入重绘分桶', () => {
  it('最后一桶只在 alpha 达到 1（age ≥ 淡入时长）时到达，不会停在半透明', () => {
    const last = resultFadeBucket(RESULT_FADE_SEC);
    expect(last).toBe(12);
    // 到达最后一桶的临界点必须已经在 alpha=1
    let firstFullAge = -1;
    for (let age = 0; age <= RESULT_FADE_SEC + 0.1; age += 0.001) {
      if (resultFadeBucket(age) === last) {
        firstFullAge = age;
        break;
      }
    }
    expect(firstFullAge).toBeGreaterThanOrEqual(RESULT_FADE_SEC - 0.0015);
    expect(Math.min(1, firstFullAge / RESULT_FADE_SEC)).toBeCloseTo(1, 2);
  });

  it('淡入期间分桶单调递增且覆盖全过程', () => {
    let prev = resultFadeBucket(0);
    expect(prev).toBe(0);
    for (let i = 1; i <= 28; i++) {
      const age = (i / 28) * RESULT_FADE_SEC;
      const b = resultFadeBucket(age);
      expect(b).toBeGreaterThanOrEqual(prev);
      prev = b;
    }
    expect(prev).toBe(12);
    // 淡入结束后保持最后一桶（缓存 key 稳定，不再重绘）
    expect(resultFadeBucket(0.5)).toBe(12);
    expect(resultFadeBucket(10)).toBe(12);
  });

  it('负值/NaN 不产生非法桶', () => {
    expect(resultFadeBucket(-1)).toBe(0);
    expect(resultFadeBucket(Number.NaN)).toBe(0);
  });
});
