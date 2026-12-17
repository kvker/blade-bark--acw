import * as THREE from 'three';
import { mulberry32 } from './easing';

function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  return [canvas, ctx];
}

function toTexture(canvas: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

/** 逐像素生成白色遮罩纹理（rgb 恒白，靠 alpha 控制形状）。 */
function pixelTexture(
  w: number,
  h: number,
  fn: (u: number, v: number) => number,
  repeat = false,
): THREE.CanvasTexture {
  const [canvas, ctx] = canvasOf(w, h);
  const img = ctx.createImageData(w, h);
  const data = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const v = (y + 0.5) / h;
      const a = Math.max(0, Math.min(1, fn(u, v)));
      const i = (y * w + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(canvas, repeat);
}

const cache = new Map<string, THREE.Texture>();
function cached<T extends THREE.Texture>(key: string, make: () => T): T {
  let tex = cache.get(key);
  if (!tex) {
    tex = make();
    cache.set(key, tex);
  }
  return tex as T;
}

/** 柔和光斑：用于发光、光晕、枪尖等等。 */
export function getGlowTexture(): THREE.Texture {
  return cached('glow', () => pixelTexture(128, 128, (u, v) => {
    const x = u * 2 - 1;
    const y = v * 2 - 1;
    const d = Math.sqrt(x * x + y * y);
    if (d >= 1) return 0;
    return Math.pow(1 - d, 2.4) * 0.95 + Math.pow(1 - d, 8) * 0.4;
  }));
}

/** 四芒星火花：粒子池共用。 */
export function getSparkTexture(): THREE.Texture {
  return cached('spark', () => pixelTexture(64, 64, (u, v) => {
    const x = Math.abs(u * 2 - 1);
    const y = Math.abs(v * 2 - 1);
    const d = Math.sqrt(x * x + y * y);
    const core = Math.pow(Math.max(0, 1 - d * 1.25), 3) * 1.2;
    const crossH = Math.exp(-((y * 9) ** 2)) * Math.pow(Math.max(0, 1 - x), 2.2);
    const crossV = Math.exp(-((x * 9) ** 2)) * Math.pow(Math.max(0, 1 - y), 2.2);
    return Math.min(1, core + crossH * 0.75 + crossV * 0.75);
  }));
}

/** 圆形粒子（余烬 / 萤火）。 */
export function getDotTexture(): THREE.Texture {
  return cached('dot', () => pixelTexture(64, 64, (u, v) => {
    const x = u * 2 - 1;
    const y = v * 2 - 1;
    const d = Math.sqrt(x * x + y * y);
    return Math.pow(Math.max(0, 1 - d), 2) * 0.9 + Math.pow(Math.max(0, 1 - d * 1.4), 5);
  }));
}

/** 烟尘 / 雾气粒子：不规则软团。 */
export function getSmokeTexture(): THREE.Texture {
  return cached('smoke', () => pixelTexture(96, 96, (u, v) => {
    const x = u * 2 - 1;
    const y = v * 2 - 1;
    const d = Math.sqrt(x * x + y * y);
    const wobble = 1 + 0.16 * Math.sin(u * 13.1 + v * 7.7) + 0.1 * Math.sin(u * 5.3 - v * 11.9);
    const edge = Math.max(0, 1 - d * wobble);
    return Math.pow(edge, 1.6) * 0.8;
  }));
}

/** 冲击波圆环。 */
export function getRingTexture(): THREE.Texture {
  return cached('ring', () => pixelTexture(256, 256, (u, v) => {
    const x = u * 2 - 1;
    const y = v * 2 - 1;
    const r = Math.sqrt(x * x + y * y);
    const main = Math.exp(-(((r - 0.82) / 0.035) ** 2));
    const inner = Math.exp(-(((r - 0.62) / 0.12) ** 2)) * 0.25;
    const fade = Math.max(0, Math.min(1, (1 - r) * 14));
    return (main + inner) * fade;
  }));
}

/** 横向斩痕光带（Sprite 使用，中心明亮两端渐隐）。 */
export function getStreakTexture(): THREE.Texture {
  return cached('streak', () => pixelTexture(256, 48, (u, v) => {
    const x = u * 2 - 1;
    const y = v * 2 - 1;
    const taper = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x), 1.8)), 1.4);
    const core = Math.exp(-((y / 0.16) ** 2));
    const halo = Math.exp(-((y / 0.5) ** 2)) * 0.55;
    return (core + halo) * taper;
  }));
}

/**
 * 弯月形刀光：极坐标解析生成，默认覆盖屏幕空间约 200° 的弧。
 * 用 Sprite 的 rotation 控制朝向，scale 控制大小。
 */
export function getSlashTexture(): THREE.Texture {
  return cached('slash', () => pixelTexture(256, 256, (u, v) => {
    const x = u * 2 - 1;
    const y = v * 2 - 1;
    const r = Math.sqrt(x * x + y * y);
    // 画布 y 向下，角度范围略微不对称，朝右上方展开
    const ang = Math.atan2(-y, x); // -π..π, 向上为正
    const start = -0.35;
    const end = 2.85; // 约 183°
    if (ang < start || ang > end) return 0;
    const t = (ang - start) / (end - start);
    const wing = Math.pow(Math.sin(Math.PI * t), 0.65);
    const outer = 0.94;
    const inner = outer - 0.34 * wing;
    const body = Math.max(0, Math.min(1, (r - inner) / Math.max(0.001, outer - inner)));
    // 外缘亮、内缘羽化
    const radial = Math.pow(body, 0.55) * Math.max(0, Math.min(1, (outer + 0.015 - r) / 0.06));
    const ends = Math.pow(Math.sin(Math.PI * t), 0.35);
    const hotEdge = Math.exp(-(((r - outer + 0.03) / 0.035) ** 2)) * 0.6;
    return Math.min(1, (radial * 0.9 + hotEdge * wing) * ends);
  }));
}

