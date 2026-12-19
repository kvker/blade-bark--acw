import * as THREE from 'three';
import { easeOutCubic, easeOutQuad, lerp, smoothstep } from './easing';
import { ParticlePool } from './particles';
import {
  getBatTexture,
  getDotTexture,
  getGlowTexture,
  getRingTexture,
  getSlashTexture,
  getSmokeTexture,
  getSparkTexture,
  getStreakTexture,
} from './textures';
import { PALETTE } from './palette';

interface ActiveFx {
  object: THREE.Object3D;
  age: number;
  duration: number;
  tick: (k: number, dt: number) => void;
  dispose?: () => void;
}

type Vec3Like = THREE.Vector3 | readonly [number, number, number];

function toVec3(v: Vec3Like): THREE.Vector3 {
  if (Array.isArray(v)) return new THREE.Vector3(v[0], v[1], v[2]);
  const vec = v as THREE.Vector3;
  return new THREE.Vector3(vec.x, vec.y, vec.z);
}

const rand = (min: number, max: number): number => min + Math.random() * (max - min);
const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];

export interface SparkOptions {
  count?: number;
  colors?: number[];
  speedMin?: number;
  speedMax?: number;
  sizeMin?: number;
  sizeMax?: number;
  lifeMin?: number;
  lifeMax?: number;
  gravity?: number;
  upBias?: number;
  spreadX?: number;
  spreadZ?: number;
  direction?: THREE.Vector3;
  cone?: number;
}

