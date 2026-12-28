/**
 * Cocos 3D 渲染调度：相机运动/震动/顿帧冲击感、角色动画、世界场景与特效。
 * 对齐原 projects/game/src/render/GameRenderer.ts 的镜头与事件特效逻辑。
 */
import { Camera, Color, Layers, Node, Prefab, Vec3, view } from 'cc';
import type { EngineEvent, GameSnapshot } from '../game/types';
import { clamp01, damp, lerp, smoothstep } from './easing';
import { EnemyView } from './enemy';
import { TripoEnemyView, type EnemyViewLike } from './tripoEnemy';
import { Effects } from './effects';
import { LAYOUT } from './layout';
import { PALETTE } from './palette';
import { PlayerView } from './player';
import { TripoPlayerView, type PlayerViewLike } from './tripoPlayer';
import { WorldView } from './world';
import { createGroup } from './cocos';

export interface RenderModels {
    player?: Prefab | null;
    enemy?: Prefab | null;
}

export interface ScreenPoint {
    x: number;
    y: number;
}

export class GameRenderer {
    readonly cameraNode: Node;
    readonly camera: Camera;
    readonly effects: Effects;
    readonly player: PlayerViewLike;
    readonly enemy: EnemyViewLike;
    readonly worldRoot: Node;

    private readonly world: WorldView;
    private readonly baseFov = 38;
    private readonly baseTarget = new Vec3(0, 1.02, -0.08);
    private readonly baseDir = new Vec3(0, 0.42, 0.907).normalize();
    private readonly camRight = new Vec3(1, 0, 0);
    private readonly camUp = new Vec3(0, 0.907, -0.42).normalize();

    private width = 1;
    private height = 1;
    private aspect = 1;
    private baseDist = 8.5;
    private time = 0;
    private trauma = 0;
    private punch = 0;
    private menuBlend = 0;
    private resultBlend = 0;
    private chargeAcc = 0;
    private lastSnapshot: GameSnapshot | null = null;
    private readonly tmpA = new Vec3();
    private readonly tmpB = new Vec3();

    constructor(sceneRoot: Node, uiCamera: Camera | null, models: RenderModels = {}) {
        if (uiCamera) {
            uiCamera.clearFlags = Camera.ClearFlag.DEPTH_ONLY;
            uiCamera.priority = 1;
            uiCamera.visibility = Layers.Enum.UI_2D | Layers.Enum.UI_3D;
        }

        this.cameraNode = new Node('Main3DCamera');
        this.cameraNode.layer = Layers.Enum.DEFAULT;
        sceneRoot.addChild(this.cameraNode);
        this.cameraNode.setPosition(0, 8, 8);
        const camera = this.cameraNode.addComponent(Camera);
        camera.projection = Camera.ProjectionType.PERSPECTIVE;
        camera.fov = this.baseFov;
        camera.near = 0.1;
        camera.far = 140;
        camera.clearFlags = Camera.ClearFlag.SOLID_COLOR;
        camera.clearColor = new Color(5, 9, 24, 255);
        camera.visibility = Layers.Enum.DEFAULT;
        camera.priority = 0;
        this.camera = camera;

        this.worldRoot = createGroup(sceneRoot, 'GameWorld');
        this.effects = new Effects(this.worldRoot);
        if (models.player) {
            try {
                this.player = new TripoPlayerView(this.worldRoot, models.player);
            } catch (err) {
                console.warn('[GameRenderer] Tripo 玩家模型初始化失败，回退程序化模型：', err);
                this.player = new PlayerView(this.worldRoot);
            }
        } else {
            this.player = new PlayerView(this.worldRoot);
        }
        const onEnemyVanish = (): void => {
            const p = new Vec3(0, 1.15, LAYOUT.enemyZ);
            this.effects.spawnVanishBurst(p, PALETTE.fxViolet);
            this.effects.spawnBats(p, 18);
            this.addTrauma(0.18);
        };
        if (models.enemy) {
            try {
                this.enemy = new TripoEnemyView(this.worldRoot, onEnemyVanish, models.enemy);
            } catch (err) {
                console.warn('[GameRenderer] Tripo 敌方模型初始化失败，回退程序化模型：', err);
                this.enemy = new EnemyView(this.worldRoot, onEnemyVanish);
            }
        } else {
            this.enemy = new EnemyView(this.worldRoot, onEnemyVanish);
        }
        this.world = new WorldView(this.worldRoot, this.effects);
        this.resize();
    }

