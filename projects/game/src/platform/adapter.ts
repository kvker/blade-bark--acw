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
import * as TT from './taptap';
import * as GD from './gamedistribution';

export type PlatformId = 'youtube' | 'facebook' | 'crazygames' | 'poki' | 'y8' | 'gamemonetize' | 'gamedistribution' | 'taptap' | 'web';

const PLATFORM: PlatformId =
  typeof __PLATFORM__ === 'string' &&
  (__PLATFORM__ === 'youtube' ||
    __PLATFORM__ === 'facebook' ||
    __PLATFORM__ === 'crazygames' ||
    __PLATFORM__ === 'poki' ||
    __PLATFORM__ === 'y8' ||
    __PLATFORM__ === 'gamemonetize' ||
    __PLATFORM__ === 'gamedistribution' ||
    __PLATFORM__ === 'taptap' ||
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
let gdReady = false;
let gameplayActive = false;
let gameReadyNotified = false;
let lifecycleHandlers: PlatformLifecycleHandlers | null = null;
let facebookLifecycleBound = false;
let crazySettingsBound = false;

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

/**
 * 启动时初始化平台 SDK：YouTube 无需异步初始化；其余平台等待各自 SDK，带启动超时避免阻塞首屏。
 * 超时后初始化 Promise 仍继续执行，SDK 就绪时会补更新 ready 状态并补发错过的游戏生命周期事件。
 */
export async function initPlatform(): Promise<void> {
  const timeout = (ms: number): Promise<boolean> =>
    new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), ms));

  if (PLATFORM === 'facebook') {
    if (!FB.hasFacebookSdk()) return;
    const init = FB.initializeFacebook().then((ok) => {
      if (ok) {
        facebookReady = true;
        FB.setFacebookLoadingProgress(100);
        bindFacebookLifecycle();
        if (gameReadyNotified) void FB.startFacebookGame();
      }
      return ok;
    });
    await Promise.race([init, timeout(2000)]);
    return;
  }
  if (PLATFORM === 'crazygames') {
    const init = CG.initCrazyGames().then((ok) => {
      if (ok) {
        const wasReady = crazyReady;
        crazyReady = true;
        bindCrazyLifecycle();
        if (!wasReady && gameReadyNotified) {
          CG.crazyLoadingStop();
          if (gameplayActive) CG.crazyGameplayStart();
        }
      }
      return ok;
    });
    await Promise.race([init, timeout(2500)]);
    return;
  }
  if (PLATFORM === 'poki') {
    const init = PK.initPokiSdk().then((ok) => {
      if (ok) {
        const wasReady = pokiReady;
        pokiReady = true;
        if (!wasReady && gameReadyNotified) {
          PK.pokiGameLoadingFinished();
          if (gameplayActive) PK.pokiGameplayStart();
        }
      }
      return ok;
    });
    await Promise.race([init, timeout(3000)]);
    return;
  }
  if (PLATFORM === 'y8') {
    if (!Y8_APP_ID) return;
    const init = Y8.initY8Sdk(Y8_APP_ID, Y8_GAME_ID).then((ok) => {
      if (ok) y8Ready = true;
      return ok;
    });
    await Promise.race([init, timeout(5000)]);
    return;
  }
  if (PLATFORM === 'gamemonetize') {
    const init = GM.initGameMonetizeSdk().then((ok) => {
      if (ok) gmReady = true;
      return ok;
    });
    await Promise.race([init, timeout(3000)]);
    return;
  }
  if (PLATFORM === 'gamedistribution') {
    const init = GD.initGdSdk().then((ok) => {
      if (ok) gdReady = true;
      return ok;
    });
    await Promise.race([init, timeout(3000)]);
  }
}

export function notifyFirstFrameReady(): void {
  if (PLATFORM === 'youtube') YT.notifyFirstFrameReady();
  else if (PLATFORM === 'facebook' && facebookReady) FB.setFacebookLoadingProgress(100);
}

