/**
 * YouTube Playables SDK 的最小安全封装。
 * 本地开发时 SDK 可能是 no-op 或加载失败，所有调用都做存在性检查与 try/catch。
 */

interface YtGameSdk {
  IN_PLAYABLES_ENV?: boolean;
  game?: {
    firstFrameReady?: () => void;
    gameReady?: () => void;
  };
  system?: {
    isAudioEnabled?: () => boolean;
    onAudioEnabledChange?: (cb: (isAudioEnabled: boolean) => void) => (() => void) | void;
    onPause?: (cb: () => void) => (() => void) | void;
    onResume?: (cb: () => void) => (() => void) | void;
  };
  health?: {
    logError?: () => void;
    logWarning?: () => void;
  };
  ads?: {
    requestInterstitialAd?: () => Promise<void>;
    requestRewardedAd?: (rewardId: string) => Promise<boolean>;
  };
}

function sdk(): YtGameSdk | undefined {
  return (window as unknown as { ytgame?: YtGameSdk }).ytgame;
}

export function isPlayablesEnv(): boolean {
  const yt = sdk();
  return Boolean(yt && yt.IN_PLAYABLES_ENV);
}

export function notifyFirstFrameReady(): void {
  try {
    sdk()?.game?.firstFrameReady?.();
  } catch {
    /* 本地或 SDK 异常时忽略 */
  }
}

export function notifyGameReady(): void {
  try {
    sdk()?.game?.gameReady?.();
  } catch {
    /* ignore */
  }
}

export function getPlatformAudioEnabled(): boolean | null {
  try {
    const system = sdk()?.system;
    const fn = system?.isAudioEnabled;
    if (typeof fn !== 'function') return null;
    const result: unknown = fn.call(system);
    // 本地 no-op SDK 可能返回 undefined：只有明确布尔值才覆盖默认设置
    return typeof result === 'boolean' ? result : null;
  } catch {
    return null;
  }
}

export function onPlatformAudioChange(cb: (enabled: boolean) => void): void {
  try {
    sdk()?.system?.onAudioEnabledChange?.(cb);
  } catch {
    /* ignore */
  }
}

export function onPlatformPause(cb: () => void): void {
  try {
    sdk()?.system?.onPause?.(cb);
  } catch {
    /* ignore */
  }
}

export function onPlatformResume(cb: () => void): void {
  try {
    sdk()?.system?.onResume?.(cb);
  } catch {
    /* ignore */
  }
}

export function logHealthError(): void {
  try {
    sdk()?.health?.logError?.();
  } catch {
    /* ignore */
  }
}

/** 请求一次 YouTube Playables 官方插屏广告；失败静默返回 false。 */
export async function showInterstitialAd(): Promise<boolean> {
  const ads = sdk()?.ads;
  if (typeof ads?.requestInterstitialAd !== 'function') return false;
  try {
    await ads.requestInterstitialAd();
    return true;
  } catch {
    return false;
  }
}

/** 请求一次 YouTube Playables 官方激励广告；返回是否满足奖励条件。 */
export async function showRewardedAd(rewardId: string): Promise<boolean> {
  const ads = sdk()?.ads;
  if (typeof ads?.requestRewardedAd !== 'function') return false;
  try {
    return (await ads.requestRewardedAd(rewardId)) === true;
  } catch {
    return false;
  }
}
