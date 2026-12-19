/** 抖音小站宿主适配：封装全局 dy，提供安全区、生命周期、首屏 Ready、云存档与触感。 */
declare const dy: any;

export const DESIGN_W = 720;
export const DESIGN_H = 1560;

export interface DesignRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface SafeLayout {
  /** 设计坐标系下的安全区 */
  safe: DesignRect;
  /** 设计坐标系下需要额外避让的矩形 */
  avoid: DesignRect[];
  hasSnapshot: boolean;
  /** 最近一次原始快照，按键重排时避免无谓更新 */
  rawKey: string;
}

/** 无宿主快照时的保守留边（720×1560 设计坐标系） */
export const SAFE_FALLBACK: DesignRect = {
  left: 56,
  top: 196,
  right: 576,
  bottom: 1170,
  width: 520,
  height: 974,
};

function getDy(): any | null {
  const g = globalThis as unknown as { dy?: any };
  return g.dy ?? null;
}

export function hasDy(): boolean {
  return !!getDy();
}

export function createReadyCallback(): () => void {
  const d = getDy();
  if (d && typeof d.deferFeedReady === 'function') {
    try {
      const ready = d.deferFeedReady();
      if (typeof ready === 'function') return ready;
    } catch {
      /* 宿主异常时使用空回调，不影响游戏 */
    }
  }
  return () => {};
}

function rawRectToDesign(raw: any): DesignRect | null {
  if (!raw || typeof raw !== 'object') return null;
  const { left, top, right, bottom } = raw;
  if (![left, top, right, bottom].every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  if (right < left || bottom < top) return null;
  const w = Math.max(1, window.innerWidth || 1);
  const h = Math.max(1, window.innerHeight || 1);
  const l = (left / w) * DESIGN_W;
  const t = (top / h) * DESIGN_H;
  const r = (right / w) * DESIGN_W;
  const b = (bottom / h) * DESIGN_H;
  return { left: l, top: t, right: r, bottom: b, width: Math.max(0, r - l), height: Math.max(0, b - t) };
}

export function snapshotToSafeLayout(snapshot: any): SafeLayout {
  const rawKey = snapshot ? JSON.stringify({ s: snapshot.safeArea, a: snapshot.avoidAreas }) : '';
  if (!snapshot || !snapshot.safeArea) {
    const safe = { ...SAFE_FALLBACK };
    safe.width = safe.right - safe.left;
    safe.height = safe.bottom - safe.top;
    return { safe, avoid: [], hasSnapshot: false, rawKey };
  }
  const designSafe = rawRectToDesign(snapshot.safeArea);
  if (!designSafe || designSafe.width < 80 || designSafe.height < 120) {
    const safe = { ...SAFE_FALLBACK };
    safe.width = safe.right - safe.left;
    safe.height = safe.bottom - safe.top;
    return { safe, avoid: [], hasSnapshot: false, rawKey };
  }
  const avoid: DesignRect[] = [];
  if (Array.isArray(snapshot.avoidAreas)) {
    for (const raw of snapshot.avoidAreas) {
      const rect = rawRectToDesign(raw);
      if (rect && rect.width > 0 && rect.height > 0) avoid.push(rect);
    }
  }
  return { safe: designSafe, avoid, hasSnapshot: true, rawKey };
}

/** 订阅安全区变化；同步回调初值。返回取消订阅函数。 */
export function observeSafeArea(cb: (snapshot: any | null) => void): () => void {
  const d = getDy();
  if (d && typeof d.watchSafeArea === 'function') {
    try {
      let called = false;
      const sub = d.watchSafeArea((snapshot: any) => {
        called = true;
        cb(snapshot ?? null);
      });
      if (!called) cb(null);
      return () => {
        try {
          sub?.unsubscribe?.();
        } catch {
          /* ignore */
        }
      };
    } catch {
      /* fall through */
    }
  }
  if (d && typeof d.onSafeAreaChange === 'function') {
    const listener = (snapshot: any) => cb(snapshot ?? null);
    try {
      d.onSafeAreaChange(listener);
    } catch {
      /* ignore */
    }
    try {
      cb(typeof d.getSafeArea === 'function' ? d.getSafeArea() : null);
    } catch {
      cb(null);
    }
    return () => {
      try {
        d.offSafeAreaChange?.(listener);
      } catch {
        /* ignore */
      }
    };
  }
  cb(null);
  return () => {};
}

export function refreshSafeArea(): void {
  const d = getDy();
  try {
    d?.refreshSafeArea?.();
  } catch {
    /* ignore */
  }
}

export interface LifecycleState {
  type: 'init' | 'hide' | 'show' | 'scene';
  visible: boolean;
  scene: 'feed' | 'detail' | null;
  showOptions?: unknown;
}

export function onLifecycle(cb: (state: LifecycleState) => void): () => void {
  const d = getDy();
  if (d && typeof d.onLifecycleChange === 'function') {
    const handler = (state: LifecycleState) => cb(state);
    try {
      d.onLifecycleChange(handler);
      return () => {
        try {
          d.offLifecycleChange?.(handler);
        } catch {
          /* ignore */
        }
      };
    } catch {
      /* fall through */
    }
  }
  cb({ type: 'init', visible: document.hidden !== true, scene: 'feed' });
  return () => {};
}

export function vibrateShort(): void {
  const d = getDy();
  if (d && typeof d.vibrateShort === 'function') {
    try {
      d.vibrateShort({});
    } catch {
      /* ignore */
    }
  }
}
