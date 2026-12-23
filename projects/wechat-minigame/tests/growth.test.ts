import { describe, expect, it } from 'vitest';
import {
  MIN_SDK_FOR_WHATS_NEW,
  PageLinkController,
  RECOMMEND_OPENLINK,
  RECOMMEND_SHOW_DELAY_SEC,
  WHATS_NEW_MSG_TYPE,
  compareSdkVersion,
  readSdkVersion,
  readUpdateReminderAccepted,
  requestUpdateReminder,
  showToast,
  supportsUpdateReminder,
} from '../src/platform/growth';

describe('基础库版本判断（游戏更新提醒 ≥ 2.32.1）', () => {
  it('compareSdkVersion 逐段比较并补齐位数', () => {
    expect(compareSdkVersion('2.32.1', '2.32.1')).toBe(0);
    expect(compareSdkVersion('2.32.2', '2.32.1')).toBe(1);
    expect(compareSdkVersion('2.32.0', '2.32.1')).toBe(-1);
    expect(compareSdkVersion('3.9.0', '2.32.1')).toBe(1);
    expect(compareSdkVersion('2.9.4', '2.32.1')).toBe(-1);
    expect(compareSdkVersion('2.32', '2.32.0')).toBe(0);
    expect(compareSdkVersion('', '2.32.1')).toBe(-1);
    expect(compareSdkVersion('3.8.6', '2.32.1')).toBe(1);
  });

  it('readSdkVersion 优先 getAppBaseInfo，回退 getSystemInfoSync', () => {
    expect(readSdkVersion({ getAppBaseInfo: () => ({ SDKVersion: '3.8.6' }), getSystemInfoSync: () => ({ SDKVersion: '2.1.0' }) })).toBe('3.8.6');
    expect(readSdkVersion({ getSystemInfoSync: () => ({ SDKVersion: '2.31.0' }) })).toBe('2.31.0');
    expect(readSdkVersion({})).toBe('');
    expect(readSdkVersion(undefined)).toBe('');
  });

  it('supportsUpdateReminder：API 存在且基础库 ≥ 2.32.1 才可用', () => {
    const api = () => {};
    expect(supportsUpdateReminder({ requestSubscribeSystemMessage: api, getAppBaseInfo: () => ({ SDKVersion: '2.32.1' }) })).toBe(true);
    expect(supportsUpdateReminder({ requestSubscribeSystemMessage: api, getAppBaseInfo: () => ({ SDKVersion: '2.32.0' }) })).toBe(false);
    expect(supportsUpdateReminder({ getAppBaseInfo: () => ({ SDKVersion: '3.9.0' }) })).toBe(false);
    expect(supportsUpdateReminder(undefined)).toBe(false);
    expect(MIN_SDK_FOR_WHATS_NEW).toBe('2.32.1');
    expect(WHATS_NEW_MSG_TYPE).toBe('SYS_MSG_TYPE_WHATS_NEW');
  });
});

describe('游戏更新提醒（长期订阅）', () => {
  it('requestUpdateReminder 传入 SYS_MSG_TYPE_WHATS_NEW，accept 返回 accept', async () => {
    const calls: any[] = [];
    const wxLike = {
      getAppBaseInfo: () => ({ SDKVersion: '3.9.0' }),
      requestSubscribeSystemMessage: (opts: any) => {
        calls.push(opts);
        opts.success({ errMsg: 'requestSubscribeSystemMessage:ok', SYS_MSG_TYPE_WHATS_NEW: 'accept' });
      },
    };
    await expect(requestUpdateReminder(wxLike)).resolves.toBe('accept');
    expect(calls).toHaveLength(1);
    expect(calls[0].msgTypeList).toEqual(['SYS_MSG_TYPE_WHATS_NEW']);
  });

  it('用户拒绝 / 封禁 / 失败 / 不支持分别返回 reject / ban / error / unsupported', async () => {
    const make = (state: string | null) => ({
      getAppBaseInfo: () => ({ SDKVersion: '3.9.0' }),
      requestSubscribeSystemMessage: (opts: any) => {
        if (state === null) opts.fail({ errMsg: 'fail', errCode: 10005 });
        else opts.success({ errMsg: 'requestSubscribeSystemMessage:ok', SYS_MSG_TYPE_WHATS_NEW: state });
      },
    });
    await expect(requestUpdateReminder(make('reject'))).resolves.toBe('reject');
    await expect(requestUpdateReminder(make('ban'))).resolves.toBe('ban');
    await expect(requestUpdateReminder(make(null))).resolves.toBe('error');
    await expect(requestUpdateReminder({ requestSubscribeSystemMessage: () => {}, getAppBaseInfo: () => ({ SDKVersion: '2.30.0' }) })).resolves.toBe('unsupported');
    await expect(requestUpdateReminder(undefined)).resolves.toBe('unsupported');
  });

  it('readUpdateReminderAccepted 读取 getSetting 的 subscriptionsSetting.itemSettings', async () => {
    const make = (itemSettings: any) => ({
      getSetting: (opts: any) => opts.success({ subscriptionsSetting: { mainSwitch: true, itemSettings } }),
    });
    await expect(readUpdateReminderAccepted(make({ SYS_MSG_TYPE_WHATS_NEW: 'accept' }))).resolves.toBe(true);
    await expect(readUpdateReminderAccepted(make({ SYS_MSG_TYPE_WHATS_NEW: 'reject' }))).resolves.toBe(false);
    await expect(readUpdateReminderAccepted(make(undefined))).resolves.toBe(false);
    await expect(readUpdateReminderAccepted({})).resolves.toBe(false);
  });

  it('showToast 调用宿主 showToast，缺失时静默', () => {
    const calls: any[] = [];
    showToast({ showToast: (opts: any) => calls.push(opts) }, '已开启更新提醒');
    expect(calls[0]).toMatchObject({ title: '已开启更新提醒', icon: 'none' });
    expect(() => showToast({}, 'x')).not.toThrow();
    expect(() => showToast(undefined, 'x')).not.toThrow();
  });
});

