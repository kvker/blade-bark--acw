/**
 * Y8 SDK（minimal-sdk 2.x）的最小安全封装。
 * 官方要求在 head 引入 async 脚本，并监听 `y8sdk.ready` 后调用 init；
 * 广告通过 showAd 请求，暂停/静音必须在 beforeAd 回调里执行（回调可能不触发）。
 */

export interface Y8AdHooks {
  onBeforeAd?: () => void;
  onAfterAd?: () => void;
}

interface Y8AdBreakInfo {
  breakStatus?: string;
}

interface Y8ShowAdOptions {
  type: 'start' | 'next' | 'pause' | 'browse' | 'reward';
  name: string;
  beforeAd?: () => void;
  afterAd?: () => void;
  adBreakDone?: (info?: Y8AdBreakInfo) => void;
}

interface Y8Sdk {
  init?: (
    appConfig: { appId: string; autoLogin?: boolean },
    adConfig?: { gameId: string; preloadAdBreaks?: string; sound?: string; onReady?: () => void },
  ) => void;
  onAuth?: (cb: (user: unknown, error?: unknown) => void) => void;
  showAd?: (options: Y8ShowAdOptions) => Promise<unknown>;
}

interface Y8Namespace {
  sdk?: () => Y8Sdk;
  emitReadyEvent?: () => void;
}

let sdkRef: Y8Sdk | null = null;

function y8ns(): Y8Namespace | undefined {
  return (window as unknown as { y8?: Y8Namespace }).y8;
}

export function hasY8Namespace(): boolean {
  return typeof y8ns()?.sdk === 'function';
}

export function hasY8Sdk(): boolean {
  return sdkRef !== null;
}

/**
 * 等待 Y8 SDK 就绪并初始化。
 * 脚本是 async 的，可能先于或晚于本函数加载；已加载时通过 emitReadyEvent 触发同一个 ready 回调。
 * 超时或失败返回 false，游戏仍可继续运行（例如广告拦截环境）。
 */
export function initY8Sdk(appId: string, gameId: string, timeoutMs = 3000): Promise<boolean> {
  const namespace = y8ns();
  if (!namespace || typeof namespace.sdk !== 'function') return Promise.resolve(false);
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok: boolean): void => {
      if (done) return;
      done = true;
      resolve(ok);
    };
    const onReady = (): void => {
      if (done) return;
      try {
        const sdk = namespace.sdk?.();
        if (!sdk || typeof sdk.init !== 'function') {
          finish(false);
          return;
        }
        sdkRef = sdk;
        sdk.init({ appId, autoLogin: true }, { gameId, preloadAdBreaks: 'on', sound: 'on', onReady: () => {} });
        finish(true);
      } catch {
        finish(false);
      }
    };
    window.addEventListener('y8sdk.ready', onReady, { once: true });
    try {
      if (typeof namespace.emitReadyEvent === 'function') namespace.emitReadyEvent();
    } catch {
      /* ignore */
    }
    window.setTimeout(() => finish(false), timeoutMs);
  });
}

/**
 * 请求一次 Y8 插屏广告（next 位置）。
 * - 暂停/静音在 beforeAd 回调中执行，恢复在 afterAd 中执行；
 * - 广告被跳过/无库存时 SDK 可能不调用 beforeAd/afterAd，此时游戏保持原样；
 * - 返回是否实际展示了广告，任何失败都静默返回 false。
 */
export function showY8Interstitial(hooks: Y8AdHooks = {}): Promise<boolean> {
  const sdk = sdkRef;
  const showAd = sdk?.showAd;
  if (!sdk || typeof showAd !== 'function') return Promise.resolve(false);
  return new Promise((resolve) => {
    let settled = false;
    let pauseCallbackFired = false;
    const ensureAfter = (): void => {
      if (!pauseCallbackFired) return;
      pauseCallbackFired = false;
      try {
        hooks.onAfterAd?.();
      } catch {
        /* ignore */
      }
    };
    const finish = (shown: boolean): void => {
      if (settled) return;
      settled = true;
      ensureAfter();
      resolve(shown);
    };
    const timer = window.setTimeout(() => finish(false), 30_000);
    try {
      const result = showAd.call(sdk, {
        type: 'next',
        name: 'round-complete',
        beforeAd: () => {
          pauseCallbackFired = true;
          try {
            hooks.onBeforeAd?.();
          } catch {
            /* ignore */
          }
        },
        afterAd: () => {
          ensureAfter();
        },
        adBreakDone: (info) => {
          window.clearTimeout(timer);
          const status = info?.breakStatus;
          finish(status === 'viewed' || status === 'dismissed');
        },
      });
      if (result && typeof (result as Promise<unknown>).then === 'function') {
        (result as Promise<unknown>).catch(() => {
          window.clearTimeout(timer);
          finish(false);
        });
      }
    } catch {
      window.clearTimeout(timer);
      finish(false);
    }
  });
}
