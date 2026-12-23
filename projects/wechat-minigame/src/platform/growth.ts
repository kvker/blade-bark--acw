/**
 * 微信小游戏免费增长小能力（1.0.5，任务 #39）：
 * - 评价与推荐（朋友推荐组件）：wx.createPageManager + 官方 openlink 常量，结算高光时刻（胜利 / 新纪录）拉起；
 * - 游戏更新提醒（长期订阅）：wx.requestSubscribeSystemMessage({ msgTypeList: ['SYS_MSG_TYPE_WHATS_NEW'] })，
 *   基础库 ≥ 2.32.1 才支持该 msgType；订阅一次长期有效，平台在版本生效后自动下发服务通知；
 * - 游戏圈入口：wx.createPageManager + 后台「游戏圈基础设置」里拿到的 openlink（未配置时不显示入口）。
 *
 * 全部免费、无需服务端；任何宿主能力缺失 / 调用失败都静默降级，不影响主流程。
 */

/** 官方文档「评价与推荐」里给出的推荐组件 openlink 常量（直接复制即可）。 */
export const RECOMMEND_OPENLINK = 'TWFRCqV5WeM2AkMXhKwJ03MhfPOieJfAsvXKUbWvQFQtLyyA5etMPabBehga950uzfZcH3Vi3QeEh41xRGEVFw';

/** 游戏更新提醒的系统订阅消息类型。 */
export const WHATS_NEW_MSG_TYPE = 'SYS_MSG_TYPE_WHATS_NEW';

/** SYS_MSG_TYPE_WHATS_NEW 从基础库 v2.32.1 开始支持（低版本调用会报错）。 */
export const MIN_SDK_FOR_WHATS_NEW = '2.32.1';

/** 结算卡片出现后延迟多久再拉起推荐组件（等淡入结束，避免和结算动画/广告打架）。 */
export const RECOMMEND_SHOW_DELAY_SEC = 0.55;

export type UpdateReminderResult = 'accept' | 'reject' | 'ban' | 'unsupported' | 'error';

/** 比较形如 "3.8.6" / "2.32.1" 的基础库版本号：a > b → 1，a < b → -1，相等 → 0。 */
export function compareSdkVersion(a: string, b: string): number {
  const pa = String(a || '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da !== db) return da > db ? 1 : -1;
  }
  return 0;
}

/** 读取宿主基础库版本（优先 wx.getAppBaseInfo，其次 wx.getSystemInfoSync）。 */
export function readSdkVersion(wxLike: any): string {
  try {
    const info = typeof wxLike?.getAppBaseInfo === 'function' ? wxLike.getAppBaseInfo() : null;
    if (info && typeof info.SDKVersion === 'string' && info.SDKVersion) return info.SDKVersion;
  } catch {
    /* ignore */
  }
  try {
    const info = typeof wxLike?.getSystemInfoSync === 'function' ? wxLike.getSystemInfoSync() : null;
    if (info && typeof info.SDKVersion === 'string' && info.SDKVersion) return info.SDKVersion;
  } catch {
    /* ignore */
  }
  return '';
}

/** 游戏更新提醒是否可用：宿主有 requestSubscribeSystemMessage 且基础库 ≥ 2.32.1。 */
export function supportsUpdateReminder(wxLike: any): boolean {
  if (!wxLike || typeof wxLike.requestSubscribeSystemMessage !== 'function') return false;
  return compareSdkVersion(readSdkVersion(wxLike), MIN_SDK_FOR_WHATS_NEW) >= 0;
}

/** 读取「游戏更新提醒」是否已订阅（wx.getSetting → subscriptionsSetting.itemSettings.SYS_MSG_TYPE_WHATS_NEW === 'accept'）。 */
export function readUpdateReminderAccepted(wxLike: any): Promise<boolean> {
  return new Promise((resolve) => {
    if (!wxLike || typeof wxLike.getSetting !== 'function') {
      resolve(false);
      return;
    }
    try {
      const maybe = wxLike.getSetting({
        success: (res: any) => {
          const item = res?.subscriptionsSetting?.itemSettings;
          resolve(item?.[WHATS_NEW_MSG_TYPE] === 'accept');
        },
        fail: () => resolve(false),
      });
      // 宿主只实现 Promise 风格时兜底
      if (maybe && typeof maybe.then === 'function') {
        maybe.then(
          (res: any) => resolve(res?.subscriptionsSetting?.itemSettings?.[WHATS_NEW_MSG_TYPE] === 'accept'),
          () => resolve(false),
        );
      }
    } catch {
      resolve(false);
    }
  });
}