    resize(): void {
        const size = view.getVisibleSize();
        const w = Math.max(1, size.width);
        const h = Math.max(1, size.height);
        this.width = w;
        this.height = h;
        this.aspect = w / h;
        const visibleHeight = this.aspect >= 1.1 ? 5.1 : Math.max(6.4, 3.25 / this.aspect);
        this.baseDist = visibleHeight / (2 * Math.tan((this.baseFov * Math.PI) / 360));
        this.updateCamera(0);
    }

    get cameraAspect(): number {
        return this.aspect;
    }

    vec3(v: readonly [number, number, number]): Vec3 {
        return new Vec3(v[0], v[1], v[2]);
    }

    getCameraPosition(): { x: number; y: number; z: number } {
        const p = this.cameraNode.position;
        return { x: p.x, y: p.y, z: p.z };
    }

    setViewSize(width: number, height: number): void {
        if (!(width > 0) || !(height > 0)) return;
        this.width = width;
        this.height = height;
        this.aspect = width / height;
        const visibleHeight = this.aspect >= 1.1 ? 5.1 : Math.max(6.4, 3.25 / this.aspect);
        this.baseDist = visibleHeight / (2 * Math.tan((this.baseFov * Math.PI) / 360));
        this.updateCamera(0);
    }

    private updateCamera(dt: number): void {
        const snap = this.lastSnapshot;
        const phase = snap?.phase ?? 'menu';
        this.menuBlend = damp(this.menuBlend, phase === 'menu' || phase === 'countdown' ? 1 : 0, 2.4, dt);
        this.resultBlend = damp(this.resultBlend, phase === 'result' ? 1 : 0, 2.8, dt);
        this.trauma = Math.max(0, this.trauma - dt * 1.75);
        this.punch = Math.max(0, this.punch - dt * 5.2);

        const shake = this.trauma * this.trauma;
        const t = this.time;
        const dist = this.baseDist * (0.9 + 0.1 * this.menuBlend - 0.045 * this.resultBlend - 0.03 * this.punch);
        const target = this.tmpA.set(
            this.baseTarget.x + Math.sin(t * 0.31) * 0.42 * this.menuBlend,
            this.baseTarget.y + 0.12 * this.menuBlend + 0.02 * Math.sin(t * 0.5) + 0.05 * this.resultBlend,
            this.baseTarget.z,
        );
        const dir = this.tmpB.set(this.baseDir.x, this.baseDir.y + 0.07 * this.menuBlend, this.baseDir.z).normalize();

        const sx = Math.sin(t * 73.1) * 0.6 + Math.sin(t * 41.7 + 1.3) * 0.4;
        const sy = Math.sin(t * 67.3 + 0.8) * 0.6 + Math.sin(t * 37.9 + 2.1) * 0.4;

        const px = target.x + dir.x * dist + this.camRight.x * (sx * 0.085 * shake + Math.sin(t * 0.37) * 0.05 * this.menuBlend) + this.camUp.x * (sy * 0.07 * shake + Math.sin(t * 0.52) * 0.025);
        const py = target.y + dir.y * dist + this.camRight.y * (sx * 0.085 * shake + Math.sin(t * 0.37) * 0.05 * this.menuBlend) + this.camUp.y * (sy * 0.07 * shake + Math.sin(t * 0.52) * 0.025);
        const pz = target.z + dir.z * dist + this.camRight.z * (sx * 0.085 * shake + Math.sin(t * 0.37) * 0.05 * this.menuBlend) + this.camUp.z * (sy * 0.07 * shake + Math.sin(t * 0.52) * 0.025);
        this.cameraNode.setPosition(px, py, pz);

        const look = new Vec3(target.x + sx * 0.025 * shake, target.y + sy * 0.02 * shake, target.z);
        this.cameraNode.lookAt(look, Vec3.UNIT_Y);

        const fov = this.baseFov - this.punch * 1.9;
        if (Math.abs(this.camera.fov - fov) > 0.001) {
            this.camera.fov = fov;
        }
    }

