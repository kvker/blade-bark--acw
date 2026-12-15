/**
 * Facebook Instant Games SDK v8.0 的最小安全封装。
 * 所有调用都做存在性检查与 try/catch；非 Facebook 环境（本地预览、YouTube 构建）不会调用。
 */

interface FbAdInstance {
  loadAsync?: () => Promise<void>;
  showAsync: () => Promise<void>;
}

interface FbInstantSdk {
  initializeAsync?: () => Promise<void>;
  setLoadingProgress?: (percentage: number) => void;
  startGameAsync?: () => Promise<void>;
  getLocale?: () => string;
  onPause?: (cb: () => void) => void;
  onResume?: (cb: () => void) => void;
  getInterstitialAdAsync?: (placementId: string) => Promise<FbAdInstance>;
  getRewardedVideoAsync?: (placementId: string) => Promise<FbAdInstance>;
}

function sdk(): FbInstantSdk | undefined {
  return (window as unknown as { FBInstant?: FbInstantSdk }).FBInstant;
}

export function hasFacebookSdk(): boolean {
  const fb = sdk();
  return Boolean(fb && typeof fb.initializeAsync === 'function');
}

export async function initializeFacebook(): Promise<boolean> {
  const fb = sdk();
  if (!fb?.initializeAsync) return false;
  try {
    await fb.initializeAsync();
    return true;
  } catch {
    return false;
  }
}

export function setFacebookLoadingProgress(percentage: number): void {
  try {
    sdk()?.setLoadingProgress?.(percentage);
  } catch {
    /* ignore */
  }
}

export async function startFacebookGame(): Promise<void> {
  try {
    await sdk()?.startGameAsync?.();
  } catch {
    /* ignore */
  }
}

export function getFacebookLocale(): string | null {
  try {
    const locale = sdk()?.getLocale?.();
    return typeof locale === 'string' ? locale : null;
  } catch {
    return null;
  }
}

export function onFacebookPause(cb: () => void): void {
  try {
    sdk()?.onPause?.(cb);
  } catch {
    /* ignore */
  }
}

export function onFacebookResume(cb: () => void): void {
  try {
    sdk()?.onResume?.(cb);
  } catch {
    /* ignore */
  }
}

/** 创建一个新的插屏实例并加载；每次展示都必须新建实例（AdInstance 只能展示一次）。 */
async function loadAd(create: () => Promise<FbAdInstance>): Promise<FbAdInstance | null> {
  try {
    const ad = await create();
    if (!ad || typeof ad.showAsync !== 'function') return null;
    if (typeof ad.loadAsync === 'function') await ad.loadAsync();
    return ad;
  } catch {
    return null;
  }
}

export async function showFacebookInterstitial(placementId: string): Promise<boolean> {
  const fb = sdk();
  if (!placementId || !fb?.getInterstitialAdAsync) return false;
  const ad = await loadAd(() => fb.getInterstitialAdAsync!(placementId));
  if (!ad) return false;
  try {
    await ad.showAsync();
    return true;
  } catch {
    return false;
  }
}

export async function showFacebookRewarded(placementId: string): Promise<boolean> {
  const fb = sdk();
  if (!placementId || !fb?.getRewardedVideoAsync) return false;
  const ad = await loadAd(() => fb.getRewardedVideoAsync!(placementId));
  if (!ad) return false;
  try {
    await ad.showAsync();
    return true;
  } catch {
    // 玩家中途关闭或加载失败都不发奖励
    return false;
  }
}
