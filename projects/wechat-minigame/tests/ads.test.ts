import { describe, expect, it, vi } from 'vitest';
import { WechatAds, readAdConfig } from '../src/platform/ads';
import { INTERSTITIAL_EVERY_ROUNDS, shouldRequestInterstitial } from '../../game/src/platform/ads';

class FakeBanner {
  opts: any;
  style: any;
  listeners: Record<string, (arg?: any) => void> = {};
  shown = 0;
  hidden = 0;
  showImpl: () => Promise<void> = () => Promise.resolve();
  constructor(opts: any) {
    this.opts = opts;
    this.style = { ...opts.style };
  }
  onResize(cb: (res: any) => void) {
    this.listeners.resize = cb;
  }
  onError(cb: (err: any) => void) {
    this.listeners.error = cb;
  }
  onClose(cb: () => void) {
    this.listeners.close = cb;
  }
  show() {
    this.shown += 1;
    return this.showImpl();
  }
  hide() {
    this.hidden += 1;
  }
  destroy() {}
}

class FakeInterstitial {
  opts: any;
  listeners: Record<string, (arg?: any) => void> = {};
  showImpl: () => Promise<void>;
  loadImpl: () => Promise<void>;
  showCalls = 0;
  loadCalls = 0;
  constructor(opts: any, showImpl: () => Promise<void>, loadImpl: () => Promise<void>) {
    this.opts = opts;
    this.showImpl = showImpl;
    this.loadImpl = loadImpl;
  }
  onError(cb: (err: any) => void) {
    this.listeners.error = cb;
  }
  onClose(cb: () => void) {
    this.listeners.close = cb;
  }
  show() {
    this.showCalls += 1;
    return this.showImpl();
  }
  load() {
    this.loadCalls += 1;
    return this.loadImpl();
  }
  destroy() {}
}

class FakeRewarded {
  opts: any;
  listeners: Record<string, (arg?: any) => void> = {};
  shown = 0;
  loaded = 0;
  showImpl: () => Promise<void> = () => Promise.resolve();
  constructor(opts: any) {
    this.opts = opts;
  }
  onClose(cb: (res: any) => void) {
    this.listeners.close = cb;
  }
  onError(cb: (err: any) => void) {
    this.listeners.error = cb;
  }
  show() {
    this.shown += 1;
    return this.showImpl();
  }
  load() {
    this.loaded += 1;
    return Promise.resolve();
  }
  destroy() {}
}

function makeWx(overrides: Partial<{ showInter: () => Promise<void>; loadInter: () => Promise<void> }> = {}) {
  const state: {
    banners: FakeBanner[];
    interstitials: FakeInterstitial[];
    rewardeds: FakeRewarded[];
  } = { banners: [], interstitials: [], rewardeds: [] };
  const wxLike = {
    getWindowInfo: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 2 }),
    createBannerAd: (opts: any) => {
      const ad = new FakeBanner(opts);
      state.banners.push(ad);
      return ad;
    },
    createInterstitialAd: (opts: any) => {
      const ad = new FakeInterstitial(opts, overrides.showInter ?? (() => Promise.resolve()), overrides.loadInter ?? (() => Promise.resolve()));
      state.interstitials.push(ad);
      return ad;
    },
    createRewardedVideoAd: (opts: any) => {
      const ad = new FakeRewarded(opts);
      state.rewardeds.push(ad);
      return ad;
    },
  };
  return { wxLike, state };
}

const FULL = { banner: 'banner-id', interstitial: 'inter-id', rewarded: 'reward-id' };

