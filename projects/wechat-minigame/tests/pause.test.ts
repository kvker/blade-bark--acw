import { describe, expect, it } from 'vitest';
import { RESUME_COUNTDOWN_SEC, resumeCountdownNumber } from '../src/ui/pause';

describe('暂停 / 继续准备倒计时', () => {
  it('继续准备倒计时固定 1.5 秒（三模式一致）', () => {
    expect(RESUME_COUNTDOWN_SEC).toBe(1.5);
  });

  it('剩余秒数 → 3 / 2 / 1（每 0.5s 跳一格），归零后返回 0', () => {
    expect(resumeCountdownNumber(1.5)).toBe(3);
    expect(resumeCountdownNumber(1.49)).toBe(3);
    expect(resumeCountdownNumber(1.01)).toBe(3);
    expect(resumeCountdownNumber(1.0)).toBe(2);
    expect(resumeCountdownNumber(0.51)).toBe(2);
    expect(resumeCountdownNumber(0.5)).toBe(1);
    expect(resumeCountdownNumber(0.01)).toBe(1);
    expect(resumeCountdownNumber(0)).toBe(0);
    expect(resumeCountdownNumber(-0.2)).toBe(0);
    expect(resumeCountdownNumber(Number.NaN)).toBe(0);
  });
});