describe('PageLinkController（朋友推荐组件 / 游戏圈入口共用）', () => {
  function fakePageManager() {
    const log: string[] = [];
    const listeners: Record<string, (res?: any) => void> = {};
    const manager = {
      log,
      listeners,
      load(opts: any) {
        log.push(`load:${opts?.openlink}`);
        return Promise.resolve();
      },
      show(opts: any) {
        log.push(`show:${opts?.openlink}`);
        return Promise.resolve();
      },
      destroy() {
        log.push('destroy');
      },
      on(ev: string, cb: (res?: any) => void) {
        listeners[ev] = cb;
      },
    };
    return manager;
  }

  it('官方推荐组件 openlink 常量与文档一致，延迟 0.55s', () => {
    expect(RECOMMEND_OPENLINK).toBe('TWFRCqV5WeM2AkMXhKwJ03MhfPOieJfAsvXKUbWvQFQtLyyA5etMPabBehga950uzfZcH3Vi3QeEh41xRGEVFw');
    expect(RECOMMEND_SHOW_DELAY_SEC).toBeCloseTo(0.55, 5);
  });

  it('无 createPageManager 或 openlink 为空时 supported=false 且所有调用安全返回', async () => {
    const noApi = new PageLinkController({}, RECOMMEND_OPENLINK);
    expect(noApi.supported).toBe(false);
    await expect(noApi.preload()).resolves.toBe(false);
    await expect(noApi.show()).resolves.toBe(false);
    const noLink = new PageLinkController({ createPageManager: () => fakePageManager() }, '');
    expect(noLink.supported).toBe(false);
    await expect(noLink.show()).resolves.toBe(false);
    expect(() => noLink.destroy()).not.toThrow();
  });

  it('preload → load(openlink)；show 在已加载后直接 show(openlink)；幂等', async () => {
    const manager = fakePageManager();
    let created = 0;
    const wxLike = {
      createPageManager: () => {
        created += 1;
        return manager;
      },
    };
    const ctrl = new PageLinkController(wxLike, RECOMMEND_OPENLINK);
    expect(ctrl.supported).toBe(true);
    await expect(ctrl.preload()).resolves.toBe(true);
    await expect(ctrl.preload()).resolves.toBe(true);
    expect(created).toBe(1);
    expect(manager.log).toEqual([`load:${RECOMMEND_OPENLINK}`]);
    await expect(ctrl.show()).resolves.toBe(true);
    expect(manager.log).toEqual([`load:${RECOMMEND_OPENLINK}`, `show:${RECOMMEND_OPENLINK}`]);
    expect(ctrl.shows).toBe(1);
    expect(ctrl.loads).toBe(1);
  });

  it('未预加载时 show 会先 load；load 失败仍尝试 show', async () => {
    const manager = fakePageManager();
    manager.load = (opts: any) => {
      manager.log.push(`load-fail:${opts?.openlink}`);
      return Promise.reject(new Error('network'));
    };
    const ctrl = new PageLinkController({ createPageManager: () => manager }, 'club-openlink');
    await expect(ctrl.show()).resolves.toBe(true);
    expect(manager.log).toEqual(['load-fail:club-openlink', 'show:club-openlink']);
    expect(ctrl.loads).toBe(0);
    expect(ctrl.shows).toBe(1);
  });

  it('show 抛错时静默返回 false；destroy 事件记录 lastResult.isRecommended（低版本无字段为 undefined）', async () => {
    const manager = fakePageManager();
    manager.show = () => Promise.reject(new Error('fail'));
    const ctrl = new PageLinkController({ createPageManager: () => manager }, RECOMMEND_OPENLINK);
    await expect(ctrl.show()).resolves.toBe(false);
    expect(ctrl.shows).toBe(0);
    manager.listeners.destroy?.({ isRecommended: true });
    expect(ctrl.lastResult).toEqual({ isRecommended: true });
    manager.listeners.destroy?.({});
    expect(ctrl.lastResult).toEqual({});
  });
});
