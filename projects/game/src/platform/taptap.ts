/**
 * TapTap H5 小游戏激励视频广告的最小安全封装。
 * 官方 H5 适配：宿主在页面加载阶段自动注入全局 `tap` 对象，无需额外引入外部 SDK；
 * H5 小游戏仅支持激励视频（Banner/插屏/原生模板暂不支持），且无需传 adUnitId。
 * 所有调用都做存在性检查与 try/catch；普通浏览器或其他平台构建不会触发广告。
 */

export type TapAdOrientation = 'landscape' | 'portrait';

interface TapAdError {
  errno?: number | string;
  errCode?: number | string;
  errMsg?: string;
}

interface TapRewardedVideoAd {
  load?: () => Promise<unknown> | void;
  show: () => Promise<unknown>;
  onLoad?: (cb: () => void) => void;
  onError?: (cb: (err: TapAdError) => void) => void;
  onClose?: (cb: (res: { isEnded?: boolean }) => void) => void;
  destroy?: () => void;
}

interface TapNamespace {
  login?: (...args: unknown[]) => unknown;
  createRewardedVideoAd?: (opts?: {
    adUnitId?: string;
    orientation?: TapAdOrientation;
    multiton?: boolean;
  }) => TapRewardedVideoAd;
}

function tapNs(): TapNamespace | undefined {
  return (window as unknown as { tap?: TapNamespace }).tap;
}

/** 是否运行在 TapTap 小游戏宿主中（官方推荐用 tap.login 判定，同时兼容广告能力探测）。 */
export function isTapTapContainer(): boolean {
  const tap = tapNs();
  return Boolean(tap && (typeof tap.login === 'function' || typeof tap.createRewardedVideoAd === 'function'));
}

/** 当前环境是否可能展示 TapTap 激励视频广告。 */
export function canShowTapTapRewarded(): boolean {
  return Boolean(isTapTapContainer() && typeof tapNs()?.createRewardedVideoAd === 'function');
}

/** 兼容 Android/PC 数字 errCode 与 iOS 字符串 errCode/errno。 */
export function parseTapAdErrorCode(err: TapAdError | null | undefined): number {
  if (!err) return 0;
  const raw = err.errCode !== undefined ? err.errCode : err.errno;
  const code = Number(raw);
  return Number.isFinite(code) ? code : 0;
}

interface PendingShow {
  resolve: (ended: boolean) => void;
  shown: boolean;
  timer: number;
}

let rewardedAd: TapRewardedVideoAd | null = null;
let pending: PendingShow | null = null;

function settle(ended: boolean): void {
  const p = pending;
  if (!p) return;
  pending = null;
  window.clearTimeout(p.timer);
  p.resolve(ended);
}

function ensureRewardedAd(orientation: TapAdOrientation): TapRewardedVideoAd | null {
  if (rewardedAd) return rewardedAd;
  const tap = tapNs();
  if (!tap || typeof tap.createRewardedVideoAd !== 'function') return null;
  try {
    // H5 小游戏无需 adUnitId；激励视频组件为全局单例，创建后自动拉取素材。
    const ad = tap.createRewardedVideoAd({ orientation });
    if (!ad || typeof ad.show !== 'function') return null;
    ad.onError?.((err) => {
      console.warn('[taptap-ad] rewarded video error', parseTapAdErrorCode(err), err?.errMsg ?? '');
      // 加载/展示失败时按未发奖结束，绝不阻塞游戏主流程。
      settle(false);
    });
    ad.onClose?.((res) => {
      // 只有完整观看（isEnded === true）才发奖。
      settle(Boolean(res && res.isEnded === true));
    });
    rewardedAd = ad;
    return ad;
  } catch {
    return null;
  }
}

/**
 * 请求一次 TapTap 激励视频广告，返回是否完整观看（应发放奖励）。
 * - 首次 show() 失败（素材尚未加载完成/无缓存）时先 load() 再 show() 重试一次；
 * - 中途关闭、加载失败、无填充、超时或宿主不支持一律返回 false；
 * - 同一时间只允许一个待处理请求。
 */
export function showTapTapRewardedVideo(options: { orientation?: TapAdOrientation; timeoutMs?: number } = {}): Promise<boolean> {
  if (!canShowTapTapRewarded() || pending) return Promise.resolve(false);
  const ad = ensureRewardedAd(options.orientation ?? 'landscape');
  if (!ad) return Promise.resolve(false);
  return new Promise<boolean>((resolve) => {
    const state: PendingShow = { resolve, shown: false, timer: 0 };
    state.timer = window.setTimeout(() => settle(false), options.timeoutMs ?? 90_000);
    pending = state;
    const fail = (): void => settle(false);
    const markShown = (): void => {
      if (pending === state) state.shown = true;
    };
    try {
      Promise.resolve(ad.show())
        .then(markShown)
        .catch(() => {
          if (pending !== state) return;
          let loading: Promise<unknown> | void;
          try {
            loading = ad.load?.();
          } catch {
            fail();
            return;
          }
          Promise.resolve(loading)
            .then(() => {
              if (pending !== state) return;
              return Promise.resolve(ad.show()).then(markShown);
            })
            .catch(fail);
        });
    } catch {
      fail();
    }
  });
}

/** 仅用于测试：重置缓存的广告单例与进行中的请求。 */
export function resetTapTapAdForTests(): void {
  if (pending) settle(false);
  rewardedAd = null;
}