/** 所有战斗视觉特效：刀光、冲击环、火花、烟尘、蝙蝠、屏幕闪光。 */
export class Effects {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly sparks: ParticlePool;
  private readonly smoke: ParticlePool;
  private readonly embers: ParticlePool;
  private readonly active: ActiveFx[] = [];

  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.scene = scene;
    this.camera = camera;
    this.sparks = new ParticlePool(scene, {
      capacity: 520,
      texture: getSparkTexture(),
      blending: THREE.AdditiveBlending,
      renderOrder: 22,
    });
    this.smoke = new ParticlePool(scene, {
      capacity: 180,
      texture: getSmokeTexture(),
      blending: THREE.NormalBlending,
      renderOrder: 8,
    });
    this.embers = new ParticlePool(scene, {
      capacity: 160,
      texture: getDotTexture(),
      blending: THREE.AdditiveBlending,
      renderOrder: 9,
    });
  }

  setProjection(drawingBufferHeight: number, projectionY: number): void {
    this.sparks.setProjection(drawingBufferHeight, projectionY);
    this.smoke.setProjection(drawingBufferHeight, projectionY);
    this.embers.setProjection(drawingBufferHeight, projectionY);
  }

  update(dt: number): void {
    this.sparks.update(dt);
    this.smoke.update(dt);
    this.embers.update(dt);
    for (let i = this.active.length - 1; i >= 0; i--) {
      const fx = this.active[i];
      fx.age += dt;
      const k = Math.min(1, fx.age / fx.duration);
      fx.tick(k, dt);
      if (k >= 1) {
        fx.object.parent?.remove(fx.object);
        fx.dispose?.();
        this.active.splice(i, 1);
      }
    }
  }

  clear(): void {
    for (const fx of this.active) {
      fx.object.parent?.remove(fx.object);
      fx.dispose?.();
    }
    this.active.length = 0;
    this.sparks.clear();
    this.smoke.clear();
    this.embers.clear();
  }

  // ------------------------------------------------------------ 基础粒子

  emitEmber(p: { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; color: number; size: number; life: number; growth?: number; alpha?: number }): void {
    this.embers.emit({
      x: p.x,
      y: p.y,
      z: p.z,
      vx: p.vx ?? 0,
      vy: p.vy ?? 0,
      vz: p.vz ?? 0,
      color: p.color,
      size: p.size,
      life: p.life,
      gravity: 0,
      drag: 0.4,
      growth: p.growth ?? 0,
      alpha: p.alpha ?? 0.9,
      fadeIn: 0.15,
    });
  }

  spawnSparks(position: Vec3Like, opts: SparkOptions = {}): void {
    const p = toVec3(position);
    const count = opts.count ?? 20;
    const colors = opts.colors ?? [PALETTE.fxGold, PALETTE.fxAmber, PALETTE.fxWhite];
    const speedMin = opts.speedMin ?? 1.2;
    const speedMax = opts.speedMax ?? 4.2;
    const sizeMin = opts.sizeMin ?? 0.06;
    const sizeMax = opts.sizeMax ?? 0.16;
    const lifeMin = opts.lifeMin ?? 0.22;
    const lifeMax = opts.lifeMax ?? 0.52;
    const gravity = opts.gravity ?? 6.5;
    const spreadX = opts.spreadX ?? 0.12;
    const spreadZ = opts.spreadZ ?? 0.12;
    const upBias = opts.upBias ?? 0.35;

    for (let i = 0; i < count; i++) {
      const dir = opts.direction
        ? opts.direction
            .clone()
            .normalize()
            .add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(opts.cone ?? 0.8))
            .normalize()
        : new THREE.Vector3(rand(-1, 1), rand(-1, 1) + upBias, rand(-1, 1) * 0.8).normalize();
      const speed = rand(speedMin, speedMax);
      this.sparks.emit({
        x: p.x + rand(-spreadX, spreadX),
        y: p.y + rand(-spreadX, spreadX) * 0.6,
        z: p.z + rand(-spreadZ, spreadZ),
        vx: dir.x * speed,
        vy: dir.y * speed + 0.6,
        vz: dir.z * speed,
        color: pick(colors),
        size: rand(sizeMin, sizeMax),
        life: rand(lifeMin, lifeMax),
        gravity,
        drag: 1.6,
        alpha: 1,
        fadeIn: 0.02,
      });
    }
  }

  spawnSmoke(
    position: Vec3Like,
    opts: {
      count?: number;
      colors?: number[];
      radius?: number;
      speed?: number;
      sizeMin?: number;
      sizeMax?: number;
      lifeMin?: number;
      lifeMax?: number;
      alpha?: number;
      rise?: number;
    } = {},
  ): void {
    const p = toVec3(position);
    const count = opts.count ?? 8;
    const colors = opts.colors ?? [0x9aa7d6, 0x6f7cb0, 0xc7cff0];
    const radius = opts.radius ?? 0.25;
    const speed = opts.speed ?? 0.9;
    const sizeMin = opts.sizeMin ?? 0.35;
    const sizeMax = opts.sizeMax ?? 0.7;
    const alpha = opts.alpha ?? 0.3;
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const d = rand(0, radius);
      this.smoke.emit({
        x: p.x + Math.cos(a) * d,
        y: p.y + rand(0, 0.2),
        z: p.z + Math.sin(a) * d * 0.7,
        vx: Math.cos(a) * rand(0.2, speed),
        vy: rand(0.15, 0.55) * (opts.rise ?? 1),
        vz: Math.sin(a) * rand(0.1, speed * 0.5),
        color: pick(colors),
        size: rand(sizeMin, sizeMax),
        life: rand(opts.lifeMin ?? 0.55, opts.lifeMax ?? 1.15),
        gravity: -0.08,
        drag: 1.2,
        growth: 1.1,
        alpha: alpha * rand(0.7, 1),
        fadeIn: 0.15,
      });
    }
  }

  // ------------------------------------------------------------ 精灵类特效

  private makeSprite(
    texture: THREE.Texture,
    color: number,
    options: { additive?: boolean; opacity?: number; renderOrder?: number } = {},
  ): { sprite: THREE.Sprite; material: THREE.SpriteMaterial } {
    const material = new THREE.SpriteMaterial({
      map: texture,
      color,
      transparent: true,
      opacity: options.opacity ?? 1,
      depthWrite: false,
      depthTest: false,
      blending: options.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending,
      rotation: 0,
    });
    const sprite = new THREE.Sprite(material);
    sprite.renderOrder = options.renderOrder ?? 30;
    this.scene.add(sprite);
    return { sprite, material };
  }

  spawnFlash(position: Vec3Like, color: number, size: number, duration = 0.2, opacity = 0.95): void {
    const { sprite, material } = this.makeSprite(getGlowTexture(), color, { opacity, renderOrder: 28 });
    const p = toVec3(position);
    sprite.position.copy(p);
    sprite.scale.setScalar(size * 0.55);
    this.active.push({
      object: sprite,
      age: 0,
      duration,
      tick: (k) => {
        const s = size * lerp(0.55, 1.15, easeOutCubic(k));
        sprite.scale.setScalar(s);
        material.opacity = opacity * Math.pow(1 - k, 1.7);
      },
      dispose: () => material.dispose(),
    });
  }

  spawnSlash(opts: {
    position: Vec3Like;
    color: number;
    coreColor?: number;
    size: number;
    rotation: number;
    sweep?: number;
    duration?: number;
    startScale?: number;
    endScale?: number;
    opacity?: number;
    thickness?: number;
    delay?: number;
  }): void {
    const position = toVec3(opts.position);
    const duration = opts.duration ?? 0.26;
    const sweep = opts.sweep ?? 0.7;
    const startScale = opts.startScale ?? 0.72;
    const endScale = opts.endScale ?? 1.16;
    const baseOpacity = opts.opacity ?? 1;
    const delay = opts.delay ?? 0;

    const layers: Array<{ color: number; factor: number; opacity: number }> = [
      { color: opts.color, factor: 1, opacity: 0.95 },
      { color: opts.coreColor ?? PALETTE.fxWhite, factor: 0.76, opacity: 0.9 },
    ];

    const sprites: Array<{ sprite: THREE.Sprite; material: THREE.SpriteMaterial; layer: (typeof layers)[number] }> = [];
    for (const layer of layers) {
      const { sprite, material } = this.makeSprite(getSlashTexture(), layer.color, {
        opacity: baseOpacity * layer.opacity,
        renderOrder: 32,
      });
      sprite.position.copy(position);
      sprite.scale.setScalar(0.001);
      sprites.push({ sprite, material, layer });
    }

    this.active.push({
      object: sprites[0].sprite,
      age: -delay,
      duration: duration + delay,
      tick: (_k, _dt) => {
        // 手动处理 delay
      },
      dispose: () => {
        for (const s of sprites) {
          s.sprite.parent?.remove(s.sprite);
          s.material.dispose();
        }
      },
    });
    // 上面的通用 tick 无法处理多精灵，因此用独立动画列表替代：
    this.active.pop();
    const holders = sprites.map((s) => s.sprite);
    const fxAge = { value: -delay };
    const durationTotal = duration + delay;
    const self = this;
    // 使用一个不可见的 Object3D 作为生命周期锚点
    const anchor = new THREE.Object3D();
    this.scene.add(anchor);
    this.active.push({
      object: anchor,
      age: fxAge.value,
      duration: durationTotal,
      tick: (k) => {
        const localAge = k * durationTotal - delay;
        const localK = Math.max(0, Math.min(1, localAge / duration));
        for (const s of sprites) {
          const scale = opts.size * 2 * lerp(startScale, endScale, easeOutCubic(localK)) * s.layer.factor;
          s.sprite.scale.setScalar(localAge < 0 ? 0.0001 : scale);
          s.sprite.material.rotation = opts.rotation + sweep * easeOutCubic(localK);
          const fade = localAge < 0 ? 0 : 1 - smoothstep(0.35, 1, localK);
          const appear = localAge < 0 ? 0 : Math.min(1, localK / 0.12 + 0.3);
          s.sprite.material.opacity = baseOpacity * s.layer.opacity * fade * appear;
          // 让刀光在屏幕上略微扩张，而不是只靠 sprite 缩放
          s.sprite.material.needsUpdate = false;
        }
        anchor.position.set(0, 0, 0);
      },
      dispose: () => {
        for (const h of holders) h.parent?.remove(h);
        for (const s of sprites) s.material.dispose();
        self.scene.remove(anchor);
      },
    });
  }

  spawnStreak(opts: {
    from: Vec3Like;
    to: Vec3Like;
    color: number;
    width?: number;
    duration?: number;
    opacity?: number;
    delay?: number;
  }): void {
    const from = toVec3(opts.from);
    const to = toVec3(opts.to);
    const mid = from.clone().add(to).multiplyScalar(0.5);

    // 投影到屏幕空间，计算精灵的旋转与长度
    this.camera.updateMatrixWorld();
    const a = from.clone().project(this.camera);
    const b = to.clone().project(this.camera);
    const aspect = this.camera.aspect || 1;
    const dx = (b.x - a.x) * aspect;
    const dy = b.y - a.y;
    const angle = Math.atan2(dy, dx);
    const view = mid.clone().applyMatrix4(this.camera.matrixWorldInverse);
    const depth = Math.max(0.5, Math.abs(view.z));
    const visH = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * depth;
    const screenLen = Math.hypot(dx, dy) * visH * 0.5;
    const length = Math.max(0.35, screenLen) * 0.95;

    const duration = opts.duration ?? 0.22;
    const delay = opts.delay ?? 0;
    const width = opts.width ?? 0.32;
    const baseOpacity = opts.opacity ?? 1;
    const { sprite, material } = this.makeSprite(getStreakTexture(), opts.color, {
      opacity: 0,
      renderOrder: 31,
    });
    sprite.position.copy(mid);
    sprite.material.rotation = angle;

    const anchor = new THREE.Object3D();
    this.scene.add(anchor);
    this.active.push({
      object: anchor,
      age: -delay,
      duration: duration + delay,
      tick: (k) => {
        const localK = Math.max(0, Math.min(1, (k * (duration + delay) - delay) / duration));
        const appear = (k * (duration + delay) - delay) < 0 ? 0 : 1;
        sprite.scale.set(length * lerp(0.55, 1.08, easeOutCubic(localK)), width * lerp(1, 0.35, easeOutQuad(localK)), 1);
        material.opacity = baseOpacity * appear * (1 - smoothstep(0.25, 1, localK));
      },
      dispose: () => {
        sprite.parent?.remove(sprite);
        material.dispose();
        this.scene.remove(anchor);
      },
    });
  }

  spawnRing(opts: {
    position: Vec3Like;
    color: number;
    startRadius?: number;
    endRadius?: number;
    duration?: number;
    opacity?: number;
    rotation?: number;
  }): void {
    const position = toVec3(opts.position);
    const duration = opts.duration ?? 0.38;
    const startRadius = opts.startRadius ?? 0.15;
    const endRadius = opts.endRadius ?? 1.3;
    const baseOpacity = opts.opacity ?? 0.95;
    const { sprite, material } = this.makeSprite(getRingTexture(), opts.color, {
      opacity: baseOpacity,
      renderOrder: 29,
    });
    sprite.position.copy(position);
    material.rotation = opts.rotation ?? 0;
    this.active.push({
      object: sprite,
      age: 0,
      duration,
      tick: (k) => {
        const r = lerp(startRadius, endRadius, easeOutCubic(k));
        sprite.scale.setScalar(Math.max(0.001, r * 2));
        material.opacity = baseOpacity * Math.pow(1 - k, 1.5);
        material.rotation = (opts.rotation ?? 0) + k * 0.3;
      },
      dispose: () => material.dispose(),
    });
  }

  spawnBats(position: Vec3Like, count = 12, color = 0xa070ff): void {
    const center = toVec3(position);
    const texture = getBatTexture();
    for (let i = 0; i < count; i++) {
      const { sprite, material } = this.makeSprite(texture, color, {
        additive: false,
        opacity: 0.92,
        renderOrder: 26,
      });
      const angle = rand(0, Math.PI * 2);
      const radius = rand(0.05, 0.35);
      sprite.position.set(center.x + Math.cos(angle) * radius * 0.6, center.y + rand(-0.4, 0.5), center.z + Math.sin(angle) * radius * 0.4);
      material.rotation = rand(-0.5, 0.5);
      const base = rand(0.22, 0.42);
      const delay = rand(0, 0.3);
      const duration = rand(0.8, 1.35);
      const vx = Math.cos(angle) * rand(0.4, 1.5);
      const vy = rand(0.7, 2.0);
      const vz = Math.sin(angle) * rand(0.2, 0.8) - 0.3;
      const flap = rand(11, 17);
      const phase = rand(0, Math.PI * 2);

      const anchor = new THREE.Object3D();
      this.scene.add(anchor);
      this.active.push({
        object: anchor,
        age: -delay,
        duration: duration + delay,
        tick: (k, dt) => {
          const localK = Math.max(0, Math.min(1, (k * (duration + delay) - delay) / duration));
          if (k * (duration + delay) < delay) {
            sprite.visible = false;
            return;
          }
          sprite.visible = true;
          const t = localK * duration;
          sprite.position.set(
            center.x + Math.cos(angle) * radius * 0.6 + vx * t + Math.sin(t * 3.2 + phase) * 0.18,
            center.y + rand(-0.0, 0.0) + vy * t + Math.sin(t * flap * 0.45 + phase) * 0.16,
            center.z + Math.sin(angle) * radius * 0.4 + vz * t,
          );
          const grow = lerp(0.35, 1, Math.min(1, localK * 4));
          const flapScale = 0.55 + 0.45 * Math.abs(Math.sin(t * flap * Math.PI + phase));
          sprite.scale.set(base * grow * flapScale * 1.9, base * grow * 2.1, 1);
          material.rotation = rand(-0.01, 0.01) + Math.sin(t * 2.1 + phase) * 0.28;
          material.opacity = 0.92 * (1 - smoothstep(0.62, 1, localK));
        },
        dispose: () => {
          sprite.parent?.remove(sprite);
          material.dispose();
          this.scene.remove(anchor);
        },
      });
    }
  }

  // ------------------------------------------------------------ 组合技效果

  blockImpact(contact: THREE.Vector3, shieldRight: boolean): void {
    this.spawnFlash(contact, PALETTE.fxCyan, 0.34, 0.15, 0.5);
    this.spawnRing({ position: contact, color: PALETTE.fxCyan, startRadius: 0.1, endRadius: 0.66, duration: 0.32, opacity: 0.8 });
    this.spawnRing({ position: contact, color: PALETTE.fxGold, startRadius: 0.05, endRadius: 0.42, duration: 0.25, opacity: 0.62 });
    this.spawnSparks(contact, {
      count: 12,
      colors: [PALETTE.fxCyan, PALETTE.fxGold, PALETTE.fxWhite],
      speedMin: 1.4,
      speedMax: 4.2,
      gravity: 7,
      upBias: 0.25,
      sizeMin: 0.05,
      sizeMax: 0.12,
    });
    this.spawnStreak({
      from: contact.clone().add(new THREE.Vector3(-0.62, 0.2, 0.15)),
      to: contact.clone().add(new THREE.Vector3(0.62, -0.16, 0.1)),
      color: PALETTE.fxGold,
      width: 0.16,
      duration: 0.17,
      opacity: 0.8,
    });
    this.spawnSmoke(contact, { count: 3, colors: [0xbfe6ff, 0x9fc9ff], radius: 0.16, speed: 0.9, alpha: 0.2, sizeMin: 0.2, sizeMax: 0.4, lifeMin: 0.3, lifeMax: 0.6 });
    void shieldRight;
  }

  counterImpact(position: THREE.Vector3, facing: number): void {
    const pos = position.clone();
    this.spawnSlash({
      position: pos.clone().add(new THREE.Vector3(facing * 0.05, 0.12, 0.35)),
      color: PALETTE.fxGold,
      coreColor: PALETTE.fxWhite,
      size: 0.98,
      rotation: facing > 0 ? -2.4 : -0.9,
      sweep: facing > 0 ? 1.55 : -1.55,
      duration: 0.24,
      opacity: 0.95,
    });
    this.spawnSlash({
      position: pos.clone().add(new THREE.Vector3(0, 0.18, 0.3)),
      color: PALETTE.fxCrimson,
      coreColor: PALETTE.fxWhite,
      size: 0.7,
      rotation: facing > 0 ? 0.5 : 2.2,
      sweep: facing > 0 ? -1.2 : 1.2,
      duration: 0.22,
      opacity: 0.75,
      delay: 0.03,
    });
    this.spawnFlash(pos, PALETTE.fxGold, 0.82, 0.18, 0.56);
    this.spawnFlash(pos, PALETTE.fxWhite, 0.4, 0.1, 0.7);
    this.spawnRing({ position: pos, color: PALETTE.fxGold, startRadius: 0.15, endRadius: 1.02, duration: 0.34, opacity: 0.68 });
    this.spawnSparks(pos, {
      count: 24,
      colors: [PALETTE.fxGold, PALETTE.fxAmber, PALETTE.fxWhite, PALETTE.fxCrimson],
      speedMin: 1.6,
      speedMax: 4.8,
      gravity: 6,
      upBias: 0.3,
      sizeMin: 0.05,
      sizeMax: 0.13,
    });
    this.spawnSmoke(pos, { count: 3, colors: [0xffe0b0, 0xffb37a], radius: 0.18, speed: 1.0, alpha: 0.2, lifeMin: 0.3, lifeMax: 0.6 });
  }

  hitImpact(position: THREE.Vector3, kind: 'impaled' | 'shield_broken' | 'sliced'): void {
    const color = kind === 'shield_broken' ? PALETTE.fxCyan : PALETTE.fxCrimson;
    this.spawnFlash(position, PALETTE.fxCrimson, 1.1, 0.2, 0.62);
    this.spawnFlash(position, PALETTE.fxWhite, 0.5, 0.12, 0.75);
    this.spawnRing({ position, color, startRadius: 0.15, endRadius: 1.15, duration: 0.4, opacity: 0.78 });
    this.spawnRing({ position, color: PALETTE.fxWhite, startRadius: 0.1, endRadius: 0.72, duration: 0.26, opacity: 0.55 });
    this.spawnSparks(position, {
      count: 30,
      colors: [PALETTE.fxCrimson, PALETTE.fxAmber, PALETTE.fxWhite],
      speedMin: 1.8,
      speedMax: 5.2,
      gravity: 7.5,
      upBias: 0.4,
      sizeMin: 0.05,
      sizeMax: 0.14,
    });
    this.spawnSmoke(position, {
      count: 8,
      colors: [0xf0b7c6, 0xaa6b8a, 0x6f5b8f],
      radius: 0.25,
      speed: 1.2,
      alpha: 0.32,
      sizeMin: 0.4,
      sizeMax: 0.8,
      lifeMin: 0.5,
      lifeMax: 1.0,
    });
  }

  slashWhoosh(position: Vec3Like, color: number, size: number, rotation: number, sweep: number, duration = 0.22): void {
    this.spawnSlash({ position, color, coreColor: PALETTE.fxWhite, size, rotation, sweep, duration, opacity: 0.95 });
  }

  spawnVanishBurst(position: Vec3Like, color = PALETTE.fxViolet): void {
    const p = toVec3(position);
    this.spawnFlash(p, color, 1.6, 0.3, 0.7);
    this.spawnRing({ position: p, color, startRadius: 0.2, endRadius: 1.7, duration: 0.5, opacity: 0.75 });
    this.spawnSmoke(p, {
      count: 14,
      colors: [0x6d5bb5, 0x4a3d85, 0x9d8fe0, 0x2c2358],
      radius: 0.45,
      speed: 1.6,
      alpha: 0.42,
      sizeMin: 0.5,
      sizeMax: 1.1,
      lifeMin: 0.65,
      lifeMax: 1.25,
    });
    this.spawnSparks(p, {
      count: 26,
      colors: [color, PALETTE.fxCrimson, PALETTE.fxWhite],
      speedMin: 1.2,
      speedMax: 4.6,
      gravity: 1.8,
      upBias: 0.4,
      sizeMin: 0.06,
      sizeMax: 0.15,
      lifeMin: 0.35,
      lifeMax: 0.8,
    });
  }
}
