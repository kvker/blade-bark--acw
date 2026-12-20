import { describe, expect, it } from 'vitest';
import { EXTRA, LOCALE_CONFIGS, locale, t } from '../src/platform/i18n';

describe('文案配置', () => {
  it('主项目 zh/en 两份配置键完全一致（109 键：2026-12-20 剑斗改版新增 durationLabelSwordplay / hpUnit / resultBloodDealt，移除超时结算文案）', () => {
    const zhKeys = Object.keys(LOCALE_CONFIGS.zh.text).sort();
    const enKeys = Object.keys(LOCALE_CONFIGS.en.text).sort();
    expect(zhKeys).toEqual(enKeys);
    expect(zhKeys.length).toBe(109);
    expect(zhKeys).not.toContain('swordTimeoutEyebrow');
    expect(zhKeys).not.toContain('swordTimeoutSub');
  });

  it('三模式难度+时长文案：狂暴副标题「连段狂潮」；剑斗第二行 BOSS 血量 + 至死方休规则（含 {hp} 占位）', () => {
    expect(LOCALE_CONFIGS.zh.text.modeFrenzySub).toBe('连段狂潮');
    expect(LOCALE_CONFIGS.en.text.modeFrenzySub).toBe('COMBO RUSH');
    expect(LOCALE_CONFIGS.zh.text.durationLabelSwordplay).toBe('BOSS 血量');
    expect(LOCALE_CONFIGS.en.text.durationLabelSwordplay).toBe('BOSS HP');
    expect(LOCALE_CONFIGS.zh.text.hpUnit).toBe('滴血');
    expect(LOCALE_CONFIGS.zh.text.resultBloodDealt).toBe('打掉血量');
    expect(LOCALE_CONFIGS.zh.text.roundRuleSwordplay).toContain('{hp}');
    expect(LOCALE_CONFIGS.zh.text.roundRuleSwordplay).toContain('至死方休');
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
