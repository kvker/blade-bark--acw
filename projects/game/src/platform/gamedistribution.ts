/**
 * GameDistribution HTML5 SDK 的最小安全封装。
 * index.html <head> 中注入 window.GD_OPTIONS（gameId + onEvent）并加载
 * https://html5.api.gamedistribution.com/main.min.js（id="gamedistribution-jssdk"，只加载一次）。
 * 注入的 onEvent 把 SDK 事件转发为 window 上的 `gd-sdk-event` CustomEvent：
 * - SDK_GAME_PAUSE：暂停/静音；SDK_GAME_START：恢复（35s 兜底恢复，避免永久冻结）；
 * - SDK_REWARDED_WATCH_COMPLETE：完整观看激励视频，才允许发奖；
 * - SDK_GDPR_*：本游戏无第三方追踪，忽略。
 * 广告只能在用户手势中调用 gdsdk.showAd()（插屏）/ gdsdk.showAd('rewarded')（激励）；
 * 无 SDK、广告拦截、无填充或异常时静默降级，不阻塞游戏。
 */

export type GdAdType = 'interstitial' | 'rewarded';

export interface GdAdHooks {
  onBeforeAd?: () => void;
  onAfterAd?: () => void;
}

interface GdSdk {
  showAd?: (type?: GdAdType) => Promise<unknown> | void;
  preloadAd?: (type?: GdAdType) => Promise<unknown> | void;
}

interface GdEvent {
  name?: string;
}

const INTERSTITIAL_TIMEOUT_MS = 60_000;
const REWARDED_TIMEOUT_MS = 90_000;
const REWARDED_GRACE_MS = 150;

let ready = false;
let pausedByAd = false;
let pauseGuardTimer = 0;
let currentHooks: GdAdHooks = {};
let listenerAttached = false;
let initPromise: Promise<boolean> | null = null;
let initResolve: ((ok: boolean) => void) | null = null;

let rewardedWatched = false;
let pendingRewarded: {
  resolve: (ok: boolean) => void;
  timer: number;
  graceTimer: number;
  hasPromise: boolean;
} | null = null;

function gdSdk(): GdSdk | undefined {
  return (window as unknown as { gdsdk?: GdSdk }).gdsdk;
}

function hasShowAd(): boolean {
  return typeof gdSdk()?.showAd === 'function';
}

/** SDK 已就绪且 showAd 可用。 */
export function hasGdSdk(): boolean {
  return ready && hasShowAd();
}

/** 当前环境是否可能展示 GameDistribution 插屏（pre-roll / mid-roll）。 */
export function canShowGdInterstitial(): boolean {
  return hasGdSdk();
}

/** 当前环境是否可能展示 GameDistribution 激励视频（失败复活）。 */
export function canShowGdRewarded(): boolean {
  return hasGdSdk();
}

/** 由平台适配层注册全局广告钩子，确保宿主主动派发的 SDK_GAME_PAUSE 也能暂停/静音。 */
export function setGdAdHooks(hooks: GdAdHooks): void {
  currentHooks = hooks;
}

function finishPause(): void {
  if (!pausedByAd) return;
  pausedByAd = false;
  if (pauseGuardTimer) {
    window.clearTimeout(pauseGuardTimer);
    pauseGuardTimer = 0;
  }
  try {
    currentHooks.onAfterAd?.();
  } catch {
    /* ignore */
  }
}

function settleRewarded(ok: boolean): void {
  const p = pendingRewarded;
  if (!p) return;
  pendingRewarded = null;
  window.clearTimeout(p.timer);
  if (p.graceTimer) window.clearTimeout(p.graceTimer);
  p.resolve(ok);
}

function onGdEvent(event: Event): void {
  const detail = (event as CustomEvent<GdEvent>).detail;
  const name = detail?.name;
  if (name === 'SDK_READY') {
    ready = true;
    const resolve = initResolve;
    initResolve = null;
    try {
      resolve?.(true);
    } catch {
      /* ignore */
    }
    return;
  }
  if (name === 'SDK_REWARDED_WATCH_COMPLETE') {
    rewardedWatched = true;
    return;
  }
  if (name === 'SDK_GAME_PAUSE') {
    if (!pausedByAd) {
      pausedByAd = true;
      try {
        currentHooks.onBeforeAd?.();
      } catch {
        /* ignore */
      }
    }
    // 兜底：若 SDK_GAME_START 丢失，最长 35 秒后恢复，避免游戏永久冻结
    if (pauseGuardTimer) window.clearTimeout(pauseGuardTimer);
    pauseGuardTimer = window.setTimeout(() => finishPause(), 35_000);
    return;
  }
  if (name === 'SDK_GAME_START') {
    finishPause();
    // 旧版 showAd 可能不返回 Promise：以 SDK_GAME_START 作为激励流程结束兜底
    if (pendingRewarded && !pendingRewarded.hasPromise) {
      settleRewarded(rewardedWatched);
    }
  }
}

