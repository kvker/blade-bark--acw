/**
 * 微信小游戏文案：默认中文（locales/zh.json），可用构建环境变量 WECHAT_LOCALE=en 切英文。
 * 复用主项目 locales/zh.json 与 locales/en.json 的 105 个键（不改主项目；2026-12-19 狂暴 +7、BGM +4；2026-12-20 剑斗 SWORDPLAY +24），
 * 微信小游戏专用文案（分享标题等）在本文件维护两份保持同步。
 */
import zhConfig from '../../../game/locales/zh.json';
import enConfig from '../../../game/locales/en.json';

export type LocaleId = 'zh' | 'en';
export type I18nKey = keyof typeof zhConfig.text;

const EXTRA_TEXT: Record<LocaleId, Record<string, string>> = {
  zh: {
    shareTitle: '刀盾狗 · 暗夜拼刀 — 看招拆招，一刀即败',
    shareTimelineTitle: '刀盾狗 · 暗夜拼刀 — 血月之下的反应拼刀',
    adBannerNote: '广告',
    pauseHome: '回主菜单',
    pauseReady: '准备…',
    remindLabel: '更新提醒',
    remindOn: '已订阅更新',
    remindDoneToast: '已开启更新提醒',
    remindAlreadyToast: '已订阅更新提醒',
    remindRejectToast: '已取消订阅',
    remindFailToast: '订阅失败，请稍后再试',
    clubLabel: '游戏圈',
  },
  en: {
    shareTitle: 'Blade & Bark — read the wind-up, survive the round',
    shareTimelineTitle: 'Blade & Bark — a duel under the blood moon',
    adBannerNote: 'Ad',
    pauseHome: 'MAIN MENU',
    pauseReady: 'READY…',
    remindLabel: 'UPDATES',
    remindOn: 'UPDATES ON',
    remindDoneToast: 'Update alerts on',
    remindAlreadyToast: 'Update alerts already on',
    remindRejectToast: 'Update alerts off',
    remindFailToast: 'Could not enable update alerts, try again later',
    clubLabel: 'COMMUNITY',
  },
};

function resolveLocale(): LocaleId {
  try {
    const value = typeof __WX_LOCALE__ === 'string' ? __WX_LOCALE__ : 'zh';
    return value === 'en' ? 'en' : 'zh';
  } catch {
    return 'zh';
  }
}

export const locale: LocaleId = resolveLocale();

const activeConfig = locale === 'zh' ? zhConfig : enConfig;
const activeText: Record<string, string> = { ...activeConfig.text, ...EXTRA_TEXT[locale] };

export function t(key: I18nKey | string): string {
  return activeText[key] ?? (zhConfig.text as Record<string, string>)[key] ?? key;
}

export function getLangTag(): string {
  return activeConfig.lang;
}

/** 供单测读取两份配置，检查键覆盖与一致性。 */
export const LOCALE_CONFIGS = { zh: zhConfig, en: enConfig };
export const EXTRA = EXTRA_TEXT;
