/**
 * 战斗视觉特效（Cocos 3D 版）：刀光、冲击环、火花、烟尘、蝙蝠、闪光与环境粒子。
 * 对应原 projects/game/src/render/effects.ts；受纯色 unlit 材质限制，光晕改为缩放/旋转的几何体表现。
 */
import { Color, Material, Mesh, MeshRenderer, Node, Vec3, primitives, utils } from 'cc';
import { easeOutCubic, easeOutQuad, lerp, smoothstep } from './easing';
import { createGroup, createUnlitMaterial, getMesh, getUnlitMaterial, hexToRgba } from './cocos';
import { getBatMesh } from './batMesh';

let arcMeshCache: Mesh | null = null;
function getArcMesh(): Mesh {
    if (!arcMeshCache) {
        const geo = primitives.torus(0.5, 0.02, { radialSegments: 5, tubularSegments: 24, arc: Math.PI * 0.95 }) as primitives.IGeometry;
        arcMeshCache = utils.MeshUtils.createMesh(geo);
    }
    return arcMeshCache;
}
import { PALETTE } from './palette';

type Vec3Like = readonly [number, number, number] | Vec3;

function toXYZ(v: Vec3Like): [number, number, number] {
    if (Array.isArray(v)) {
        return [v[0], v[1], v[2]];
    }
    return [(v as Vec3).x, (v as Vec3).y, (v as Vec3).z];
}

const rand = (min: number, max: number): number => min + Math.random() * (max - min);
const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];

interface Particle {
    node: Node;
    renderer: MeshRenderer;
    alive: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    size: number;
    baseSize: number;
    growth: number;
    life: number;
    maxLife: number;
    gravity: number;
    drag: number;
    fadeIn: number;
    colorKey: string;
}

interface PoolOptions {
    capacity: number;
    kind: 'sphere' | 'box';
    transparent?: boolean;
}

class ParticlePool {
    private readonly particles: Particle[] = [];
    private cursor = 0;
    private readonly meshKind: 'sphere' | 'box';
    private readonly transparent: boolean;

    constructor(private readonly parent: Node, opts: PoolOptions) {
        this.meshKind = opts.kind;
        this.transparent = opts.transparent === true;
        for (let i = 0; i < opts.capacity; i++) {
            this.particles.push(this.makeParticle());
        }
    }

    private makeParticle(): Particle {
        const node = createGroup(this.parent, 'P');
        const renderer = node.addComponent(MeshRenderer);
        node.active = false;
        return {
            node,
            renderer,
            alive: false,
            x: 0, y: 0, z: 0,
            vx: 0, vy: 0, vz: 0,
            size: 0.1, baseSize: 0.1, growth: 0,
            life: 0, maxLife: 1, gravity: 0, drag: 0, fadeIn: 0,
            colorKey: '',
        };
    }

    emit(opts: {
        x: number; y: number; z: number;
        vx?: number; vy?: number; vz?: number;
        color: number; alpha?: number; size: number; life: number;
        gravity?: number; drag?: number; growth?: number; fadeIn?: number;
    }): void {
        const capacity = this.particles.length;
        let target: Particle | null = null;
        for (let i = 0; i < capacity; i++) {
            const idx = (this.cursor + i) % capacity;
            if (!this.particles[idx].alive) {
                target = this.particles[idx];
                this.cursor = (idx + 1) % capacity;
                break;
            }
        }
        if (!target) {
            target = this.particles[this.cursor];
            this.cursor = (this.cursor + 1) % capacity;
        }
        const colorKey = `${opts.color}:${opts.alpha ?? 255}:${this.transparent ? 1 : 0}`;
        target.alive = true;
        target.x = opts.x; target.y = opts.y; target.z = opts.z;
        target.vx = opts.vx ?? 0; target.vy = opts.vy ?? 0; target.vz = opts.vz ?? 0;
        target.baseSize = opts.size;
        target.size = opts.size;
        target.life = 0;
        target.maxLife = Math.max(0.01, opts.life);
        target.gravity = opts.gravity ?? 0;
        target.drag = opts.drag ?? 0;
        target.growth = opts.growth ?? 0;
        target.fadeIn = opts.fadeIn ?? 0;
        target.colorKey = colorKey;
        const mesh = this.meshKind === 'sphere' ? 'sphere' : 'box';
        // 共享 primitive 网格：通过 MeshUtils 缓存的单位网格获取
        target.renderer.mesh = getPoolMesh(mesh);
        if (this.transparent) {
            target.renderer.setSharedMaterial(getUnlitMaterial(opts.color, { alpha: opts.alpha ?? 110, technique: 1 }), 0);
        } else {
            target.renderer.setSharedMaterial(getUnlitMaterial(opts.color, { alpha: 255 }), 0);
        }
        target.node.active = true;
        target.node.setPosition(opts.x, opts.y, opts.z);
        target.node.setScale(target.size, target.size, target.size);
    }

