import { afterEach, describe, expect, it } from 'vitest';
import { getGlobal, installEnv, readViewport, type EnvInstall } from '../src/platform/env';

type G = Record<string, any>;
const g = getGlobal() as G;
const saved = {
  window: g.window,
  document: g.document,
  performance: g.performance,
  canvas: g.canvas,
  wx: g.wx,
};

afterEach(() => {
  for (const key of ['window', 'document', 'performance', 'canvas', 'wx'] as const) {
    if (saved[key] === undefined) delete g[key];
    else g[key] = saved[key];
  }
});

function fakeWx() {
  const canvases: any[] = [];
  const created: string[] = [];
  const wxLike = {
    getWindowInfo: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 2 }),
    createCanvas: () => {
      created.push('canvas');
      const c = { width: 0, height: 0, getContext: () => ({}), kind: created.length === 1 ? 'main' : 'offscreen' };
      canvases.push(c);
      return c;
    },
  };
  return { wxLike, canvases, created };
}

describe('小游戏无 DOM 环境 shim', () => {
  // 模拟小游戏：清掉浏览器/Node 全局里的 DOM 对象
  function stripDom() {
    delete g.window;
    delete g.document;
    delete g.performance;
    delete g.canvas;
  }

  it('readViewport 读取窗口尺寸与像素比，缺失时回退', () => {
    const { wxLike } = fakeWx();
    expect(readViewport(wxLike)).toEqual({ width: 390, height: 844, dpr: 2 });
    expect(readViewport({})).toEqual({ width: 375, height: 667, dpr: 1 });
    expect(readViewport(null)).toEqual({ width: 375, height: 667, dpr: 1 });
  });

  it('installEnv 创建主画布并注入 window / document / performance', () => {
    stripDom();
    const { wxLike, canvases } = fakeWx();
    const env: EnvInstall = installEnv(wxLike);
    expect(env.mainCanvas).toBe(canvases[0]);
    expect(env.mainCanvas.kind).toBe('main');
    expect(typeof env.mainCanvas.addEventListener).toBe('function');
    expect(typeof env.mainCanvas.removeEventListener).toBe('function');
    expect(env.mainCanvas.style).toEqual({});
    expect(g.window.innerWidth).toBe(390);
    expect(g.window.innerHeight).toBe(844);
    expect(g.window.devicePixelRatio).toBe(2);
    expect(typeof g.performance.now).toBe('function');

    const off = g.document.createElement('canvas');
    expect(off).toBe(canvases[1]);
    expect(off.kind).toBe('offscreen');
    expect(g.document.createElementNS('http://www.w3.org/1999/xhtml', 'canvas')).toBe(canvases[2]);
    const div = g.document.createElement('div');
    expect(() => div.appendChild(off)).not.toThrow();
    expect(() => g.document.body.appendChild(off)).not.toThrow();
    expect(g.document.getElementById('stage')).toBeNull();

    // applyViewport 同步更新 window shim
    env.applyViewport({ width: 430, height: 932, dpr: 3 });
    expect(g.window.innerWidth).toBe(430);
    expect(g.window.innerHeight).toBe(932);
    expect(g.window.devicePixelRatio).toBe(3);
  });

  it('已有 document/window 时不覆盖（浏览器调试 / mock 环境）', () => {
    stripDom();
    const existingWindow = { innerWidth: 800 };
    const existingDocument = { marker: true };
    g.window = existingWindow;
    g.document = existingDocument;
    const { wxLike } = fakeWx();
    installEnv(wxLike);
    expect(g.document).toBe(existingDocument);
    expect(g.window).toBe(existingWindow);
  });
});
