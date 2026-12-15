import { describe, expect, it } from 'vitest';
import en from '../../locales/en.json';
import zh from '../../locales/zh.json';

describe('locale configs', () => {
  it('en / zh 文本配置键完全一致', () => {
    expect(Object.keys(zh.text).sort()).toEqual(Object.keys(en.text).sort());
  });

  it('所有文案值均为非空字符串', () => {
    for (const config of [en, zh]) {
      expect(typeof config.lang).toBe('string');
      for (const [key, value] of Object.entries(config.text)) {
        expect(typeof value, key).toBe('string');
        expect(value.trim().length, key).toBeGreaterThan(0);
      }
    }
  });
});