/**
 * 请求订阅「游戏更新提醒」（长期订阅，只需订阅一次）。
 * 必须在用户点击行为里调用（微信限制）。返回 'accept' | 'reject' | 'ban' | 'unsupported' | 'error'。
 */
export function requestUpdateReminder(wxLike: any): Promise<UpdateReminderResult> {
  return new Promise((resolve) => {
    if (!supportsUpdateReminder(wxLike)) {
      resolve('unsupported');
      return;
    }
    try {
      const maybe = wxLike.requestSubscribeSystemMessage({
        msgTypeList: [WHATS_NEW_MSG_TYPE],
        success: (res: any) => {
          const state = res?.[WHATS_NEW_MSG_TYPE];
          resolve(state === 'accept' || state === 'reject' || state === 'ban' ? state : 'error');
        },
        fail: () => resolve('error'),
      });
      if (maybe && typeof maybe.then === 'function') {
        maybe.then(
          (res: any) => {
            const state = res?.[WHATS_NEW_MSG_TYPE];
            resolve(state === 'accept' || state === 'reject' || state === 'ban' ? state : 'error');
          },
          () => resolve('error'),
        );
      }
    } catch {
      resolve('error');
    }
  });
}

/** 轻量 toast（失败静默）。 */
export function showToast(wxLike: any, title: string): void {
  try {
    wxLike?.showToast?.({ title, icon: 'none', duration: 1600 });
  } catch {
    /* ignore */
  }
}

/**
 * PageManager 封装（推荐组件 / 游戏圈入口共用）：wx.createPageManager() + openlink。
 * - preload(): 提前 load 组件数据（可失败，show 时还会再试）；
 * - show(): 拉起组件（未加载时先 load；失败静默返回 false）；
 * - destroy 回调里的 res.isRecommended 记录在 lastResult（基础库 3.8.6+ 才返回该字段，低版本为 undefined，不影响）。
 */
export class PageLinkController {
  private manager: any = null;
  private loading: Promise<boolean> | null = null;
  private loaded = false;
  private bound = false;
  /** 最近一次 destroy 回调参数（推荐组件：{ isRecommended?: boolean }）。 */
  lastResult: any = null;
  /** show() 成功调用次数（诊断 / e2e 用）。 */
  shows = 0;
  /** preload() 成功次数（诊断 / e2e 用）。 */
  loads = 0;

  constructor(
    private readonly wxLike: any,
    public readonly openlink: string,
  ) {}

  /** 宿主是否支持（createPageManager 存在且配置了 openlink）。 */
  get supported(): boolean {
    return !!this.wxLike && typeof this.wxLike.createPageManager === 'function' && !!this.openlink;
  }

  private ensureManager(): any {
    if (this.manager) return this.manager;
    if (!this.supported) return null;
    try {
      this.manager = this.wxLike.createPageManager();
    } catch {
      this.manager = null;
      return null;
    }
    if (this.manager && !this.bound) {
      this.bound = true;
      try {
        this.manager.on?.('destroy', (res: any) => {
          this.lastResult = res ?? null;
        });
      } catch {
        /* 基础库 < 3.8.6 可能不支持 on / destroy 回调 */
      }
      try {
        this.manager.on?.('error', () => {
          /* 组件错误静默 */
        });
      } catch {
        /* ignore */
      }
    }
    return this.manager;
  }

  /** 预加载组件数据（幂等；失败返回 false，不抛错）。 */
  preload(): Promise<boolean> {
    if (!this.supported) return Promise.resolve(false);
    if (this.loaded) return Promise.resolve(true);
    if (this.loading) return this.loading;
    const manager = this.ensureManager();
    if (!manager) return Promise.resolve(false);
    const run = (async (): Promise<boolean> => {
      try {
        if (typeof manager.load === 'function') await manager.load({ openlink: this.openlink });
        this.loaded = true;
        this.loads += 1;
        return true;
      } catch {
        return false;
      } finally {
        this.loading = null;
      }
    })();
    this.loading = run;
    return run;
  }

  /** 拉起组件页面（未预加载时先加载；失败静默返回 false）。 */
  async show(): Promise<boolean> {
    if (!this.supported) return false;
    const manager = this.ensureManager();
    if (!manager) return false;
    try {
      if (!this.loaded) await this.preload();
      if (typeof manager.show !== 'function') return false;
      await manager.show({ openlink: this.openlink });
      this.shows += 1;
      return true;
    } catch {
      return false;
    }
  }

  destroy(): void {
    try {
      this.manager?.destroy?.();
    } catch {
      /* ignore */
    }
    this.manager = null;
    this.bound = false;
    this.loaded = false;
    this.loading = null;
  }
}
