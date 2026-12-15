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

let ready = false;
let pausedByAd = false;
let pauseGuardTimer = 0;
let currentHooks: GmAdHooks = {};
let listenerAttached = false;
let initPromise: Promise<boolean> | null = null;
let initResolve: ((ok: boolean) => void) | null = null;

function gmSdk(): GmSdk | undefined {
  return (window as unknown as { sdk?: GmSdk }).sdk;
}

export function hasGmSdk(): boolean {
  return ready && typeof gmSdk()?.showBanner === 'function';
}

/** 由平台适配层在启动时注册全局广告钩子，确保宿主主动派发的 SDK_GAME_PAUSE 也能暂停/静音。 */
export function setGmAdHooks(hooks: GmAdHooks): void {
  currentHooks = hooks;
}

function finishPause(): void {
  if (!pausedByAd) return;
  pausedByAd = false;
  if (pauseGuardTimer) {
    window.clearTimeout(pauseGuardTimer);
    pauseGuardTimer = 0;
  }
  try {
    currentHooks.onAfterAd?.();
  } catch {
    /* ignore */
  }
}

function onGmEvent(event: Event): void {
  const detail = (event as CustomEvent<{ name?: string }>).detail;
  const name = detail?.name;
  if (name === 'SDK_READY') {
    ready = true;
    const resolve = initResolve;
    initResolve = null;
    try {
      resolve?.(true);
    } catch {
      /* ignore */
    }
    return;
  }
  if (name === 'SDK_GAME_PAUSE') {
    if (!pausedByAd) {
      pausedByAd = true;
      try {
        currentHooks.onBeforeAd?.();
      } catch {
        /* ignore */
      }
    }
    // 兜底：若 SDK_GAME_START 丢失，最长 35 秒后恢复，避免游戏永久冻结
    if (pauseGuardTimer) window.clearTimeout(pauseGuardTimer);
    pauseGuardTimer = window.setTimeout(() => finishPause(), 35_000);
    return;
  }
  if (name === 'SDK_GAME_START') {
    finishPause();
  }
}

function ensureListener(): void {
  if (listenerAttached) return;
  listenerAttached = true;
  window.addEventListener('gm-sdk-event', onGmEvent);
}

/**
 * 等待 GameMonetize SDK 就绪。
 * 构建时注入的 SDK_OPTIONS.onEvent 会把事件转发为 window 上的 `gm-sdk-event` CustomEvent；
 * SDK 晚加载时 Promise 仍会在收到 SDK_READY 后完成，由调用方更新就绪状态。
 * 游戏在广告拦截环境仍可继续运行。
 */
export function initGameMonetizeSdk(): Promise<boolean> {
  ensureListener();
  if (ready) return Promise.resolve(true);
  if (!initPromise) {
    initPromise = new Promise<boolean>((resolve) => {
      initResolve = resolve;
      if (typeof gmSdk() !== 'undefined') {
        ready = true;
        initResolve = null;
        resolve(true);
      }
    });
  }
  return initPromise;
}

/**
 * 请求一次 GameMonetize 广告（SDK 通过 onEvent 的 PAUSE/START 控制暂停与恢复）。
 * 实际展示由 SDK 决定，失败或无 SDK 时静默返回 false。
 */
export function showGmInterstitial(hooks?: GmAdHooks): Promise<boolean> {
  if (hooks && (hooks.onBeforeAd || hooks.onAfterAd)) {
    currentHooks = { onBeforeAd: hooks.onBeforeAd, onAfterAd: hooks.onAfterAd };
  }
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
