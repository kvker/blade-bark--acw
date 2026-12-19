import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  canShowGdInterstitial,
  canShowGdRewarded,
  initGdSdk,
  resetGdSdkForTests,
  setGdAdHooks,
  showGdInterstitial,
  showGdRewarded,
} from './gamedistribution';

type ShowBehavior = 'resolve' | 'reject' | 'manual' | 'none' | 'throw';

function installGd(initial?: { withSdk?: boolean }) {
  const listeners: Record<string, (ev: unknown) => void> = {};
  const calls: Array<string | undefined> = [];
  let behavior: ShowBehavior = 'resolve';
  let resolveShow: (() => void) | null = null;
  let rejectShow: (() => void) | null = null;
  const gdsdk = {
    showAd: vi.fn((type?: string) => {
      calls.push(type);
      if (behavior === 'throw') throw new Error('sdk error');
      if (behavior === 'none') return undefined;
      if (behavior === 'reject') return Promise.reject(new Error('no fill'));
      if (behavior === 'manual') {
        return new Promise<void>((resolve, reject) => {
          resolveShow = resolve;
          rejectShow = reject;
        });
      }
      return Promise.resolve();
    }),
  };
  const win: Record<string, unknown> = {
    addEventListener: (type: string, cb: (ev: unknown) => void) => {
      listeners[type] = cb;
    },
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
  };
  if (initial?.withSdk !== false) win.gdsdk = gdsdk;
  vi.stubGlobal('window', win);
  return {
    gdsdk,
    calls,
    win,
    emit: (name: string) => listeners['gd-sdk-event']?.({ detail: { name } }),
    setBehavior: (next: ShowBehavior) => {
      behavior = next;
    },
    resolveShow: () => resolveShow?.(),
    rejectShow: () => rejectShow?.(),
  };
}

afterEach(() => {
  resetGdSdkForTests();
  vi.unstubAllGlobals();
});

describe('gamedistribution SDK 封装', () => {
  it('无 gdsdk 时不展示广告并直接返回 false', async () => {
    installGd({ withSdk: false });
    expect(await showGdInterstitial()).toBe(false);
    expect(await showGdRewarded()).toBe(false);
    expect(canShowGdInterstitial()).toBe(false);
    expect(canShowGdRewarded()).toBe(false);
  });

  it('gdsdk 已就绪时 init 立即完成；SDK 晚加载时等待 SDK_READY', async () => {
    const early = installGd();
    await expect(initGdSdk()).resolves.toBe(true);
    expect(canShowGdInterstitial()).toBe(true);
    expect(canShowGdRewarded()).toBe(true);
    expect(early.gdsdk.showAd).not.toHaveBeenCalled();

    resetGdSdkForTests();
    const late = installGd({ withSdk: false });
    const pending = initGdSdk();
    expect(canShowGdInterstitial()).toBe(false);
    late.win.gdsdk = { showAd: vi.fn(async () => undefined) };
    late.emit('SDK_READY');
    await expect(pending).resolves.toBe(true);
    expect(canShowGdInterstitial()).toBe(true);
  });

  it('SDK_GAME_PAUSE 触发暂停钩子（只一次），SDK_GAME_START 恢复；GDPR 事件忽略', async () => {
    const env = installGd();
    await initGdSdk();
    const onBeforeAd = vi.fn();
    const onAfterAd = vi.fn();
    setGdAdHooks({ onBeforeAd, onAfterAd });
    env.emit('SDK_GDPR_TRACKING');
    env.emit('SDK_GDPR_TARGETING');
    env.emit('SDK_GAME_PAUSE');
    env.emit('SDK_GAME_PAUSE');
    expect(onBeforeAd).toHaveBeenCalledTimes(1);
    expect(onAfterAd).not.toHaveBeenCalled();
    env.emit('SDK_GAME_START');
    expect(onAfterAd).toHaveBeenCalledTimes(1);
    env.emit('SDK_GAME_START');
    expect(onAfterAd).toHaveBeenCalledTimes(1);
  });

  it('插屏不带类型调用 showAd()；Promise 结算成功返回 true，reject / throw 返回 false', async () => {
    const env = installGd();
    await initGdSdk();
    await expect(showGdInterstitial()).resolves.toBe(true);
    expect(env.calls).toEqual([undefined]);

    env.setBehavior('reject');
    await expect(showGdInterstitial()).resolves.toBe(false);
    env.setBehavior('throw');
    await expect(showGdInterstitial()).resolves.toBe(false);
  });

  it('激励视频只有收到 SDK_REWARDED_WATCH_COMPLETE 才发奖', async () => {
    const env = installGd();
    await initGdSdk();
    env.setBehavior('manual');
    const rewarded = showGdRewarded();
    expect(env.calls).toEqual(['rewarded']);
    env.emit('SDK_REWARDED_WATCH_COMPLETE');
    env.resolveShow();
    await expect(rewarded).resolves.toBe(true);
  });

  it('激励视频中途关闭（无 WATCH_COMPLETE）或 Promise reject 不发奖，且不阻塞后续请求', async () => {
    const env = installGd();
    await initGdSdk();
    env.setBehavior('manual');
    const skipped = showGdRewarded();
    env.resolveShow();
    await expect(skipped).resolves.toBe(false);

    env.setBehavior('reject');
    await expect(showGdRewarded()).resolves.toBe(false);

    // WATCH_COMPLETE 事件晚于 Promise resolve 到达（150ms 余量内）仍发奖
    env.setBehavior('manual');
    const lateEvent = showGdRewarded();
    env.resolveShow();
    env.emit('SDK_REWARDED_WATCH_COMPLETE');
    await expect(lateEvent).resolves.toBe(true);
  });

  it('旧版 SDK 不返回 Promise 时以 SDK_GAME_START 作为激励结束兜底', async () => {
    const env = installGd();
    await initGdSdk();
    env.setBehavior('none');
    const legacy = showGdRewarded();
    env.emit('SDK_REWARDED_WATCH_COMPLETE');
    env.emit('SDK_GAME_START');
    await expect(legacy).resolves.toBe(true);

    const legacySkipped = showGdRewarded();
    env.emit('SDK_GAME_START');
    await expect(legacySkipped).resolves.toBe(false);
  });

  it('showAd 同步抛错时激励返回 false', async () => {
    const env = installGd();
    await initGdSdk();
    env.setBehavior('throw');
    await expect(showGdRewarded()).resolves.toBe(false);
    expect(env.calls).toEqual(['rewarded']);
  });
});