describe('微信广告能力', () => {
  it('默认构建未配置广告位：全部优雅降级', async () => {
    const cfg = readAdConfig();
    expect(cfg).toEqual({ banner: '', interstitial: '', rewarded: '' });
    const { wxLike, state } = makeWx();
    const ads = new WechatAds(wxLike, { banner: '', interstitial: '', rewarded: '' });
    expect(ads.canShowInterstitial()).toBe(false);
    expect(ads.canShowRewarded()).toBe(false);
    ads.showBanner();
    expect(state.banners).toHaveLength(0);
    expect(ads.isBannerShowing).toBe(false);
    expect(await ads.showInterstitial()).toBe(false);
    expect(await ads.showRewarded()).toBe(false);
  });

  it('缺少 wx 或 API 时不会抛错', async () => {
    const ads = new WechatAds(undefined, FULL);
    expect(ads.canShowInterstitial()).toBe(false);
    expect(ads.canShowRewarded()).toBe(false);
    ads.showBanner();
    ads.hideBanner();
    expect(ads.getBannerRect()).toBeNull();
    expect(await ads.showInterstitial()).toBe(false);
    expect(await ads.showRewarded()).toBe(false);
    expect(() => ads.destroy()).not.toThrow();
  });

  it('banner：底部居中创建、show/hide 幂等、onResize 更新避让矩形', () => {
    const { wxLike, state } = makeWx();
    const ads = new WechatAds(wxLike, FULL);
    const onChange = vi.fn();
    ads.onBannerChange = onChange;

    ads.showBanner();
    ads.showBanner();
    expect(state.banners).toHaveLength(1);
    const banner = state.banners[0];
    expect(banner.opts.adUnitId).toBe('banner-id');
    expect(banner.opts.style.width).toBe(320);
    expect(banner.opts.style.left).toBe((390 - 320) / 2);
    expect(ads.isBannerShowing).toBe(true);
    expect(banner.shown).toBe(1);
    expect(onChange).toHaveBeenCalled();

    banner.listeners.resize?.({ width: 300, height: 120 });
    const rect = ads.getBannerRect();
    expect(rect).toEqual({ left: 45, top: 724, right: 345, bottom: 844, width: 300, height: 120 });
    expect(banner.style.top).toBe(724);
    expect(banner.style.left).toBe(45);

    ads.hideBanner();
    expect(banner.hidden).toBe(1);
    expect(ads.isBannerShowing).toBe(false);
    expect(ads.getBannerRect()).toBeNull();
    ads.hideBanner();
    expect(banner.hidden).toBe(1);

    ads.showBanner();
    expect(banner.shown).toBe(2);
  });

  it('banner：show 失败或 onError 时自动隐藏并清空避让矩形', async () => {
    const { wxLike, state } = makeWx();
    const ads = new WechatAds(wxLike, FULL);
    ads.showBanner();
    state.banners[0].showImpl = () => Promise.reject(new Error('no fill'));
    ads.hideBanner();
    ads.showBanner();
    await Promise.resolve();
    await Promise.resolve();
    expect(ads.isBannerShowing).toBe(false);
    expect(ads.getBannerRect()).toBeNull();

    ads.showBanner();
    state.banners[0].listeners.error?.({ errCode: 1004 });
    expect(ads.isBannerShowing).toBe(false);
  });

  it('插屏：show 成功返回 true；失败后 load 再 show；仍失败返回 false', async () => {
    const { wxLike, state } = makeWx();
    const ads = new WechatAds(wxLike, FULL);
    expect(await ads.showInterstitial()).toBe(true);
    expect(state.interstitials).toHaveLength(1);
    expect(state.interstitials[0].opts.adUnitId).toBe('inter-id');

    let failFirst = true;
    state.interstitials[0].showImpl = () => {
      if (failFirst) {
        failFirst = false;
        return Promise.reject(new Error('not loaded'));
      }
      return Promise.resolve();
    };
    expect(await ads.showInterstitial()).toBe(true);
    expect(state.interstitials[0].loadCalls).toBe(1);
    expect(state.interstitials[0].showCalls).toBe(3);

    state.interstitials[0].showImpl = () => Promise.reject(new Error('no fill'));
    expect(await ads.showInterstitial()).toBe(false);
  });

  it('激励视频：仅 isEnded === true 才返回 true', async () => {
    const { wxLike, state } = makeWx();
    const ads = new WechatAds(wxLike, FULL);
    const p1 = ads.showRewarded();
    expect(state.rewardeds[0].opts.adUnitId).toBe('reward-id');
    expect(state.rewardeds[0].shown).toBe(1);
    state.rewardeds[0].listeners.close?.({ isEnded: true });
    expect(await p1).toBe(true);

    const p2 = ads.showRewarded();
    state.rewardeds[0].listeners.close?.({ isEnded: false });
    expect(await p2).toBe(false);

    const p3 = ads.showRewarded();
    state.rewardeds[0].listeners.close?.({});
    expect(await p3).toBe(false);

    const p4 = ads.showRewarded();
    state.rewardeds[0].listeners.error?.({ errCode: 1004 });
    expect(await p4).toBe(false);
  });

  it('激励视频：show 失败后 load 重试；仍失败返回 false；并发调用被拒绝', async () => {
    const { wxLike, state } = makeWx();
    const ads = new WechatAds(wxLike, FULL);
    const p1 = ads.showRewarded();
    expect(await ads.showRewarded()).toBe(false); // 已有请求进行中
    state.rewardeds[0].showImpl = () => Promise.reject(new Error('fail'));
    // 第一次 show 仍是 resolved，需要关闭它
    state.rewardeds[0].listeners.close?.({ isEnded: true });
    expect(await p1).toBe(true);

    let retry = true;
    state.rewardeds[0].showImpl = () => {
      if (retry) {
        retry = false;
        return Promise.reject(new Error('not loaded'));
      }
      return Promise.resolve();
    };
    const p2 = ads.showRewarded();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(state.rewardeds[0].loaded).toBe(1);
    state.rewardeds[0].listeners.close?.({ isEnded: true });
    expect(await p2).toBe(true);

    state.rewardeds[0].showImpl = () => Promise.reject(new Error('no fill'));
    expect(await ads.showRewarded()).toBe(false);
  });

  it('插屏频率策略复用主项目：每 2 局一次且间隔 ≥ 30 秒', () => {
    expect(INTERSTITIAL_EVERY_ROUNDS).toBe(2);
    expect(shouldRequestInterstitial({ roundsCompleted: 1, lastShownAt: null, now: 1000 })).toBe(false);
    expect(shouldRequestInterstitial({ roundsCompleted: 2, lastShownAt: null, now: 1000 })).toBe(true);
    expect(shouldRequestInterstitial({ roundsCompleted: 4, lastShownAt: 1000, now: 15_000 })).toBe(false);
    expect(shouldRequestInterstitial({ roundsCompleted: 4, lastShownAt: 1000, now: 31_001 })).toBe(true);
    expect(shouldRequestInterstitial({ roundsCompleted: 3, lastShownAt: null, now: 31_001 })).toBe(false);
  });
});
