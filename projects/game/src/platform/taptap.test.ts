import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  canShowTapTapRewarded,
  parseTapAdErrorCode,
  resetTapTapAdForTests,
  showTapTapRewardedVideo,
} from './taptap';

interface MockAd {
  show: ReturnType<typeof vi.fn>;
  load: ReturnType<typeof vi.fn>;
  onClose: (cb: (res: { isEnded?: boolean }) => void) => void;
  onError: (cb: (err: { errCode?: number | string; errno?: number | string; errMsg?: string }) => void) => void;
}

function installTap(options: { failFirstShow?: boolean; failLoad?: boolean; errorOnError?: boolean } = {}) {
  let closeCb: ((res: { isEnded?: boolean }) => void) | null = null;
  let errorCb: ((err: { errCode?: number | string; errno?: number | string; errMsg?: string }) => void) | null = null;
  let showCalls = 0;
  const created: Array<Record<string, unknown>> = [];
  const ad: MockAd = {
    show: vi.fn(async () => {
      showCalls += 1;
      if (options.failFirstShow && showCalls === 1) throw { errno: '2004', errMsg: 'not loaded' };
    }),
    load: vi.fn(async () => {
      if (options.failLoad) throw { errCode: '1004', errMsg: 'no fill' };
    }),
    onClose: (cb) => {
      closeCb = cb;
    },
    onError: (cb) => {
      errorCb = cb;
    },
  };
  const tap = {
    login: () => {},
    createRewardedVideoAd: vi.fn((opts: Record<string, unknown>) => {
      created.push(opts);
      return ad;
    }),
  };
  vi.stubGlobal('window', {
    tap,
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
  });
  return {
    ad,
    created,
    tap,
    close: (isEnded: boolean) => closeCb?.({ isEnded }),
    fireError: (err: { errCode?: number | string; errno?: number | string; errMsg?: string }) => errorCb?.(err),
  };
}

afterEach(() => {
  resetTapTapAdForTests();
  vi.unstubAllGlobals();
});

describe('taptap 激励视频封装', () => {
  it('错误码兼容 Android/PC 数字与 iOS 字符串字段', () => {
    expect(parseTapAdErrorCode({ errCode: 1004 })).toBe(1004);
    expect(parseTapAdErrorCode({ errCode: '2004' })).toBe(2004);
    expect(parseTapAdErrorCode({ errno: '1006' })).toBe(1006);
    expect(parseTapAdErrorCode({})).toBe(0);
    expect(parseTapAdErrorCode(null)).toBe(0);
  });

  it('非 TapTap 宿主不创建广告并直接返回 false', async () => {
    vi.stubGlobal('window', {});
    expect(canShowTapTapRewarded()).toBe(false);
    expect(await showTapTapRewardedVideo()).toBe(false);
  });

  it('H5 不传 adUnitId、按横屏方向创建单例；只有 isEnded === true 才发奖', async () => {
    const env = installTap();
    expect(canShowTapTapRewarded()).toBe(true);

    const first = showTapTapRewardedVideo();
    expect(env.created[0]).toEqual({ orientation: 'landscape' });
    expect('adUnitId' in env.created[0]).toBe(false);
    env.close(false);
    expect(await first).toBe(false);

    const second = showTapTapRewardedVideo();
    expect(env.created).toHaveLength(1);
    env.close(true);
    expect(await second).toBe(true);
  });

  it('首次 show 失败时 load 后重试一次；load 失败按未发奖结束', async () => {
    const retryEnv = installTap({ failFirstShow: true });
    const retry = showTapTapRewardedVideo();
    await vi.waitFor(() => expect(retryEnv.ad.load).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(retryEnv.ad.show).toHaveBeenCalledTimes(2));
    retryEnv.close(true);
    expect(await retry).toBe(true);

    resetTapTapAdForTests();
    const failEnv = installTap({ failFirstShow: true, failLoad: true });
    expect(await showTapTapRewardedVideo()).toBe(false);
    expect(failEnv.ad.load).toHaveBeenCalledTimes(1);
  });

  it('广告报错时按未发奖结束，不阻塞后续请求', async () => {
    const env = installTap();
    const p = showTapTapRewardedVideo();
    env.fireError({ errCode: '1004', errMsg: '无合适广告填充' });
    expect(await p).toBe(false);

    const next = showTapTapRewardedVideo();
    env.close(true);
    expect(await next).toBe(true);
  });
});
