/**
 * 平台适配层：按构建目标（YouTube Playables / Facebook Instant Games / 网页兜底）统一暴露生命周期、暂停与广告能力。
 * 非当前平台不会加载或调用对方 SDK。
 */
import * as YT from './youtube';
import * as FB from './facebook';
import * as CG from './crazygames';
import * as PK from './poki';
import * as Y8 from './y8';
import * as GM from './gamemonetize';

export type PlatformId = 'youtube' | 'facebook' | 'crazygames' | 'poki' | 'y8' | 'gamemonetize' | 'web';

const PLATFORM: PlatformId =
  typeof __PLATFORM__ === 'string' &&
  (__PLATFORM__ === 'youtube' ||
    __PLATFORM__ === 'facebook' ||
    __PLATFORM__ === 'crazygames' ||
    __PLATFORM__ === 'poki' ||
    __PLATFORM__ === 'y8' ||
    __PLATFORM__ === 'gamemonetize' ||
    __PLATFORM__ === 'web')
    ? __PLATFORM__
    : 'web';

const FB_INTERSTITIAL_PLACEMENT_ID =
  typeof __FB_INTERSTITIAL_PLACEMENT_ID__ === 'string' ? __FB_INTERSTITIAL_PLACEMENT_ID__ : '';
const FB_REWARDED_PLACEMENT_ID =
  typeof __FB_REWARDED_PLACEMENT_ID__ === 'string' ? __FB_REWARDED_PLACEMENT_ID__ : '';
const Y8_APP_ID = typeof __Y8_APP_ID__ === 'string' ? __Y8_APP_ID__ : '';
const Y8_GAME_ID = typeof __Y8_GAME_ID__ === 'string' ? __Y8_GAME_ID__ : '';
const GM_GAME_ID = typeof __GM_GAME_ID__ === 'string' ? __GM_GAME_ID__ : '';

let facebookReady = false;
let crazyReady = false;
let pokiReady = false;
let y8Ready = false;
let gmReady = false;
let gameplayActive = false;

export function getPlatformId(): PlatformId {
  return PLATFORM;
}

/** 当前构建是否真正运行在受支持的平台宿主环境里。 */
export function isPlatformHostEnv(): boolean {
  if (PLATFORM === 'youtube') return YT.isPlayablesEnv();
  if (PLATFORM === 'facebook') return facebookReady;
  if (PLATFORM === 'crazygames') return crazyReady && CG.getCrazyEnvironment() === 'crazygames';
  if (PLATFORM === 'y8') return y8Ready;
  // Poki 不提供暂停回调，保留本地 visibilitychange 暂停回退
  return false;
}

/** 是否沿用 YouTube Playables 对本地存储的会话内策略。 */
export function isPlayablesEnv(): boolean {
  return PLATFORM === 'youtube' && YT.isPlayablesEnv();
}

/** 启动时初始化平台 SDK：YouTube 无需异步初始化；Facebook 等待 initializeAsync 并带超时兜底。 */
export async function initPlatform(): Promise<void> {
  if (PLATFORM === 'facebook') {
    if (!FB.hasFacebookSdk()) return;
    const initialized = await Promise.race<boolean>([
      FB.initializeFacebook(),
      new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), 2000)),
    ]);
    if (initialized) {
      facebookReady = true;
      FB.setFacebookLoadingProgress(100);
    }
    return;
  }
  if (PLATFORM === 'crazygames') {
    crazyReady = await CG.initCrazyGames();
    return;
  }
  if (PLATFORM === 'poki') {
    pokiReady = await PK.initPokiSdk();
    return;
  }
  if (PLATFORM === 'y8') {
    y8Ready = Boolean(Y8_APP_ID) && (await Y8.initY8Sdk(Y8_APP_ID, Y8_GAME_ID));
    return;
  }
  if (PLATFORM === 'gamemonetize') {
    gmReady = await GM.initGameMonetizeSdk();
  }
}

export function notifyFirstFrameReady(): void {
  if (PLATFORM === 'youtube') YT.notifyFirstFrameReady();
  else if (PLATFORM === 'facebook' && facebookReady) FB.setFacebookLoadingProgress(100);
}

export async function notifyGameReady(): Promise<void> {
  if (PLATFORM === 'youtube') YT.notifyGameReady();
  else if (PLATFORM === 'facebook' && facebookReady) await FB.startFacebookGame();
  else if (PLATFORM === 'crazygames' && crazyReady) CG.crazyLoadingStop();
  else if (PLATFORM === 'poki') PK.pokiGameLoadingFinished();
}

/** 进入可玩状态 / 恢复对局时上报平台（避免重复调用）。 */
export function notifyGameplayStart(): void {
  if (gameplayActive) return;
  gameplayActive = true;
  if (PLATFORM === 'crazygames' && crazyReady) CG.crazyGameplayStart();
  else if (PLATFORM === 'poki' && pokiReady) PK.pokiGameplayStart();
}