    addTrauma(amount: number): void {
        this.trauma = clamp01(this.trauma + amount);
    }

    addPunch(amount: number): void {
        this.punch = clamp01(Math.max(this.punch, amount));
    }

    /** 世界坐标 → 屏幕百分比（原点左上角，x/y 0..100）。 */
    project(world: Vec3): ScreenPoint {
        const out = new Vec3();
        this.camera.worldToScreen(world, out);
        const pixel = view.getVisibleSizeInPixel();
        const w = Math.max(1, pixel.width);
        const h = Math.max(1, pixel.height);
        return { x: (out.x / w) * 100, y: (1 - out.y / h) * 100 };
    }

    resetRound(): void {
        this.effects.clear();
        this.player.resetPose();
        this.enemy.reset();
        this.trauma = 0;
        this.punch = 0;
        this.chargeAcc = 0;
        this.resultBlend = 0;
        this.lastSnapshot = null;
    }

    handleEvent(ev: EngineEvent, snapshot: GameSnapshot): void {
        this.player.onEvent(ev);
        this.enemy.onEvent(ev);
        switch (ev.type) {
            case 'round_start':
                this.effects.clear();
                break;
            case 'player_thrust_start':
                this.effects.spawnSmoke(new Vec3(0, 0.12, LAYOUT.playerZ - 0.3), {
                    count: 3, colors: [0x7c89b8, 0x9aa7d6], radius: 0.15, speed: 0.7, alpha: 0.2,
                    sizeMin: 0.2, sizeMax: 0.4, lifeMin: 0.25, lifeMax: 0.5,
                });
                break;
            case 'player_thrust_swing':
                if (!ev.counter) {
                    this.effects.spawnStreak({
                        from: new Vec3(0.22, 0.86, LAYOUT.playerZ - 0.35),
                        to: new Vec3(0.02, 1.12, LAYOUT.clashZ - 0.25),
                        color: PALETTE.fxGold, width: 0.22, duration: 0.17, opacity: 0.9,
                    });
                    this.effects.spawnSlash({
                        position: new Vec3(0.04, 1.02, LAYOUT.clashZ - 0.1),
                        color: PALETTE.fxAmber, size: 0.55, rotation: -0.5, sweep: 0.9, duration: 0.2, opacity: 0.75,
                    });
                    this.addPunch(0.12);
                }
                break;
            case 'block_success': {
                const contact = this.player.getShieldWorldPosition(new Vec3());
                contact.x += 0.12; contact.y += 0.08; contact.z -= 0.12;
                this.effects.blockImpact(contact, true);
                this.addTrauma(0.26);
                this.addPunch(0.62);
                break;
            }
            case 'counter_success': {
                const pos = new Vec3(0.0, 1.18, LAYOUT.enemyZ + 0.12);
                this.effects.counterImpact(pos, 1);
                this.effects.spawnStreak({
                    from: new Vec3(0.26, 0.9, LAYOUT.playerZ - 0.45),
                    to: new Vec3(0.02, 1.28, LAYOUT.enemyZ + 0.2),
                    color: PALETTE.fxGold, width: 0.45, duration: 0.22, opacity: 1,
                });
                this.addTrauma(0.3);
                this.addPunch(0.9);
                break;
            }
            case 'player_hit': {
                const pos = new Vec3();
                if (ev.reason === 'shield_broken') {
                    this.player.getShieldWorldPosition(pos);
                    pos.z -= 0.15; pos.y += 0.1;
                } else if (ev.reason === 'impaled') {
                    pos.set(0.05, 0.95, LAYOUT.playerZ - 0.22);
                } else {
                    pos.set(0.05, 1.05, LAYOUT.playerZ - 0.15);
                }
                this.effects.hitImpact(pos, ev.reason);
                if (ev.reason !== 'impaled') {
                    const center = new Vec3(0.02, 1.12, LAYOUT.playerZ - 0.38);
                    this.effects.spawnSlash({
                        position: center, color: PALETTE.fxCrimson, coreColor: PALETTE.fxWhite,
                        size: 1.16, rotation: 0.32, sweep: -1.45, duration: 0.3, opacity: 0.9,
                    });
                    this.effects.spawnStreak({
                        from: new Vec3(-0.3, 1.95, LAYOUT.playerZ - 0.5),
                        to: new Vec3(0.25, 0.3, LAYOUT.playerZ - 0.25),
                        color: PALETTE.fxCrimson, width: 0.34, duration: 0.26,
                    });
                    this.effects.spawnSmoke(new Vec3(0, 0.1, LAYOUT.playerZ - 0.2), {
                        count: 7, colors: [0x6f5b8f, 0x57467a, 0x9a86c4], radius: 0.35, speed: 1.3, alpha: 0.32,
                        sizeMin: 0.35, sizeMax: 0.75, lifeMin: 0.5, lifeMax: 1.0,
                    });
                } else {
                    this.effects.spawnStreak({
                        from: new Vec3(-0.08, 1.0, LAYOUT.enemyZ + 0.45),
                        to: new Vec3(0.05, 0.98, LAYOUT.playerZ - 0.2),
                        color: PALETTE.fxCrimson, width: 0.26, duration: 0.24,
                    });
                }
                this.addTrauma(0.62);
                this.addPunch(1);
                break;
            }
            case 'sword_parry': {
                const contact = ev.grade === 'perfect'
                    ? new Vec3(0.02, ev.attack === 'thrust' || ev.attack === 'sweepLeft' || ev.attack === 'sweepRight' ? 1.02 : 1.45, LAYOUT.clashZ - 0.18)
                    : this.player.getShieldWorldPosition(new Vec3());
                this.effects.blockImpact(contact, ev.grade === 'perfect');
                this.effects.spawnSparks(contact, {
                    count: ev.grade === 'perfect' ? 16 : 8,
                    colors: ev.grade === 'perfect' ? [PALETTE.fxGold, PALETTE.fxAmber, PALETTE.fxWhite] : [PALETTE.fxCyan, PALETTE.fxWhite],
                    speedMin: 0.6, speedMax: ev.grade === 'perfect' ? 3.4 : 2.0, gravity: -1.2,
                    sizeMin: 0.05, sizeMax: ev.grade === 'perfect' ? 0.16 : 0.11,
                    lifeMin: 0.2, lifeMax: ev.grade === 'perfect' ? 0.6 : 0.4,
                    spreadX: 0.16, spreadZ: 0.12, upBias: 0.4,
                });
                if (ev.grade === 'perfect') {
                    this.effects.spawnSparks(contact, {
                        count: 12, colors: [PALETTE.fxCrimson, 0xffd7a0], speedMin: 0.8, speedMax: 2.6,
                        gravity: -0.6, sizeMin: 0.05, sizeMax: 0.13, lifeMin: 0.2, lifeMax: 0.5,
                        spreadX: 0.22, spreadZ: 0.16, upBias: 0.7,
                    });
                    this.addTrauma(0.34);
                    this.addPunch(0.8);
                } else {
                    this.addTrauma(0.18);
                    this.addPunch(0.42);
                }
                break;
            }
            case 'enemy_staggered': {
                const pos = new Vec3(0, 1.2, LAYOUT.enemyZ + 0.15);
                this.effects.spawnVanishBurst(pos);
                this.addTrauma(0.14);
                break;
            }
            case 'sword_combo_hit': {
                const pos = new Vec3(0.0, 1.18, LAYOUT.enemyZ + 0.2);
                if (ev.kind === 'slash') {
                    this.effects.spawnStreak({
                        from: new Vec3(0.3, 0.95, LAYOUT.playerZ - 0.4),
                        to: new Vec3(0.02, 1.26, LAYOUT.enemyZ + 0.25),
                        color: PALETTE.fxGold, width: 0.34, duration: 0.18, opacity: 0.95,
                    });
                    this.effects.spawnSlash({
                        position: pos, color: PALETTE.fxAmber, coreColor: PALETTE.fxWhite, size: 0.95,
                        rotation: -0.6 + ev.hits * 0.5, sweep: 1.2, duration: 0.22, opacity: 0.9,
                    });
                } else {
                    this.effects.counterImpact(pos, 0.8);
                }
                this.effects.spawnSparks(pos, {
                    count: 9, colors: [PALETTE.fxCrimson, PALETTE.fxAmber, PALETTE.fxWhite], speedMin: 0.6, speedMax: 2.4,
                    gravity: -1.4, sizeMin: 0.05, sizeMax: 0.13, lifeMin: 0.2, lifeMax: 0.45,
                    spreadX: 0.2, spreadZ: 0.15, upBias: 0.6,
                });
                this.addTrauma(0.2);
                this.addPunch(0.55);
                break;
            }
            case 'sword_damage': {
                const pos = new Vec3(0.05, 1.0, LAYOUT.playerZ - 0.2);
                this.effects.hitImpact(pos, ev.reason);
                this.effects.spawnSlash({
                    position: new Vec3(0.02, 1.05, LAYOUT.playerZ - 0.35), color: PALETTE.fxCrimson, coreColor: PALETTE.fxWhite, size: 0.9,
                    rotation: ev.attack === 'diagLeft' ? -0.7 : ev.attack === 'diagRight' ? 0.7 : ev.attack === 'sweepLeft' ? 1.2 : ev.attack === 'sweepRight' ? -1.2 : 0.25,
                    sweep: ev.attack === 'sweepLeft' ? 1.4 : ev.attack === 'sweepRight' ? -1.4 : -1.2,
                    duration: 0.26, opacity: 0.85,
                });
                this.addTrauma(0.5);
                this.addPunch(0.8);
                break;
            }
            case 'victory':
                this.addPunch(0.35);
                this.addTrauma(0.12);
                break;
            case 'defeat':
                this.addTrauma(0.25);
                break;
            default:
                break;
        }
        void snapshot;
    }

