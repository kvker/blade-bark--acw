/**
 * Poki SDK v2 的最小安全封装。
 * 所有调用做存在性检查与 try/catch；初始化失败（如广告拦截）时游戏继续运行。
 */

interface PokiSdk {
  init?: () => Promise<void>;
  gameLoadingFinished?: () => void;
  gameplayStart?: () => void;
  gameplayStop?: () => void;
  commercialBreak?: () => Promise<void>;
  rewardedBreak?: () => Promise<boolean>;
}

function sdk(): PokiSdk | undefined {
  return (window as unknown as { PokiSDK?: PokiSdk }).PokiSDK;
}

export function hasPokiSdk(): boolean {
  return typeof sdk()?.init === 'function';
}

/** 初始化 Poki SDK；失败或超时返回 false，但后续事件调用仍按 SDK 是否存在决定。 */
export async function initPokiSdk(): Promise<boolean> {
  const s = sdk();
  if (!s || typeof s.init !== 'function') return false;
  try {
    const result = await Promise.race([
      s.init().then(
        () => true,
        () => false,
      ),
      new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), 3000)),
    ]);
    return result;
  } catch {
    return false;
  }
}

export function pokiGameLoadingFinished(): void {
  try {
    sdk()?.gameLoadingFinished?.();
  } catch {
    /* ignore */
  }
}

export function pokiGameplayStart(): void {
  try {
    sdk()?.gameplayStart?.();
  } catch {
    /* ignore */
  }
}

export function pokiGameplayStop(): void {
  try {
    sdk()?.gameplayStop?.();
  } catch {
    /* ignore */
  }
}

/** 请求 commercialBreak；Poki 决定是否真正展示广告，失败/拒绝都不影响继续游戏。 */
export async function pokiCommercialBreak(): Promise<void> {
  const s = sdk();
  if (typeof s?.commercialBreak !== 'function') return;
  try {
    await Promise.race([
      s.commercialBreak().catch(() => undefined),
      new Promise<void>((resolve) => window.setTimeout(resolve, 60_000)),
    ]);
  } catch {
    /* ignore */
  }
}