    update(dt: number): void {
        for (const p of this.particles) {
            if (!p.alive) continue;
            p.life += dt;
            if (p.life >= p.maxLife) {
                p.alive = false;
                p.node.active = false;
                continue;
            }
            const k = p.life / p.maxLife;
            p.vy -= p.gravity * dt;
            const d = Math.exp(-p.drag * dt);
            p.vx *= d; p.vy *= d; p.vz *= d;
            p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
            let scale = p.baseSize * (1 + p.growth * k);
            if (p.fadeIn > 0 && k < p.fadeIn) scale *= k / p.fadeIn;
            if (k > 0.75) scale *= 1 - (k - 0.75) / 0.25;
            p.node.setPosition(p.x, p.y, p.z);
            p.node.setScale(Math.max(0.001, scale), Math.max(0.001, scale), Math.max(0.001, scale));
        }
    }

    clear(): void {
        for (const p of this.particles) {
            p.alive = false;
            p.node.active = false;
        }
    }
}

function getPoolMesh(kind: 'sphere' | 'box') {
    return getMesh(kind);
}

interface ActiveFx {
    node: Node;
    age: number;
    duration: number;
    delay: number;
    tick: (localK: number, dt: number) => void;
    dispose?: () => void;
}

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
    direction?: Vec3;
    cone?: number;
}

export class Effects {
    private readonly root: Node;
    private readonly sparks: ParticlePool;
    private readonly smoke: ParticlePool;
    private readonly embers: ParticlePool;
    private readonly active: ActiveFx[] = [];
    private readonly glowMats = new Map<string, Material>();

    constructor(parent: Node) {
        this.root = createGroup(parent, 'Effects');
        this.sparks = new ParticlePool(this.root, { capacity: 240, kind: 'sphere' });
        this.smoke = new ParticlePool(this.root, { capacity: 90, kind: 'sphere', transparent: true });
        this.embers = new ParticlePool(this.root, { capacity: 120, kind: 'sphere' });
    }

    update(dt: number): void {
        this.sparks.update(dt);
        this.smoke.update(dt);
        this.embers.update(dt);
        for (let i = this.active.length - 1; i >= 0; i--) {
            const fx = this.active[i];
            fx.age += dt;
            const t = fx.age - fx.delay;
            const k = Math.max(0, Math.min(1, t / Math.max(0.0001, fx.duration)));
            if (t >= 0) {
                fx.tick(k, dt);
            }
            if (fx.age >= fx.duration + fx.delay) {
                fx.dispose?.();
                fx.node.removeFromParent();
                fx.node.destroy();
                this.active.splice(i, 1);
            }
        }
    }

    clear(): void {
        for (const fx of this.active) {
            fx.dispose?.();
            fx.node.removeFromParent();
            fx.node.destroy();
        }
        this.active.length = 0;
        this.sparks.clear();
        this.smoke.clear();
        this.embers.clear();
    }

    // ------------------------------------------------------------ 基础粒子

    emitEmber(p: { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; color: number; size: number; life: number; growth?: number; alpha?: number }): void {
        this.embers.emit({
            x: p.x, y: p.y, z: p.z,
            vx: p.vx ?? 0, vy: p.vy ?? 0, vz: p.vz ?? 0,
            color: p.color, size: p.size, life: p.life,
            gravity: 0, drag: 0.4, growth: p.growth ?? 0,
            fadeIn: 0.15,
        });
    }

