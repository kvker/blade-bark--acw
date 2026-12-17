/**
 * 微信小游戏广告能力：
 * - Banner：仅菜单 / 结算页展示，底部居中，尺寸变化回调给主流程用于布局避让。
 * - 插屏：频率策略复用主项目 src/platform/ads.ts（每 2 局一次且间隔 ≥ 30s）。
 * - 激励视频：失败结算页「观看视频复活」，单局一次，仅 onClose 的 isEnded === true 才发奖。
 * 广告位 ID 由构建脚本从 my-ai-config/aksk/daodun-dog.jsonc 的 WECHAT_* 字段注入；为空时全部优雅降级（不请求、不报错、不影响可玩）。
 */

export interface AdConfig {
  banner: string;
  interstitial: string;
  rewarded: string;
}

export interface ScreenRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

function readDefine(getter: () => string): string {
  try {
    return String(getter() ?? '').trim();
  } catch {
    return '';
  }
}

/** 读取构建期注入的广告位 ID（Vite define 常量）。 */
export function readAdConfig(): AdConfig {
  return {
    banner: readDefine(() => (typeof __WX_BANNER_AD_UNIT_ID__ !== 'undefined' ? __WX_BANNER_AD_UNIT_ID__ : '')),
    interstitial: readDefine(() => (typeof __WX_INTERSTITIAL_AD_UNIT_ID__ !== 'undefined' ? __WX_INTERSTITIAL_AD_UNIT_ID__ : '')),
    rewarded: readDefine(() => (typeof __WX_REWARDED_AD_UNIT_ID__ !== 'undefined' ? __WX_REWARDED_AD_UNIT_ID__ : '')),
  };
}

function readWindowSize(wxLike: any): { width: number; height: number } {
  let info: any = null;
  try {
    info = typeof wxLike?.getWindowInfo === 'function' ? wxLike.getWindowInfo() : wxLike?.getSystemInfoSync?.();
  } catch {
    info = null;
  }
  return {
    width: Math.max(1, Number(info?.windowWidth ?? info?.screenWidth ?? 375)),
    height: Math.max(1, Number(info?.windowHeight ?? info?.screenHeight ?? 667)),
  };
}

export class WechatAds {
  private wxLike: any;
  private config: AdConfig;

  private bannerAd: any = null;
  private bannerShowing = false;
  private bannerRect: ScreenRect | null = null;

  private interstitialAd: any = null;

  private rewardedAd: any = null;
  private rewardedResolver: ((value: boolean) => void) | null = null;

  /** banner 显示/隐藏或尺寸变化时回调（主流程用于重新计算布局避让）。 */
  onBannerChange: (() => void) | null = null;

  constructor(wxLike: any, config: AdConfig) {
    this.wxLike = wxLike;
    this.config = config;
  }

  get bannerConfigured(): boolean {
    return !!this.config.banner;
  }

  get interstitialConfigured(): boolean {
    return !!this.config.interstitial;
  }

  get rewardedConfigured(): boolean {
    return !!this.config.rewarded;
  }

  canShowInterstitial(): boolean {
    return this.interstitialConfigured && !!this.wxLike && typeof this.wxLike.createInterstitialAd === 'function';
  }

  canShowRewarded(): boolean {
    return this.rewardedConfigured && !!this.wxLike && typeof this.wxLike.createRewardedVideoAd === 'function';
  }

  /** 当前 banner 占用的窗口像素矩形（用于布局避让）；未显示时为 null。 */
  getBannerRect(): ScreenRect | null {
    return this.bannerShowing ? this.bannerRect : null;
  }

  get isBannerShowing(): boolean {
    return this.bannerShowing;
  }

  // ------------------------------------------------------------ Banner

  showBanner(): void {
    if (!this.bannerConfigured || !this.wxLike || typeof this.wxLike.createBannerAd !== 'function') return;
    if (this.bannerShowing) return;
    try {
      const { width: windowWidth, height: windowHeight } = readWindowSize(this.wxLike);
      if (!this.bannerAd) {
        const width = Math.max(128, Math.min(windowWidth, 320));
        const estimatedHeight = Math.round(width * 0.5);
        this.bannerRect = {
          left: Math.round((windowWidth - width) / 2),
          top: windowHeight - estimatedHeight,
          right: Math.round((windowWidth - width) / 2) + width,
          bottom: windowHeight,
          width,
          height: estimatedHeight,
        };
        const ad = this.wxLike.createBannerAd({
          adUnitId: this.config.banner,
          adIntervals: 30,
          style: { left: this.bannerRect.left, top: this.bannerRect.top, width },
        });
        ad.onResize?.((res: any) => {
          try {
            const w = Math.max(1, Number(res?.width ?? width));
            const h = Math.max(1, Number(res?.height ?? estimatedHeight));
            const left = Math.max(0, Math.round((windowWidth - w) / 2));
            const top = Math.max(0, windowHeight - h);
            ad.style.left = left;
            ad.style.top = top;
            this.bannerRect = { left, top, right: left + w, bottom: top + h, width: w, height: h };
            if (this.bannerShowing) this.onBannerChange?.();
          } catch {
            /* ignore */
          }
        });
        ad.onError?.(() => {
          this.bannerShowing = false;
          this.bannerRect = null;
          try {
            ad.hide?.();
          } catch {
            /* ignore */
          }
          this.onBannerChange?.();
        });
        ad.onClose?.(() => {
          // 用户关闭 banner：仅隐藏，下次切屏再展示
        });
        this.bannerAd = ad;
      }
      this.bannerShowing = true;
      const shown = ad_show(this.bannerAd);
      Promise.resolve(shown).catch(() => {
        this.bannerShowing = false;
        this.bannerRect = null;
        this.onBannerChange?.();
      });
      this.onBannerChange?.();
    } catch {
      this.bannerShowing = false;
      this.bannerRect = null;
      this.onBannerChange?.();
    }
  }

