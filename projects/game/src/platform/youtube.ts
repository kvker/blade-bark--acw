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
    getLanguage?: () => Promise<string>;
    isAudioEnabled?: () => boolean;
    onAudioEnabledChange?: (cb: (isAudioEnabled: boolean) => void) => (() => void) | void;
    onPause?: (cb: () => void) => (() => void) | void;
    onResume?: (cb: () => void) => (() => void) | void;
  };
  health?: {
    logError?: () => void;
    logWarning?: () => void;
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

export async function getPlatformLanguage(): Promise<string | null> {
  const yt = sdk();
  if (!yt?.system?.getLanguage) return null;
  try {
    const timeout = new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1200));
    const result = await Promise.race([yt.system.getLanguage().catch(() => null), timeout]);
    return typeof result === 'string' && result.length > 0 ? result : null;
  } catch {
    return null;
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
