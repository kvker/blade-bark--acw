/**
 * GameMonetize HTML5 SDK 的最小安全封装。
 * 官方要求在 index.html 中先设置 window.SDK_OPTIONS（gameId + onEvent），再加载
 * https://api.gamemonetize.com/sdk.js；收到 SDK_GAME_PAUSE 暂停/静音，SDK_GAME_START 恢复。
 */

export interface GmAdHooks {
  onBeforeAd?: () => void;
  onAfterAd?: () => void;
}

interface GmSdk {
  showBanner?: () => void;
}

interface GmNamespace {
  sdk?: GmSdk;
}

let ready = false;
let pausedByAd = false;
let currentHooks: GmAdHooks = {};

function gmSdk(): GmSdk | undefined {
  return (window as unknown as { sdk?: GmSdk }).sdk;
}

export function hasGmSdk(): boolean {
  return ready && typeof gmSdk()?.showBanner === 'function';
}

/**
 * 等待 GameMonetize SDK 就绪。
 * 构建时注入的 SDK_OPTIONS.onEvent 会把事件转发为 window 上的 `gm-sdk-event` CustomEvent；
 * 超时或 SDK 被广告拦截时返回 false，游戏继续可玩。
 */
export function initGameMonetizeSdk(timeoutMs = 3000): Promise<boolean> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok: boolean): void => {
      if (done) return;
      done = true;
      ready = ok;
      resolve(ok);
    };
    const onEvent = (event: Event): void => {
      const detail = (event as CustomEvent<{ name?: string }>).detail;
      const name = detail?.name;
      if (name === 'SDK_READY') {
        finish(true);
      } else if (name === 'SDK_GAME_PAUSE') {
        pausedByAd = true;
        try {
          currentHooks.onBeforeAd?.();
        } catch {
          /* ignore */
        }
      } else if (name === 'SDK_GAME_START') {
        if (pausedByAd) {
          pausedByAd = false;
          try {
            currentHooks.onAfterAd?.();
          } catch {
            /* ignore */
          }
        }
      }
    };
    window.addEventListener('gm-sdk-event', onEvent);
    if (typeof gmSdk() !== 'undefined') finish(true);
    window.setTimeout(() => finish(typeof gmSdk() !== 'undefined'), timeoutMs);
  });
}

/**
 * 请求一次 GameMonetize 广告（SDK 通过 onEvent 的 PAUSE/START 控制暂停与恢复）。
 * 实际展示由 SDK 决定，失败或无 SDK 时静默返回 false。
 */
export function showGmInterstitial(hooks: GmAdHooks = {}): Promise<boolean> {
  currentHooks = hooks;
  const sdk = gmSdk();
  const show = sdk?.showBanner;
  if (typeof show !== 'function') return Promise.resolve(false);
  try {
    show.call(sdk);
    return Promise.resolve(true);
  } catch {
    return Promise.resolve(false);
  }
}
