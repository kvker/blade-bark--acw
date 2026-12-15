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
 * 脚本是 async 的，可能先于或晚于本函数加载；无论 window.y8 何时出现都会通过
 * `y8sdk.ready` 事件或轮询兜底完成初始化。初始化成功后调用方可在 Promise 完成后更新就绪状态。
 */
export function initY8Sdk(appId: string, gameId: string): Promise<boolean> {
  return new Promise((resolve) => {
    let done = false;
    let emitted = false;
    let poll = 0;
    const finish = (ok: boolean): void => {
      if (done) return;
      done = true;
      window.clearInterval(poll);
      resolve(ok);
    };
    const tryReady = (): void => {
      if (done) return;
      const namespace = y8ns();
      const sdk = namespace?.sdk?.();
      if (!sdk || typeof sdk.init !== 'function') return;
      try {
        sdkRef = sdk;
        sdk.init({ appId, autoLogin: true }, { gameId, preloadAdBreaks: 'on', sound: 'on', onReady: () => {} });
        finish(true);
      } catch {
        finish(false);
      }
    };
    window.addEventListener('y8sdk.ready', tryReady);
    const namespaceNow = y8ns();
    if (namespaceNow?.sdk) {
      if (typeof namespaceNow.emitReadyEvent === 'function' && !emitted) {
        emitted = true;
        try {
          namespaceNow.emitReadyEvent();
        } catch {
          /* ignore */
        }
      }
      tryReady();
      return;
    }
    // 兜底：异步脚本加载完成但没有触发 y8sdk.ready 时轮询发现 window.y8
    poll = window.setInterval(() => {
      const namespace = y8ns();
      if (!namespace?.sdk) return;
      if (typeof namespace.emitReadyEvent === 'function' && !emitted) {
        emitted = true;
        try {
          namespace.emitReadyEvent();
        } catch {
          /* ignore */
        }
      }
      tryReady();
    }, 150);
    // 脚本被广告拦截/网络阻断时停止轮询，游戏继续可玩；调用方另有超时保护
    window.setTimeout(() => {
      if (!done) {
        window.clearInterval(poll);
        finish(false);
      }
    }, 60_000);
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
