import { describe, expect, it } from 'vitest';
import { EXTRA, LOCALE_CONFIGS, locale, t } from '../src/platform/i18n';

describe('文案配置', () => {
  it('主项目 zh/en 两份配置键完全一致（81 键：狂暴模式 +7、BGM +4，保留简单难度两键，2026-12-20 删 modeFrenzySub/modeFrenzyNote 两键）', () => {
    const zhKeys = Object.keys(LOCALE_CONFIGS.zh.text).sort();
    const enKeys = Object.keys(LOCALE_CONFIGS.en.text).sort();
    expect(zhKeys).toEqual(enKeys);
    expect(zhKeys.length).toBe(81);
  });

  it('微信专用文案两份语言键一致且非空', () => {
    expect(Object.keys(EXTRA.zh).sort()).toEqual(Object.keys(EXTRA.en).sort());
    for (const lang of ['zh', 'en'] as const) {
      for (const [key, value] of Object.entries(EXTRA[lang])) {
        expect(value.length, `${lang}.${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('默认使用中文文案；未定义文案回退键名', () => {
    expect(locale).toBe('zh');
    expect(t('logoMain')).toBe('刀盾狗 · 暗夜拼刀');
    expect(t('start')).toBe('开始守夜');
    expect(t('reviveAd')).toBe('观看视频复活');
    expect(t('noSuchKey')).toBe('noSuchKey');
  });

  it('全部主项目键在当前语言下有非空文案', () => {
    for (const key of Object.keys(LOCALE_CONFIGS.zh.text)) {
      expect(t(key), key).not.toBe('');
    }
  });
});
