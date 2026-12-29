/**
 * 运行时环境探测与 URL query 解析（纯函数，便于逻辑测试）。
 *
 * OpenPaaS / SUD sp 运行时里 window / document 存在，但没有 URLSearchParams，
 * 所以既不能用 `new URLSearchParams()` 解析 `?seed=`，也不能只凭
 * `typeof window !== 'undefined' && typeof document !== 'undefined'` 判定为网页环境。
 */

export interface WebEnvProbe {
  /** 引擎判定的真浏览器环境（cc.sys.isBrowser）。 */
  isBrowser: boolean;
  hasWindow: boolean;
  hasDocument: boolean;
  hasWindowAddEventListener: boolean;
  hasDocumentAddEventListener: boolean;
}

/** 是否启用网页 DOM 逻辑（键盘/失焦暂停/页面 title·meta·favicon 注入）：仅在真浏览器且事件监听可用时启用。 */
export function isWebDomEnv(p: WebEnvProbe): boolean {
  return !!p.isBrowser && !!p.hasWindow && !!p.hasDocument && !!p.hasWindowAddEventListener && !!p.hasDocumentAddEventListener;
}

/** 解析 URL query 中的无符号 32 位整数参数（如 `?seed=123`）；不依赖 URLSearchParams，找不到或格式不对返回 null。 */
export function parseQueryUint(search: string, key: string): number | null {
  if (typeof search !== 'string' || !search) return null;
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|[?&])${escaped}=([^&#]*)`).exec(search);
  if (!match) return null;
  let raw = match[1];
  if (raw.indexOf('%') >= 0 || raw.indexOf('+') >= 0) {
    try {
      raw = decodeURIComponent(raw.replace(/\+/g, ' '));
    } catch {
      return null;
    }
  }
  if (!/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value >>> 0 : null;
}