/** 暂停 / 结算 / 回菜单等离开可玩状态时上报平台（避免重复调用）。 */
export function notifyGameplayStop(): void {
  if (!gameplayActive) return;
  gameplayActive = false;
  if (PLATFORM === 'crazygames' && crazyReady) CG.crazyGameplayStop();
  else if (PLATFORM === 'poki' && pokiReady) PK.pokiGameplayStop();
}

/** 结算后由主流程触发，用于 Poki 商业广告；其他平台直接 resolve。 */
export async function requestCommercialBreak(): Promise<void> {
  if (PLATFORM === 'poki' && pokiReady) await PK.pokiCommercialBreak();
}

export interface PlatformLifecycleHandlers {
  onPause: () => void;
  onResume: () => void;
  onAudioChange: (enabled: boolean) => void;
}

/**
 * 注册平台生命周期回调。
 * 只有真正处于 YouTube Playables 环境才采用平台初始静音状态与静音变更（本地 no-op SDK 可能返回 false）。
 */
export function registerPlatformLifecycle(handlers: PlatformLifecycleHandlers): void {
  if (PLATFORM === 'youtube') {
    YT.onPlatformPause(handlers.onPause);
    YT.onPlatformResume(handlers.onResume);
    if (YT.isPlayablesEnv()) {
      const initial = YT.getPlatformAudioEnabled();
      if (initial !== null) handlers.onAudioChange(initial);
      YT.onPlatformAudioChange(handlers.onAudioChange);
    }
    return;
  }
  if (PLATFORM === 'facebook' && facebookReady) {
    FB.onFacebookPause(handlers.onPause);
    FB.onFacebookResume(handlers.onResume);
    return;
  }
  if (PLATFORM === 'crazygames' && crazyReady) {
    // Full Implementation 要求尊重 muteAudio 设置
    const initialMuted = CG.getCrazyAudioMuted();
    if (initialMuted !== null) handlers.onAudioChange(!initialMuted);
    CG.onCrazySettingsChange((settings) => {
      if (typeof settings.muteAudio === 'boolean') handlers.onAudioChange(!settings.muteAudio);
    });
  }
}

export function logHealthError(): void {
  if (PLATFORM === 'youtube') YT.logHealthError();
}

/** 当前构建与运行环境是否可能展示插屏广告。 */
export function canShowInterstitialAd(): boolean {
  if (PLATFORM === 'youtube') {
    const ads = (window as unknown as { ytgame?: { ads?: { requestInterstitialAd?: unknown } } }).ytgame?.ads;
    return YT.isPlayablesEnv() && typeof ads?.requestInterstitialAd === 'function';
  }
  if (PLATFORM === 'facebook') return facebookReady && FB_INTERSTITIAL_PLACEMENT_ID.length > 0;
  if (PLATFORM === 'crazygames') return crazyReady && CG.getCrazyEnvironment() === 'crazygames';
  if (PLATFORM === 'y8') return y8Ready && Y8.hasY8Sdk() && Y8_GAME_ID.length > 0;
  if (PLATFORM === 'gamemonetize') return gmReady && GM.hasGmSdk() && GM_GAME_ID.length > 0;
  return false;
}

export interface AdLifecycleHooks {
  onBeforeAd?: () => void;
  onAfterAd?: () => void;
}

/**
 * 请求一次插屏广告；任何失败（无库存、频繁加载、宿主不支持）都静默返回 false，不阻塞游戏流程。
 * Y8 的暂停/恢复必须在 beforeAd/afterAd 回调中执行，因此通过 hooks 传入；其他平台忽略 hooks。
 */
export async function showInterstitialAd(hooks?: AdLifecycleHooks): Promise<boolean> {
  if (PLATFORM === 'youtube') return YT.showInterstitialAd();
  if (PLATFORM === 'facebook') {
    if (!facebookReady) return false;
    return FB.showFacebookInterstitial(FB_INTERSTITIAL_PLACEMENT_ID);
  }
  if (PLATFORM === 'crazygames') {
    if (!canShowInterstitialAd()) return false;
    return CG.requestCrazyMidgameAd();
  }
  if (PLATFORM === 'y8') {
    if (!canShowInterstitialAd()) return false;
    return Y8.showY8Interstitial({ onBeforeAd: hooks?.onBeforeAd, onAfterAd: hooks?.onAfterAd });
  }
  if (PLATFORM === 'gamemonetize') {
    if (!canShowInterstitialAd()) return false;
    return GM.showGmInterstitial({ onBeforeAd: hooks?.onBeforeAd, onAfterAd: hooks?.onAfterAd });
  }
  return false;
}

/** 请求一次激励广告；返回是否应发放奖励。 */
export async function showRewardedAd(rewardId: string): Promise<boolean> {
  if (PLATFORM === 'youtube') return YT.showRewardedAd(rewardId);
  if (PLATFORM === 'facebook') {
    if (!facebookReady) return false;
    return FB.showFacebookRewarded(FB_REWARDED_PLACEMENT_ID);
  }
  return false;
}