export async function notifyGameReady(): Promise<void> {
  gameReadyNotified = true;
  if (PLATFORM === 'youtube') YT.notifyGameReady();
  else if (PLATFORM === 'facebook' && facebookReady) await FB.startFacebookGame();
  else if (PLATFORM === 'crazygames' && crazyReady) CG.crazyLoadingStop();
  else if (PLATFORM === 'poki' && pokiReady) PK.pokiGameLoadingFinished();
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
function bindFacebookLifecycle(): void {
  if (facebookLifecycleBound || !facebookReady || !lifecycleHandlers) return;
  facebookLifecycleBound = true;
  FB.onFacebookPause(lifecycleHandlers.onPause);
  FB.onFacebookResume(lifecycleHandlers.onResume);
}

function bindCrazyLifecycle(): void {
  if (crazySettingsBound || !crazyReady || !lifecycleHandlers) return;
  crazySettingsBound = true;
  const handlers = lifecycleHandlers;
  const initialMuted = CG.getCrazyAudioMuted();
  if (initialMuted !== null) handlers.onAudioChange(!initialMuted);
  CG.onCrazySettingsChange((settings) => {
    if (typeof settings.muteAudio === 'boolean') handlers.onAudioChange(!settings.muteAudio);
  });
}

/**
 * 注册平台生命周期回调。
 * 只有真正处于 YouTube Playables 环境才采用平台初始静音状态与静音变更（本地 no-op SDK 可能返回 false）。
 */
export function registerPlatformLifecycle(handlers: PlatformLifecycleHandlers): void {
  lifecycleHandlers = handlers;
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
  if (PLATFORM === 'facebook') {
    bindFacebookLifecycle();
    return;
  }
  if (PLATFORM === 'crazygames') {
    bindCrazyLifecycle();
  }
}

export interface AdLifecycleHooks {
  onBeforeAd?: () => void;
  onAfterAd?: () => void;
}

/**
 * 注册需要由 SDK 回调驱动的全局广告钩子（GameMonetize 宿主主动派发 SDK_GAME_PAUSE 时也生效）。
 */
export function setPlatformAdHooks(hooks: AdLifecycleHooks): void {
  if (PLATFORM === 'gamemonetize') {
    GM.setGmAdHooks({ onBeforeAd: hooks.onBeforeAd, onAfterAd: hooks.onAfterAd });
  }
  if (PLATFORM === 'gamedistribution') {
    GD.setGdAdHooks({ onBeforeAd: hooks.onBeforeAd, onAfterAd: hooks.onAfterAd });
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
  if (PLATFORM === 'gamedistribution') return gdReady && GD.canShowGdInterstitial();
  return false;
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
    return GM.showGmInterstitial(hooks ? { onBeforeAd: hooks.onBeforeAd, onAfterAd: hooks.onAfterAd } : undefined);
  }
  if (PLATFORM === 'gamedistribution') {
    if (!canShowInterstitialAd()) return false;
    return GD.showGdInterstitial();
  }
  return false;
}

/** 当前构建与运行环境是否可能展示激励视频广告（TapTap H5 / GameDistribution 用于失败复活）。 */
export function canShowRewardedAd(): boolean {
  if (PLATFORM === 'taptap') return TT.canShowTapTapRewarded();
  if (PLATFORM === 'gamedistribution') return gdReady && GD.canShowGdRewarded();
  if (PLATFORM === 'youtube') return YT.isPlayablesEnv();
  if (PLATFORM === 'facebook') return facebookReady && FB_REWARDED_PLACEMENT_ID.length > 0;
  return false;
}

/** 请求一次激励广告；返回是否应发放奖励。 */
export async function showRewardedAd(rewardId: string): Promise<boolean> {
  if (PLATFORM === 'youtube') return YT.showRewardedAd(rewardId);
  if (PLATFORM === 'facebook') {
    if (!facebookReady) return false;
    return FB.showFacebookRewarded(FB_REWARDED_PLACEMENT_ID);
  }
  if (PLATFORM === 'taptap') {
    if (!canShowRewardedAd()) return false;
    // H5 小游戏无需 adUnitId；当前游戏包以横屏为主（纵屏由宿主容器自适应），按横屏匹配广告位方向。
    return TT.showTapTapRewardedVideo({ orientation: 'landscape' });
  }
  if (PLATFORM === 'gamedistribution') {
    if (!canShowRewardedAd()) return false;
    return GD.showGdRewarded();
  }
  return false;
}