    spawnSparks(position: Vec3Like, opts: SparkOptions = {}): void {
        const [px, py, pz] = toXYZ(position);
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
            let dx: number, dy: number, dz: number;
            if (opts.direction) {
                const n = new Vec3(opts.direction).normalize();
                const c = opts.cone ?? 0.8;
                n.x += rand(-1, 1) * c;
                n.y += rand(-1, 1) * c;
                n.z += rand(-1, 1) * c;
                n.normalize();
                dx = n.x; dy = n.y; dz = n.z;
            } else {
                const v = new Vec3(rand(-1, 1), rand(-1, 1) + upBias, rand(-1, 1) * 0.8).normalize();
                dx = v.x; dy = v.y; dz = v.z;
            }
            const speed = rand(speedMin, speedMax);
            this.sparks.emit({
                x: px + rand(-spreadX, spreadX),
                y: py + rand(-spreadX, spreadX) * 0.6,
                z: pz + rand(-spreadZ, spreadZ),
                vx: dx * speed,
                vy: dy * speed + 0.6,
                vz: dz * speed,
                color: pick(colors),
                size: rand(sizeMin, sizeMax),
                life: rand(lifeMin, lifeMax),
                gravity, drag: 1.6, fadeIn: 0.02,
            });
        }
    }

    spawnSmoke(
        position: Vec3Like,
        opts: { count?: number; colors?: number[]; radius?: number; speed?: number; sizeMin?: number; sizeMax?: number; lifeMin?: number; lifeMax?: number; alpha?: number; rise?: number } = {},
    ): void {
        const [px, py, pz] = toXYZ(position);
        const count = opts.count ?? 8;
        const colors = opts.colors ?? [0x9aa7d6, 0x6f7cb0, 0xc7cff0];
        const radius = opts.radius ?? 0.25;
        const speed = opts.speed ?? 0.9;
        const sizeMin = opts.sizeMin ?? 0.35;
        const sizeMax = opts.sizeMax ?? 0.7;
        const alpha = Math.round(((opts.alpha ?? 0.3) * 0.8) * 255);
        for (let i = 0; i < count; i++) {
            const a = rand(0, Math.PI * 2);
            const d = rand(0, radius);
            this.smoke.emit({
                x: px + Math.cos(a) * d,
                y: py + rand(0, 0.2),
                z: pz + Math.sin(a) * d * 0.7,
                vx: Math.cos(a) * rand(0.2, speed),
                vy: rand(0.15, 0.55) * (opts.rise ?? 1),
                vz: Math.sin(a) * rand(0.1, speed * 0.5),
                color: pick(colors),
                alpha,
                size: rand(sizeMin, sizeMax),
                life: rand(opts.lifeMin ?? 0.55, opts.lifeMax ?? 1.15),
                gravity: -0.08, drag: 1.2, growth: 1.1, fadeIn: 0.15,
            });
        }
    }

    // ------------------------------------------------------------ 几何类特效

    private addFx(node: Node, opts: { duration: number; delay?: number; tick: (k: number, dt: number) => void; dispose?: () => void }): void {
        this.active.push({
            node,
            age: 0,
            duration: opts.duration,
            delay: opts.delay ?? 0,
            tick: opts.tick,
            dispose: opts.dispose,
        });
    }

    private makeMesh(kind: 'sphere' | 'box' | 'cone' | 'cylinder' | 'quad' | 'circle' | 'torus' | 'arc', color: number, technique = 2, alpha = 235): { node: Node; renderer: MeshRenderer; material: Material } {
        const node = createGroup(this.root, 'Fx');
        const renderer = node.addComponent(MeshRenderer);
        renderer.mesh = kind === 'arc' ? getArcMesh() : getMesh(kind);
        const mat = createUnlitMaterial(color, { alpha, technique });
        renderer.setSharedMaterial(mat, 0);
        return { node, renderer, material: mat };
    }

    private setMatAlpha(mat: Material, color: number, alpha: number): void {
        const c = hexToRgba(color, Math.max(0, Math.min(255, Math.round(alpha))));
        mat.setProperty('mainColor', c);
    }

    spawnFlash(position: Vec3Like, color: number, size: number, duration = 0.2, opacity = 0.95): void {
        const [x, y, z] = toXYZ(position);
        // 圆片朝 +Z（面向相机）
        const { node, material } = this.makeMesh('circle', color, 2, Math.round(200 * opacity));
        node.setPosition(x, y, z);
        node.setScale(0.001, 0.001, 0.001);
        this.addFx(node, {
            duration,
            tick: (k) => {
                const s = size * 0.5 * lerp(0.75, 1.2, easeOutCubic(k)) * (1 - k * 0.35);
                node.setScale(s, s, 1);
                this.setMatAlpha(material, color, 200 * opacity * Math.pow(1 - k, 1.6));
            },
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
        delay?: number;
    }): void {
        const [x, y, z] = toXYZ(opts.position);
        const duration = opts.duration ?? 0.26;
        const sweep = opts.sweep ?? 0.7;
        const startScale = opts.startScale ?? 0.72;
        const endScale = opts.endScale ?? 1.16;
        const delay = opts.delay ?? 0;
        const layers = [
            { color: opts.color, factor: 1 },
            { color: opts.coreColor ?? PALETTE.fxWhite, factor: 0.72 },
        ];
        const group = createGroup(this.root, 'Slash');
        group.setPosition(x, y, z);
        const nodes: Array<{ node: Node; material: Material; color: number; factor: number }> = [];
        for (const layer of layers) {
            const { node, material } = this.makeMesh('arc', layer.color, 2, 220);
            node.removeFromParent();
            group.addChild(node);
            node.setRotationFromEuler(90, 0, 0);
            node.setScale(0.001, 0.001, 0.001);
            nodes.push({ node, material, color: layer.color, factor: layer.factor });
        }
        const D = 180 / Math.PI;
        const baseOpacity = opts.opacity ?? 1;
        this.addFx(group, {
            duration,
            delay,
            tick: (k) => {
                const fade = 1 - smoothstep(0.4, 1, k);
                for (const item of nodes) {
                    const s = opts.size * 1.7 * lerp(startScale, endScale, easeOutCubic(k)) * item.factor;
                    item.node.setScale(s, s, s);
                    item.node.setRotationFromEuler(90, 0, (opts.rotation + sweep * easeOutCubic(k)) * D);
                    this.setMatAlpha(item.material, item.color, 220 * baseOpacity * fade);
                }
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
        const [fx, fy, fz] = toXYZ(opts.from);
        const [tx, ty, tz] = toXYZ(opts.to);
        const midX = (fx + tx) / 2;
        const midY = (fy + ty) / 2;
        const midZ = (fz + tz) / 2;
        const dx = tx - fx;
        const dy = ty - fy;
        const dz = tz - fz;
        const len = Math.max(0.35, Math.hypot(dx, dy, dz)) * 0.95;
        const angle = Math.atan2(dy, dx);
        const width = opts.width ?? 0.32;
        const duration = opts.duration ?? 0.22;
        const baseOpacity = opts.opacity ?? 1;
        const { node, material } = this.makeMesh('quad', opts.color, 2, Math.round(200 * baseOpacity));
        node.setPosition(midX, midY, midZ);
        node.setRotationFromEuler(0, 0, angle * (180 / Math.PI));
        this.addFx(node, {
            duration,
            delay: opts.delay ?? 0,
            tick: (k) => {
                const s = lerp(0.55, 1.08, easeOutCubic(k));
                node.setScale(len * s, width * lerp(1, 0.35, easeOutQuad(k)), 1);
                node.setPosition(midX, midY, midZ);
                node.setRotationFromEuler(0, 0, angle * (180 / Math.PI));
                this.setMatAlpha(material, opts.color, 200 * baseOpacity * (1 - smoothstep(0.25, 1, k)));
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
        const [x, y, z] = toXYZ(opts.position);
        const duration = opts.duration ?? 0.38;
        const startRadius = opts.startRadius ?? 0.15;
        const endRadius = opts.endRadius ?? 1.3;
        const baseOpacity = opts.opacity ?? 0.95;
        const { node, material } = this.makeMesh('torus', opts.color, 2, Math.round(210 * baseOpacity));
        node.setPosition(x, y, z);
        node.setRotationFromEuler(90, 0, 0);
        this.addFx(node, {
            duration,
            tick: (k) => {
                const r = lerp(startRadius, endRadius, easeOutCubic(k));
                node.setScale(r * 2, r * 2, r * 2);
                this.setMatAlpha(material, opts.color, 210 * baseOpacity * Math.pow(1 - k, 1.5));
            },
        });
    }

    spawnBats(position: Vec3Like, count = 12, color = 0xa070ff): void {
        const [cx, cy, cz] = toXYZ(position);
        const mesh = getBatMesh();
        const tints = [color, 0x7f5bd8, 0x5a3aa8, 0x3a2468];
        const D = 180 / Math.PI;
        for (let i = 0; i < count; i++) {
            const node = createGroup(this.root, 'Bat');
            const renderer = node.addComponent(MeshRenderer);
            renderer.mesh = mesh;
            const tint = pick(tints);
            const material = createUnlitMaterial(tint, { alpha: 236, technique: 1 });
            renderer.setSharedMaterial(material, 0);
            const angle = rand(0, Math.PI * 2);
            const radius = rand(0.05, 0.35);
            const base = rand(0.26, 0.46);
            const scaleUnit = base * 0.95;
            const delay = rand(0, 0.3);
            const duration = rand(0.8, 1.35);
            const vx = Math.cos(angle) * rand(0.4, 1.5);
            const vy = rand(0.7, 2.0);
            const vz = Math.sin(angle) * rand(0.2, 0.8) - 0.3;
            const flap = rand(11, 17);
            const phase = rand(0, Math.PI * 2);
            const roll = rand(-0.5, 0.5);
            const yOff = rand(-0.25, 0.4);
            const sx = cx + Math.cos(angle) * radius * 0.6;
            const sz = cz + Math.sin(angle) * radius * 0.4;
            node.setPosition(sx, cy + yOff, sz);
            node.setScale(0.001, 0.001, 0.001);
            node.setRotationFromEuler(0, 0, roll * D);
            this.addFx(node, {
                duration,
                delay,
                tick: (k) => {
                    const t = k * duration;
                    const grow = lerp(0.35, 1, Math.min(1, k * 4));
                    // 上下扇翅：横向缩放模拟翼展收放，同时保持身体中心与剪影清晰
                    const flapScale = 0.55 + 0.45 * Math.abs(Math.sin(t * flap * Math.PI + phase));
                    node.setPosition(
                        cx + Math.cos(angle) * radius * 0.6 + vx * t + Math.sin(t * 3.2 + phase) * 0.18,
                        cy + yOff + vy * t + Math.sin(t * flap * 0.45 + phase) * 0.16,
                        cz + Math.sin(angle) * radius * 0.4 + vz * t,
                    );
                    node.setScale(Math.max(0.001, scaleUnit * grow * flapScale), Math.max(0.001, scaleUnit * grow), 1);
                    node.setRotationFromEuler(0, 0, (roll + Math.sin(t * 2.1 + phase) * 0.28) * D);
                    this.setMatAlpha(material, tint, 236 * (1 - smoothstep(0.62, 1, k)));
                },
            });
        }
    }

    // ------------------------------------------------------------ 组合技效果

    blockImpact(contact: Vec3Like, _shieldRight: boolean): void {
        const [cx, cy, cz] = toXYZ(contact);
        this.spawnFlash(contact, PALETTE.fxCyan, 0.34, 0.15, 0.5);
        this.spawnRing({ position: contact, color: PALETTE.fxCyan, startRadius: 0.1, endRadius: 0.66, duration: 0.32, opacity: 0.8 });
        this.spawnRing({ position: contact, color: PALETTE.fxGold, startRadius: 0.05, endRadius: 0.42, duration: 0.25, opacity: 0.62 });
        this.spawnSparks(contact, {
            count: 12,
            colors: [PALETTE.fxCyan, PALETTE.fxGold, PALETTE.fxWhite],
            speedMin: 1.4, speedMax: 4.2, gravity: 7, upBias: 0.25, sizeMin: 0.05, sizeMax: 0.12,
        });
        this.spawnStreak({
            from: [cx - 0.62, cy + 0.2, cz + 0.15],
            to: [cx + 0.62, cy - 0.16, cz + 0.1],
            color: PALETTE.fxGold, width: 0.16, duration: 0.17, opacity: 0.8,
        });
        this.spawnSmoke(contact, { count: 3, colors: [0xbfe6ff, 0x9fc9ff], radius: 0.16, speed: 0.9, alpha: 0.2, sizeMin: 0.2, sizeMax: 0.4, lifeMin: 0.3, lifeMax: 0.6 });
    }

    counterImpact(position: Vec3Like, facing: number): void {
        const [x, y, z] = toXYZ(position);
        this.spawnSlash({
            position: [x + facing * 0.05, y + 0.12, z + 0.35],
            color: PALETTE.fxGold, coreColor: PALETTE.fxWhite,
            size: 0.98, rotation: facing > 0 ? -2.4 : -0.9, sweep: facing > 0 ? 1.55 : -1.55,
            duration: 0.24, opacity: 0.95,
        });
        this.spawnSlash({
            position: [x, y + 0.18, z + 0.3],
            color: PALETTE.fxCrimson, coreColor: PALETTE.fxWhite,
            size: 0.7, rotation: facing > 0 ? 0.5 : 2.2, sweep: facing > 0 ? -1.2 : 1.2,
            duration: 0.22, opacity: 0.75, delay: 0.03,
        });
        this.spawnFlash(position, PALETTE.fxGold, 0.82, 0.18, 0.56);
        this.spawnFlash(position, PALETTE.fxWhite, 0.4, 0.1, 0.7);
        this.spawnRing({ position, color: PALETTE.fxGold, startRadius: 0.15, endRadius: 1.02, duration: 0.34, opacity: 0.68 });
        this.spawnSparks(position, {
            count: 24,
            colors: [PALETTE.fxGold, PALETTE.fxAmber, PALETTE.fxWhite, PALETTE.fxCrimson],
            speedMin: 1.6, speedMax: 4.8, gravity: 6, upBias: 0.3, sizeMin: 0.05, sizeMax: 0.13,
        });
        this.spawnSmoke(position, { count: 3, colors: [0xffe0b0, 0xffb37a], radius: 0.18, speed: 1.0, alpha: 0.2, lifeMin: 0.3, lifeMax: 0.6 });
    }

    hitImpact(position: Vec3Like, kind: 'impaled' | 'shield_broken' | 'sliced'): void {
        const color = kind === 'shield_broken' ? PALETTE.fxCyan : PALETTE.fxCrimson;
        this.spawnFlash(position, PALETTE.fxCrimson, 1.1, 0.2, 0.62);
        this.spawnFlash(position, PALETTE.fxWhite, 0.5, 0.12, 0.75);
        this.spawnRing({ position, color, startRadius: 0.15, endRadius: 1.15, duration: 0.4, opacity: 0.78 });
        this.spawnRing({ position, color: PALETTE.fxWhite, startRadius: 0.1, endRadius: 0.72, duration: 0.26, opacity: 0.55 });
        this.spawnSparks(position, {
            count: 30,
            colors: [PALETTE.fxCrimson, PALETTE.fxAmber, PALETTE.fxWhite],
            speedMin: 1.8, speedMax: 5.2, gravity: 7.5, upBias: 0.4, sizeMin: 0.05, sizeMax: 0.14,
        });
        this.spawnSmoke(position, {
            count: 8, colors: [0xf0b7c6, 0xaa6b8a, 0x6f5b8f], radius: 0.25, speed: 1.2, alpha: 0.32,
            sizeMin: 0.4, sizeMax: 0.8, lifeMin: 0.5, lifeMax: 1.0,
        });
    }

    slashWhoosh(position: Vec3Like, color: number, size: number, rotation: number, sweep: number, duration = 0.22): void {
        this.spawnSlash({ position, color, coreColor: PALETTE.fxWhite, size, rotation, sweep, duration, opacity: 0.95 });
    }

    spawnVanishBurst(position: Vec3Like, color = PALETTE.fxViolet): void {
        const [x, y, z] = toXYZ(position);
        const p: [number, number, number] = [x, y, z];
        this.spawnFlash(p, color, 1.6, 0.3, 0.7);
        this.spawnRing({ position: p, color, startRadius: 0.2, endRadius: 1.7, duration: 0.5, opacity: 0.75 });
        // 消散烟雾收小收淡，避免球体烟雾盖过蝙蝠剪影（原版为柔和贴图烟雾，Cocos 侧无贴图）
        this.spawnSmoke(p, {
            count: 7, colors: [0x4a3d85, 0x392e6e, 0x5f4ea3, 0x2c2358],
            radius: 0.4, speed: 1.4, alpha: 0.24, sizeMin: 0.28, sizeMax: 0.55, lifeMin: 0.5, lifeMax: 0.9,
        });
        this.spawnSparks(p, {
            count: 26, colors: [color, PALETTE.fxCrimson, PALETTE.fxWhite],
            speedMin: 1.2, speedMax: 4.6, gravity: 1.8, upBias: 0.4, sizeMin: 0.06, sizeMax: 0.15, lifeMin: 0.35, lifeMax: 0.8,
        });
    }
}