/** 夜空雾气带（横向可平铺）。 */
export function getFogTexture(): THREE.Texture {
  return cached('fog', () => {
    const w = 256;
    const h = 128;
    const rand = mulberry32(20261214);
    const blobs: Array<{ x: number; y: number; r: number; a: number }> = [];
    for (let i = 0; i < 28; i++) {
      blobs.push({
        x: rand() * 1.2 - 0.1,
        y: 0.35 + rand() * 0.3,
        r: 0.1 + rand() * 0.17,
        a: 0.25 + rand() * 0.55,
      });
    }
    return pixelTexture(w, h, (u, v) => {
      let sum = 0;
      for (const b of blobs) {
        for (const ox of [-1, 0, 1]) {
          const dx = (u + ox - b.x) * 1;
          const dy = (v - b.y) * 2.6;
          const d2 = (dx * dx + dy * dy) / (b.r * b.r);
          sum += Math.exp(-d2 * 1.8) * b.a;
        }
      }
      const yFade = Math.pow(Math.sin(Math.PI * v), 1.3);
      const xFade = Math.min(1, Math.min(u, 1 - u) * 14);
      return Math.min(1, sum * 0.55) * yFade * xFade;
    }, true);
  });
}

/** 地面法阵 / 星盘纹理。 */
export function getRuneTexture(): THREE.Texture {
  return cached('rune', () => {
    const size = 512;
    const [canvas, ctx] = canvasOf(size, size);
    const c = size / 2;
    ctx.translate(c, c);
    ctx.strokeStyle = 'rgba(255,255,255,1)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const circle = (r: number, width: number, alpha: number): void => {
      ctx.beginPath();
      ctx.globalAlpha = alpha;
      ctx.lineWidth = width;
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    };
    circle(238, 3, 0.9);
    circle(228, 1.5, 0.55);
    circle(196, 2, 0.75);
    circle(140, 1.6, 0.5);

    // 刻度
    ctx.globalAlpha = 0.7;
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const long = i % 6 === 0;
      const r0 = long ? 196 : 212;
      const r1 = 238;
      ctx.lineWidth = long ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }

    // 星形多边形
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 2.2;
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      const n = 7;
      const offset = k * (Math.PI / n);
      for (let i = 0; i <= n; i++) {
        const a = offset + (i / n) * Math.PI * 2 * (k === 0 ? 1 : 2);
        const px = Math.cos(a) * 196;
        const py = Math.sin(a) * 196;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // 符文小记号
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.11;
      ctx.save();
      ctx.rotate(a);
      ctx.translate(0, -168);
      ctx.beginPath();
      const mode = i % 4;
      if (mode === 0) {
        ctx.moveTo(-7, -9);
        ctx.lineTo(0, 9);
        ctx.lineTo(7, -9);
      } else if (mode === 1) {
        ctx.moveTo(0, -10);
        ctx.lineTo(0, 10);
        ctx.moveTo(-7, -3);
        ctx.lineTo(7, -3);
        ctx.moveTo(-7, 4);
        ctx.lineTo(7, 4);
      } else if (mode === 2) {
        ctx.moveTo(-7, -8);
        ctx.lineTo(7, 8);
        ctx.moveTo(7, -8);
        ctx.lineTo(-7, 8);
        ctx.moveTo(0, -11);
        ctx.lineTo(0, 11);
      } else {
        ctx.arc(0, 0, 6, 0, Math.PI * 1.5);
        ctx.moveTo(0, -10);
        ctx.lineTo(0, -5);
      }
      ctx.stroke();
      ctx.restore();
    }

    return toTexture(canvas);
  });
}

/** 蝙蝠剪影（胜利时吸血鬼化作蝙蝠用）。 */
export function getBatTexture(): THREE.Texture {
  return cached('bat', () => {
    const size = 96;
    const [canvas, ctx] = canvasOf(size, size);
    ctx.translate(size / 2, size / 2);
    ctx.fillStyle = 'rgba(255,255,255,1)';
    // 身体
    ctx.beginPath();
    ctx.ellipse(0, 2, 6, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // 双耳
    ctx.beginPath();
    ctx.moveTo(-5, -8); ctx.lineTo(-7, -17); ctx.lineTo(-1, -11); ctx.closePath();
    ctx.moveTo(5, -8); ctx.lineTo(7, -17); ctx.lineTo(1, -11); ctx.closePath();
    ctx.fill();
    // 左翼
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.quadraticCurveTo(-20, -18, -42, -10);
    ctx.quadraticCurveTo(-34, -4, -36, 4);
    ctx.quadraticCurveTo(-28, 0, -24, 10);
    ctx.quadraticCurveTo(-17, 4, -12, 12);
    ctx.quadraticCurveTo(-7, 6, -4, 8);
    ctx.closePath();
    ctx.fill();
    // 右翼（镜像）
    ctx.save();
    ctx.scale(-1, 1);
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.quadraticCurveTo(-20, -18, -42, -10);
    ctx.quadraticCurveTo(-34, -4, -36, 4);
    ctx.quadraticCurveTo(-28, 0, -24, 10);
    ctx.quadraticCurveTo(-17, 4, -12, 12);
    ctx.quadraticCurveTo(-7, 6, -4, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return toTexture(canvas);
  });
}
