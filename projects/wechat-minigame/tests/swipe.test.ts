import { describe, expect, it } from 'vitest';
import { SWIPE_MIN_DESIGN, classifySwipe, weaponForSide } from '../src/ui/swipe';

describe('剑斗滑动化解方向分类', () => {
  it('8 个方向（屏幕 y 向下）映射与主项目一致', () => {
    expect(classifySwipe(100, 0)).toBe('right');
    expect(classifySwipe(70, 70)).toBe('downRight');
    expect(classifySwipe(0, 100)).toBe('down');
    expect(classifySwipe(-70, 70)).toBe('downLeft');
    expect(classifySwipe(-100, 0)).toBe('left');
    expect(classifySwipe(-70, -70)).toBe('upLeft');
    expect(classifySwipe(0, -100)).toBe('up');
    expect(classifySwipe(70, -70)).toBe('upRight');
  });

  it('容忍偏角：斜向偏差在 22.5° 内仍归入同一方向', () => {
    expect(classifySwipe(100, -20)).toBe('right');
    expect(classifySwipe(100, 60)).toBe('downRight');
    expect(classifySwipe(-15, -100)).toBe('up');
  });

  it('最小拖动阈值约为主项目 28px 在 390 宽屏上的设计像素比例', () => {
    expect(SWIPE_MIN_DESIGN).toBeGreaterThanOrEqual(40);
    expect(SWIPE_MIN_DESIGN).toBeLessThanOrEqual(60);
  });

  it('起手侧决定武器：左半 = 短刀，右半 = 盾牌', () => {
    expect(weaponForSide(100, 36, 648)).toBe('blade');
    expect(weaponForSide(359, 36, 648)).toBe('blade');
    expect(weaponForSide(361, 36, 648)).toBe('shield');
    expect(weaponForSide(700, 36, 648)).toBe('shield');
  });
});