    update(dt: number, snapshot: GameSnapshot): void {
        this.time += dt;
        this.lastSnapshot = snapshot;
        this.player.update(dt, snapshot, this.time);
        this.enemy.update(dt, snapshot, this.time);
        this.world.update(dt, this.time, snapshot);

        if (snapshot.phase === 'playing' && snapshot.enemy.state === 'windup') {
            this.chargeAcc += dt;
            const heavy = snapshot.enemy.attack !== 'thrust';
            const interval = heavy ? 0.045 : 0.06;
            if (this.chargeAcc >= interval) {
                this.chargeAcc = 0;
                const tip = this.enemy.getBladeTip(new Vec3());
                this.effects.spawnSparks(tip, {
                    count: heavy ? 3 : 2,
                    colors: [PALETTE.fxCrimson, PALETTE.fxAmber, 0xff9db0],
                    speedMin: 0.3, speedMax: 1.3, gravity: -0.6,
                    sizeMin: 0.05, sizeMax: 0.12, lifeMin: 0.25, lifeMax: 0.5,
                    spreadX: 0.08, spreadZ: 0.08, upBias: 0.5,
                });
            }
        } else {
            this.chargeAcc = 0;
        }

        this.updateCamera(dt);
        this.effects.update(dt);
    }

    /** 仅保持画面（暂停时由 Cocos 自动渲染，无需手动 render）。 */
    renderOnly(): void {
        void lerp;
        void smoothstep;
    }
}
