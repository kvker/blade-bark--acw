/**
 * 运行期界面文案：启动时从构建产物根目录的 `./i18n.json`（由 `GAME_LOCALE` 决定拷贝 en/zh 配置）
 * 读取当前语言配置，不再把可切换语种文案硬编码进代码逻辑。
 * 构建/开发若配置加载失败，会回退到内置英文配置（`locales/en.json`）。
 */
import enConfig from '../../locales/en.json';

export interface LocaleConfig {
  lang: string;
  text: Record<string, string>;
}

export type I18nKey = keyof typeof enConfig.text;

const FALLBACK: LocaleConfig = {
  lang: enConfig.lang,
  text: enConfig.text as Record<string, string>,
};

let active: LocaleConfig = FALLBACK;

/** 读取外部文本配置文件（相对路径 ./i18n.json），缺失键回退到英文。 */
export async function loadLocaleConfig(url = './i18n.json'): Promise<void> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return;
    const data: unknown = await res.json();
    if (!data || typeof data !== 'object') return;
    const cfg = data as { lang?: unknown; text?: unknown };
    if (!cfg.text || typeof cfg.text !== 'object') return;
    const text: Record<string, string> = { ...FALLBACK.text };
    for (const [key, value] of Object.entries(cfg.text as Record<string, unknown>)) {
      if (typeof value === 'string') text[key] = value;
    }
    active = {
      lang: typeof cfg.lang === 'string' && cfg.lang ? cfg.lang : FALLBACK.lang,
      text,
    };
  } catch {
    /* 本地 file:// 或配置缺失时使用英文回退 */
  }
}

export function getLocaleConfig(): LocaleConfig {
  return active;
}

export function t(key: I18nKey): string {
  return active.text[key] ?? FALLBACK.text[key] ?? key;
}
