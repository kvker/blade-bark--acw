/**
 * CrazyGames SDK v3 的最小安全封装。
 * 非 CrazyGames 环境（未初始化 / disabled）下所有调用都静默忽略或返回 false，不影响游戏。
 */

export type CrazyEnvironment = 'uninitialized' | 'local' | 'crazygames' | 'disabled' | string;

interface CrazyAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
}

interface CrazySettings {
  muteAudio?: boolean;
  disableChat?: boolean;
}

interface CrazySdk {
  init?: () => Promise<void>;
  environment?: CrazyEnvironment;
  game?: {
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    loadingStart?: () => void;
    loadingStop?: () => void;
    happytime?: () => void;
    settings?: CrazySettings;
    addSettingsChangeListener?: (cb: (settings: CrazySettings) => void) => void;
    reportGameCompletedPercentage?: (percentage: number) => void;
  };
  ad?: {
    requestAd?: (type: 'midgame' | 'rewarded', callbacks?: CrazyAdCallbacks) => void;
    hasAdblock?: () => Promise<boolean>;
  };
  user?: {
    isUserAccountAvailable?: boolean;
  };
}

function sdk(): CrazySdk | undefined {
  return (window as unknown as { CrazyGames?: { SDK?: CrazySdk } }).CrazyGames?.SDK;
}

export function hasCrazyGamesSdk(): boolean {
  return typeof sdk()?.init === 'function';
}

export function getCrazyEnvironment(): CrazyEnvironment {
  try {
    return sdk()?.environment ?? 'uninitialized';
  } catch {
    return 'disabled';
  }
}

/** 初始化 SDK；非 CrazyGames 域名上 SDK 会等待约 7 秒并进入 disabled，这里用超时保护避免阻塞启动。 */
export async function initCrazyGames(): Promise<boolean> {
  const s = sdk();
  if (!s || typeof s.init !== 'function') return false;
  try {
    await Promise.race([
      s.init().catch(() => undefined),
      new Promise<void>((resolve) => window.setTimeout(resolve, 2500)),
    ]);
  } catch {
    return false;
  }
  const env = getCrazyEnvironment();
  return env === 'local' || env === 'crazygames';
}

export function crazyLoadingStop(): void {
  try {
    sdk()?.game?.loadingStop?.();
  } catch {
    /* ignore */
  }
}

export function crazyGameplayStart(): void {
  try {
    sdk()?.game?.gameplayStart?.();
  } catch {
    /* ignore */
  }
}

export function crazyGameplayStop(): void {
  try {
    sdk()?.game?.gameplayStop?.();
  } catch {
    /* ignore */
  }
}

export function crazyHappyTime(): void {
  try {
    sdk()?.game?.happytime?.();
  } catch {
    /* ignore */
  }
}

export function getCrazyAudioMuted(): boolean | null {
  try {
    const settings = sdk()?.game?.settings;
    return typeof settings?.muteAudio === 'boolean' ? settings.muteAudio : null;
  } catch {
    return null;
  }
}

export function onCrazySettingsChange(cb: (settings: CrazySettings) => void): void {
  try {
    sdk()?.game?.addSettingsChangeListener?.(cb);
  } catch {
    /* ignore */
  }
}

/**
 * 请求一次 midgame 广告；Basic Launch / 无库存 / 冷却 / adblock 均通过 adError 返回 false，不阻塞流程。
 * 回调可能缺失或异常，增加 45 秒兜底超时避免永久挂起。
 */
export function requestCrazyMidgameAd(): Promise<boolean> {
  const ad = sdk()?.ad;
  const requestAd = ad?.requestAd;
  if (typeof requestAd !== 'function') return Promise.resolve(false);
  return new Promise<boolean>((resolve) => {
    let settled = false;
    let timer = 0;
    const finish = (value: boolean): void => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(value);
    };
    timer = window.setTimeout(() => finish(false), 45_000);
    try {
      requestAd.call(ad, 'midgame', {
        adStarted: () => {
          /* 游戏侧已在请求前冻结引擎与音效 */
        },
        adFinished: () => finish(true),
        adError: () => finish(false),
      });
    } catch {
      finish(false);
    }
  });
}
