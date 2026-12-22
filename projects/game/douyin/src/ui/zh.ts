/** 抖音小站界面文案：全量中文，直接复用主项目 locales/zh.json（与微信小游戏同一个中文文案表）。 */
import zhConfig from '../../../locales/zh.json';

const text = zhConfig.text as Record<string, string>;

export function t(key: string): string {
  return text[key] ?? key;
}