  hideBanner(): void {
    if (!this.bannerAd || !this.bannerShowing) return;
    try {
      this.bannerAd.hide?.();
    } catch {
      /* ignore */
    }
    this.bannerShowing = false;
    this.bannerRect = null;
    this.onBannerChange?.();
  }

  // ------------------------------------------------------------ 插屏

  showInterstitial(): Promise<boolean> {
    if (!this.canShowInterstitial()) return Promise.resolve(false);
    return new Promise((resolve) => {
      let settled = false;
      const done = (value: boolean): void => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      try {
        if (!this.interstitialAd) {
          const ad = this.wxLike.createInterstitialAd({ adUnitId: this.config.interstitial });
          ad.onError?.(() => {
            /* 展示失败在 show/load 的 Promise 里处理 */
          });
          ad.onClose?.(() => {
            /* 关闭后无需额外处理 */
          });
          this.interstitialAd = ad;
        }
        const ad = this.interstitialAd;
        const attempt = typeof ad.show === 'function' ? ad.show() : Promise.reject(new Error('show unavailable'));
        Promise.resolve(attempt).then(
          () => done(true),
          () => {
            try {
              const load = typeof ad.load === 'function' ? ad.load() : Promise.reject(new Error('load unavailable'));
              Promise.resolve(load)
                .then(() => Promise.resolve(ad.show()))
                .then(
                  () => done(true),
                  () => done(false),
                );
            } catch {
              done(false);
            }
          },
        );
      } catch {
        done(false);
      }
    });
  }

  // ------------------------------------------------------------ 激励视频

  /** 展示激励视频；仅完整观看（onClose 的 isEnded === true）才 resolve(true)。 */
  showRewarded(): Promise<boolean> {
    if (!this.canShowRewarded()) return Promise.resolve(false);
    if (this.rewardedResolver) return Promise.resolve(false);
    return new Promise((resolve) => {
      let settled = false;
      const done = (value: boolean): void => {
        if (settled) return;
        settled = true;
        if (this.rewardedResolver === done) this.rewardedResolver = null;
        resolve(value);
      };
      try {
        if (!this.rewardedAd) {
          const ad = this.wxLike.createRewardedVideoAd({ adUnitId: this.config.rewarded });
          ad.onClose?.((res: any) => {
            const resolver = this.rewardedResolver;
            this.rewardedResolver = null;
            if (resolver) resolver(!!res && res.isEnded === true);
          });
          ad.onError?.(() => {
            const resolver = this.rewardedResolver;
            this.rewardedResolver = null;
            if (resolver) resolver(false);
          });
          this.rewardedAd = ad;
        }
        this.rewardedResolver = done;
        const ad = this.rewardedAd;
        const attempt = typeof ad.show === 'function' ? ad.show() : Promise.reject(new Error('show unavailable'));
        Promise.resolve(attempt).catch(() => {
          try {
            const load = typeof ad.load === 'function' ? ad.load() : Promise.reject(new Error('load unavailable'));
            Promise.resolve(load)
              .then(() => Promise.resolve(ad.show()))
              .catch(() => done(false));
          } catch {
            done(false);
          }
        });
      } catch {
        done(false);
      }
    });
  }

  destroy(): void {
    try {
      this.bannerAd?.destroy?.();
      this.interstitialAd?.destroy?.();
      this.rewardedAd?.destroy?.();
    } catch {
      /* ignore */
    }
    this.bannerAd = null;
    this.interstitialAd = null;
    this.rewardedAd = null;
    this.bannerShowing = false;
    this.bannerRect = null;
    this.rewardedResolver = null;
  }
}

function ad_show(ad: any): any {
  try {
    return ad.show();
  } catch (error) {
    return Promise.reject(error);
  }
}
