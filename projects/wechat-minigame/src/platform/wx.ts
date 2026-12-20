/**
 * 微信小游戏宿主适配（纯平台封装，不依赖 Three/UI）：
 * 安全区 + 胶囊避让快照、720×1560 设计坐标换算、触摸绑定、生命周期、震动。
 */
import type { Viewport } from './env';

export const DESIGN_W = 720;
export const DESIGN_H = 1560;

export interface RawRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface DesignRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface SafeSnapshot {
  windowWidth: number;
  windowHeight: number;
  pixelRatio: number;
  safeArea: RawRect | null;
  avoidAreas: RawRect[];
}

export interface SafeLayout {
  /** 设计坐标系下的安全区 */
  safe: DesignRect;
  /** 设计坐标系下需要额外避让的矩形（胶囊按钮 / banner 广告等） */
  avoid: DesignRect[];
  hasSnapshot: boolean;
  rawKey: string;
}

/** 无宿主快照时的保守留边（720×1560 设计坐标系） */
export const SAFE_FALLBACK: DesignRect = {
  left: 44,
  top: 150,
  right: 676,
  bottom: 1520,
  width: 632,
  height: 1370,
};

function normalizeRect(raw: any): RawRect | null {
  if (!raw || typeof raw !== 'object') return null;
  const { left, top, right, bottom } = raw;
  if (![left, top, right, bottom].every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  if (right <= left || bottom <= top) return null;
  return { left, top, right, bottom };
}

function readWindowInfo(wxLike: any): any {
  try {
    if (wxLike && typeof wxLike.getWindowInfo === 'function') return wxLike.getWindowInfo();
    if (wxLike && typeof wxLike.getSystemInfoSync === 'function') return wxLike.getSystemInfoSync();
  } catch {
    /* ignore */
  }
  return null;
}

/**
 * 读取当前宿主安全区快照：
 * - safeArea 顶部再避开右上胶囊按钮（微信小游戏右上角 ... / 关闭按钮）；
 * - avoidAreas 收录胶囊按钮矩形与调用方传入的额外避让矩形（如 banner 广告）。
 */
export function getSafeSnapshot(wxLike: any, extraAvoid?: RawRect | null): SafeSnapshot {
  const info = readWindowInfo(wxLike);
  const windowWidth = Math.max(1, Number(info?.windowWidth ?? info?.screenWidth ?? 375));
  const windowHeight = Math.max(1, Number(info?.windowHeight ?? info?.screenHeight ?? 667));
  const pixelRatio = Math.max(1, Number(info?.pixelRatio ?? 1));
  let safeArea = normalizeRect(info?.safeArea);

  const avoid: RawRect[] = [];
  let capsule: RawRect | null = null;
  try {
    if (wxLike && typeof wxLike.getMenuButtonBoundingClientRect === 'function') {
      capsule = normalizeRect(wxLike.getMenuButtonBoundingClientRect());
    }
  } catch {
    capsule = null;
  }
  if (capsule) {
    const pad = 4;
    avoid.push({
      left: Math.max(0, capsule.left - pad),
      top: Math.max(0, capsule.top - pad),
      right: Math.min(windowWidth, capsule.right + pad),
      bottom: Math.min(windowHeight, capsule.bottom + pad),
    });
  }

  if (!safeArea) {
    const statusBar = Number(info?.statusBarHeight ?? 20) || 20;
    safeArea = { left: 0, top: statusBar, right: windowWidth, bottom: windowHeight };
  }

  // 安全区顶部避开胶囊按钮底部（右上角区域不放大标题/按钮）
  let safeTop = safeArea.top;
  if (capsule) safeTop = Math.max(safeTop, capsule.bottom + 6);
  // 左右及底部保留合理内边距会由 computeLayout 用设计坐标计算
  safeArea = {
    left: Math.max(0, safeArea.left),
    top: Math.min(safeTop, windowHeight - 120),
    right: Math.min(windowWidth, safeArea.right),
    bottom: Math.min(windowHeight, safeArea.bottom),
  };

  const extra = normalizeRect(extraAvoid);
  if (extra) avoid.push(extra);

  return { windowWidth, windowHeight, pixelRatio, safeArea, avoidAreas: avoid };
}

function rawRectToDesign(raw: RawRect, windowWidth: number, windowHeight: number): DesignRect | null {
  const w = Math.max(1, windowWidth);
  const h = Math.max(1, windowHeight);
  const left = (raw.left / w) * DESIGN_W;
  const top = (raw.top / h) * DESIGN_H;
  const right = (raw.right / w) * DESIGN_W;
  const bottom = (raw.bottom / h) * DESIGN_H;
  if (right <= left || bottom <= top) return null;
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

/** 原始窗口像素快照 → 720×1560 设计坐标安全区布局。 */
export function snapshotToSafeLayout(snapshot: SafeSnapshot | null): SafeLayout {
  const rawKey = snapshot ? JSON.stringify({ s: snapshot.safeArea, a: snapshot.avoidAreas }) : '';
  if (!snapshot || !snapshot.safeArea) {
    return { safe: { ...SAFE_FALLBACK }, avoid: [], hasSnapshot: false, rawKey };
  }
  const designSafe = rawRectToDesign(snapshot.safeArea, snapshot.windowWidth, snapshot.windowHeight);
  if (!designSafe || designSafe.width < 120 || designSafe.height < 240) {
    return { safe: { ...SAFE_FALLBACK }, avoid: [], hasSnapshot: false, rawKey };
  }
  // 左右留出 36 设计像素呼吸边距；底部留 12；顶部在快照里已避开胶囊按钮
  const padLeft = 36;
  const padRight = 36;
  const padTop = 4;
  const padBottom = 12;
  const left = designSafe.left + padLeft;
  const right = designSafe.right - padRight;
  const top = designSafe.top + padTop;
  const bottom = designSafe.bottom - padBottom;
  const safe: DesignRect =
    right - left >= 240 && bottom - top >= 240
      ? { left, top, right, bottom, width: right - left, height: bottom - top }
      : { ...SAFE_FALLBACK };
  const avoid: DesignRect[] = [];
  for (const raw of snapshot.avoidAreas) {
    const rect = rawRectToDesign(raw, snapshot.windowWidth, snapshot.windowHeight);
    if (rect) avoid.push(rect);
  }
  return { safe, avoid, hasSnapshot: true, rawKey };
}

// ------------------------------------------------------------ 触摸

export interface TouchSink {
  down(x: number, y: number, id: number): void;
  move?(x: number, y: number, id: number): void;
  up(x: number, y: number, id: number): void;
  cancel(id: number): void;
}

export function touchToDesign(touch: any, viewport: Viewport): { x: number; y: number } {
  const cx = Number(touch?.clientX ?? touch?.pageX ?? touch?.x ?? 0);
  const cy = Number(touch?.clientY ?? touch?.pageY ?? touch?.y ?? 0);
  const w = Math.max(1, viewport.width);
  const h = Math.max(1, viewport.height);
  return { x: (cx / w) * DESIGN_W, y: (cy / h) * DESIGN_H };
}

function changedTouches(event: any): any[] {
  if (!event) return [];
  if (Array.isArray(event.changedTouches) && event.changedTouches.length > 0) return event.changedTouches;
  if (event.changedTouches && typeof event.changedTouches.length === 'number') return Array.from(event.changedTouches);
  if (Array.isArray(event.touches)) return event.touches;
  return [];
}

function touchId(touch: any, fallback: number): number {
  const id = Number(touch?.identifier ?? touch?.id);
  return Number.isFinite(id) ? id : fallback;
}

/** 绑定 wx.onTouchStart/Move/End/Cancel，多点触控逐个转换到 720×1560 设计坐标。 */
export function bindTouches(wxLike: any, sink: TouchSink, getViewport: () => Viewport): void {
  if (!wxLike) return;
  try {
    wxLike.onTouchStart?.((event: any) => {
      const vp = getViewport();
      changedTouches(event).forEach((touch, i) => {
        const p = touchToDesign(touch, vp);
        sink.down(p.x, p.y, touchId(touch, i));
      });
    });
    wxLike.onTouchMove?.((event: any) => {
      if (!sink.move) return;
      const vp = getViewport();
      changedTouches(event).forEach((touch, i) => {
        const p = touchToDesign(touch, vp);
        sink.move!(p.x, p.y, touchId(touch, i));
      });
    });
    wxLike.onTouchEnd?.((event: any) => {
      const vp = getViewport();
      changedTouches(event).forEach((touch, i) => {
        const p = touchToDesign(touch, vp);
        sink.up(p.x, p.y, touchId(touch, i));
      });
    });
    wxLike.onTouchCancel?.((event: any) => {
      changedTouches(event).forEach((touch, i) => sink.cancel(touchId(touch, i)));
    });
  } catch {
    /* 宿主缺失触摸事件时忽略（游戏不可操作但不会崩溃） */
  }
}

// ------------------------------------------------------------ 生命周期 / 其他

export interface LifecycleHandlers {
  onHide(): void;
  onShow(): void;
  onResize(): void;
  onAudioInterruptionBegin(): void;
  onAudioInterruptionEnd(): void;
}

export function bindLifecycle(wxLike: any, handlers: LifecycleHandlers): void {
  if (!wxLike) return;
  try {
    wxLike.onHide?.(() => handlers.onHide());
    wxLike.onShow?.(() => handlers.onShow());
    wxLike.onWindowResize?.(() => handlers.onResize());
    wxLike.onAudioInterruptionBegin?.(() => handlers.onAudioInterruptionBegin());
    wxLike.onAudioInterruptionEnd?.(() => handlers.onAudioInterruptionEnd());
  } catch {
    /* ignore */
  }
}

export function vibrateShort(wxLike: any): void {
  try {
    if (wxLike && typeof wxLike.vibrateShort === 'function') wxLike.vibrateShort({ type: 'light' });
  } catch {
    /* ignore */
  }
}

export function getLaunchQuery(wxLike: any): Record<string, string> {
  try {
    const options = typeof wxLike?.getLaunchOptionsSync === 'function' ? wxLike.getLaunchOptionsSync() : null;
    const query = options?.query;
    if (query && typeof query === 'object') {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(query)) {
        if (typeof v === 'string') out[k] = v;
        else if (typeof v === 'number') out[k] = String(v);
      }
      return out;
    }
  } catch {
    /* ignore */
  }
  return {};
}

export function setKeepScreenOn(wxLike: any): void {
  try {
    if (wxLike && typeof wxLike.setKeepScreenOn === 'function') wxLike.setKeepScreenOn({ keepScreenOn: true });
  } catch {
    /* ignore */
  }
}