function ensureListener(): void {
  if (listenerAttached) return;
  listenerAttached = true;
  window.addEventListener('gd-sdk-event', onGdEvent);
}

/**
 * 等待 GameDistribution SDK 就绪。
 * 若脚本在模块启动前已同步加载完成（gdsdk.showAd 存在）直接视为就绪；
 * 否则等待 GD_OPTIONS.onEvent 转发的 SDK_READY；SDK 被拦截时由调用方超时后继续。
 */
export function initGdSdk(): Promise<boolean> {
  ensureListener();
  if (ready) return Promise.resolve(true);
  if (hasShowAd()) {
    ready = true;
    return Promise.resolve(true);
  }
  if (!initPromise) {
    initPromise = new Promise<boolean>((resolve) => {
      initResolve = resolve;
    });
  }
  return initPromise;
}

/**
 * 请求一次 GameDistribution 插屏（pre-roll / mid-roll），只能在用户手势里调用。
 * 等待 showAd() 返回的 Promise 结算（60s 兜底），失败/无填充/异常返回 false；
 * 暂停与恢复由 SDK_GAME_PAUSE / SDK_GAME_START 事件驱动（60s 内未结算也会恢复）。
 */
export function showGdInterstitial(): Promise<boolean> {
  if (!hasGdSdk()) return Promise.resolve(false);
  const sdk = gdSdk()!;
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean): void => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(ok);
    };
    const timer = window.setTimeout(() => finish(false), INTERSTITIAL_TIMEOUT_MS);
    try {
      const ret = sdk.showAd!();
      if (ret && typeof (ret as Promise<unknown>).then === 'function') {
        (ret as Promise<unknown>).then(
          () => finish(true),
          () => finish(false),
        );
      } else {
        finish(true);
      }
    } catch {
      finish(false);
    }
  });
}

/**
 * 请求一次 GameDistribution 激励视频，只能在用户手势里调用。
 * 只有收到 SDK_REWARDED_WATCH_COMPLETE（完整观看）才返回 true；
 * 中途关闭、无填充、Promise reject 或 90s 超时返回 false，不阻塞游戏。
 */
export function showGdRewarded(): Promise<boolean> {
  if (!hasGdSdk()) return Promise.resolve(false);
  if (pendingRewarded) return Promise.resolve(false);
  const sdk = gdSdk()!;
  rewardedWatched = false;
  return new Promise<boolean>((resolve) => {
    const entry = {
      resolve,
      timer: window.setTimeout(() => settleRewarded(rewardedWatched), REWARDED_TIMEOUT_MS),
      graceTimer: 0,
      hasPromise: false,
    };
    pendingRewarded = entry;
    let ret: Promise<unknown> | void;
    try {
      ret = sdk.showAd!('rewarded');
    } catch {
      settleRewarded(false);
      return;
    }
    if (ret && typeof (ret as Promise<unknown>).then === 'function') {
      entry.hasPromise = true;
      (ret as Promise<unknown>).then(
        () => {
          if (pendingRewarded !== entry) return;
          // 个别环境 SDK_REWARDED_WATCH_COMPLETE 可能晚于 Promise 一个微任务，留短暂余量后再结算
          entry.graceTimer = window.setTimeout(() => settleRewarded(rewardedWatched), REWARDED_GRACE_MS);
        },
        () => settleRewarded(false),
      );
    }
  });
}

export function resetGdSdkForTests(): void {
  if (pauseGuardTimer) {
    window.clearTimeout(pauseGuardTimer);
    pauseGuardTimer = 0;
  }
  if (pendingRewarded) {
    window.clearTimeout(pendingRewarded.timer);
    if (pendingRewarded.graceTimer) window.clearTimeout(pendingRewarded.graceTimer);
  }
  pendingRewarded = null;
  ready = false;
  pausedByAd = false;
  currentHooks = {};
  listenerAttached = false;
  initPromise = null;
  initResolve = null;
  rewardedWatched = false;
}
