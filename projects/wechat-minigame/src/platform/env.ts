/**
 * 微信小游戏运行环境适配层（无 DOM）：
 * 在小游戏启动最早期向全局对象注入最小 window / document shim，并创建屏幕主画布。
 * 必须在 three / 渲染层 / UI 之前 import（main.ts 第一条 import）。浏览器 mock 环境下已有 DOM 时不覆盖。
 */

export interface Viewport {
  width: number;
  height: number;
  dpr: number;
}

export interface EnvInstall {
  mainCanvas: any;
  viewport: Viewport;
  applyViewport(v: Viewport): void;
}

export function getGlobal(): any {
  if (typeof GameGlobal !== 'undefined') return GameGlobal;
  if (typeof globalThis !== 'undefined') return globalThis;
  // eslint-disable-next-line no-new-func
  return Function('return this')();
}

/** 读取窗口宽高与像素比（微信 getWindowInfo 优先，回退 getSystemInfoSync）。 */
export function readViewport(wxLike: any): Viewport {
  let info: any = null;
  try {
    if (wxLike && typeof wxLike.getWindowInfo === 'function') info = wxLike.getWindowInfo();
    else if (wxLike && typeof wxLike.getSystemInfoSync === 'function') info = wxLike.getSystemInfoSync();
  } catch {
    info = null;
  }
  const width = Math.max(1, Number(info?.windowWidth ?? info?.screenWidth ?? 375));
  const height = Math.max(1, Number(info?.windowHeight ?? info?.screenHeight ?? 667));
  const dprRaw = Number(info?.pixelRatio ?? 1);
  const dpr = Number.isFinite(dprRaw) && dprRaw > 0 ? dprRaw : 1;
  return { width, height, dpr };
}

function noop(): void {}

/** 安装 shim 并创建主画布（第一次 wx.createCanvas() 即屏幕画布）。 */
export function installEnv(wxLike: any): EnvInstall {
  const g = getGlobal();
  const viewport = readViewport(wxLike);
  const mainCanvas = wxLike.createCanvas();
  // three r160 WebGLRenderer 会给 canvas 注册 webglcontextlost 等监听；小游戏 canvas 可能没有这些方法。
  try {
    if (typeof mainCanvas.addEventListener !== 'function') mainCanvas.addEventListener = noop;
    if (typeof mainCanvas.removeEventListener !== 'function') mainCanvas.removeEventListener = noop;
    if (!mainCanvas.style) mainCanvas.style = {};
  } catch {
    /* canvas 对象不可扩展时忽略：three 只在这些事件发生时才调用 */
  }

  if (typeof g.window === 'undefined') g.window = g;
  const applyViewport = (v: Viewport): void => {
    viewport.width = v.width;
    viewport.height = v.height;
    viewport.dpr = v.dpr;
    try {
      g.window.innerWidth = v.width;
      g.window.innerHeight = v.height;
      g.window.devicePixelRatio = v.dpr;
    } catch {
      /* 浏览器 mock 环境下 innerWidth 为只读 getter，忽略赋值失败 */
    }
  };
  applyViewport(viewport);

  if (typeof g.performance === 'undefined') {
    g.performance = { now: () => Date.now() };
  }

  if (typeof g.document === 'undefined') {
    const doc: any = {
      createElement(tag: string) {
        if (String(tag).toLowerCase() === 'canvas') return wxLike.createCanvas();
        return { style: {}, appendChild: noop, addEventListener: noop, removeEventListener: noop };
      },
      createElementNS(_ns: string, tag: string) {
        return doc.createElement(tag);
      },
      addEventListener: noop,
      removeEventListener: noop,
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      body: { appendChild: noop, removeChild: noop },
      documentElement: { get clientWidth() { return viewport.width; }, get clientHeight() { return viewport.height; } },
    };
    g.document = doc;
  }

  if (typeof g.window.addEventListener !== 'function') g.window.addEventListener = noop;
  if (typeof g.window.removeEventListener !== 'function') g.window.removeEventListener = noop;
  if (typeof g.canvas === 'undefined') g.canvas = mainCanvas;

  return { mainCanvas, viewport, applyViewport };
}

// ------------------------------------------------------------ 模块副作用：在小游戏环境自动安装

let installed: EnvInstall | null = null;

function detectWx(): any {
  try {
    if (typeof wx !== 'undefined' && wx && typeof wx.createCanvas === 'function') return wx;
  } catch {
    /* ignore */
  }
  try {
    const g = getGlobal();
    if (g && g.wx && typeof g.wx.createCanvas === 'function') return g.wx;
  } catch {
    /* ignore */
  }
  return null;
}

const detected = detectWx();
if (detected) {
  installed = installEnv(detected);
  // 诊断：把启动期未捕获异常打印到 console / 记录到全局，便于开发者工具与真机排查
  try {
    detected.onError?.((res: any) => {
      let detail: unknown = res;
      if (res && typeof res === 'object') detail = res.message || res.stack || res.errMsg || JSON.stringify(res);
      if (typeof detail === 'string') console.error('[wx.onError]', detail);
      else console.error('[wx.onError]', JSON.stringify(res));
      try {
        const g = getGlobal();
        g.__lastError = String(detail);
      } catch {
        /* ignore */
      }
    });
  } catch {
    /* ignore */
  }
  try {
    detected.onUnhandledRejection?.((res: any) => {
      console.error('[wx.onUnhandledRejection]', JSON.stringify(res && (res.reason || res)));
    });
  } catch {
    /* ignore */
  }
}

export function isEnvInstalled(): boolean {
  return installed !== null;
}

export function getMainCanvas(): any {
  if (!installed) throw new Error('小游戏环境未初始化：缺少 wx.createCanvas');
  return installed.mainCanvas;
}

export function getViewport(): Viewport {
  if (installed) return installed.viewport;
  return readViewport(detected);
}

/** 窗口尺寸变化后刷新 viewport（window.innerWidth 等 shim 值同步更新）。 */
export function refreshViewport(wxLike?: any): Viewport {
  const w = wxLike ?? detected;
  const v = readViewport(w);
  if (installed) installed.applyViewport(v);
  return v;
}
