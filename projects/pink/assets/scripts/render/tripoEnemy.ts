/**
 * Tripo 吸血鬼 BOSS 视图：高精度贴图模型 + 整体程序化姿态动画。
 * 模型在 .glb 中已面向 +Z、底部 y=0、居中；保留原 EnemyView 的状态机时序与特效接口。
 */
import { Node, Prefab, Vec3, instantiate } from 'cc';
import type { EngineEvent, GameSnapshot } from '../game/types';
import { clamp01, easeInCubic, easeInOutCubic, easeOutCubic } from './easing';
import { LAYOUT } from './layout';
import { createGroup, createMeshNode, setRotation } from './cocos';
import { PALETTE } from './palette';
import { prepareTripoModel } from './tripoModel';
import { SWORD_HIT_REACT_ANIM_SCALE, swordHitReactWeight } from './swordHitReact';

export interface EnemyViewLike {
    readonly group: Node;
    hitReactWeight: number;
    onEvent(ev: EngineEvent): void;
    reset(): void;
    update(dt: number, snapshot: GameSnapshot, rawTime: number): void;
    getBladeTip(out?: Vec3): Vec3;
    readonly isCharging: boolean;
}

export class TripoEnemyView implements EnemyViewLike {
    readonly group: Node;
    hitReactWeight = 0;

    private readonly rig: Node;
    private readonly model: Node;
    private readonly bladeTip: Node;
    private readonly chargeGlow: Node;
    private readonly chargeCore: Node;

    private time = 0;
    private vanishAge = -1;
    private vanishBurstFired = false;
    private defeatResultTime = 0;
    private counterFlash = 0;
    private lastPhase: GameSnapshot['phase'] = 'menu';
    private chargeOpacity = 0;
    private readonly onVanish?: () => void;

    constructor(parent: Node, onVanish: (() => void) | undefined, prefab: Prefab) {
        this.onVanish = onVanish;
        this.group = createGroup(parent, 'Enemy');
        this.group.setPosition(0, 0, LAYOUT.enemyZ);

        createMeshNode(this.group, 'Shadow', 'cylinder', 0x02030a, [0, 0.03, 0], [2.05, 0.012, 1.5], { alpha: 145, technique: 1, unlit: true });

        this.rig = createGroup(this.group, 'Rig');
        this.model = instantiate(prefab);
        this.model.name = 'EnemyTripoModel';
        prepareTripoModel(this.model, { colorScale: [2.25, 2.05, 1.9] });
        this.model.setPosition(0, 0, 0);
        this.rig.addChild(this.model);

        // 剑尖标记（与处理后模型最高点对齐，用于蓄力光球与火星）
        this.bladeTip = createGroup(this.rig, 'BladeTip');
        this.bladeTip.setPosition(-0.72, 1.899, 0.656);
        this.chargeGlow = createMeshNode(this.bladeTip, 'ChargeGlow', 'sphere', PALETTE.fxCrimson, [0, 0, 0], [0.02, 0.02, 0.02], { alpha: 120, technique: 1 });
        this.chargeCore = createMeshNode(this.bladeTip, 'ChargeCore', 'sphere', PALETTE.fxWhite, [0, 0, 0], [0.02, 0.02, 0.02], { alpha: 170, technique: 1 });
        this.chargeGlow.active = false;
        this.chargeCore.active = false;
    }

    onEvent(ev: EngineEvent): void {
        switch (ev.type) {
            case 'round_start':
                this.reset();
                break;
            case 'victory':
                this.vanishAge = 0;
                break;
            case 'counter_success':
                this.counterFlash = 1;
                break;
            case 'sword_combo_hit':
                this.counterFlash = ev.kind === 'bash' ? 1.15 : 1;
                break;
            case 'block_success':
                this.counterFlash = 0.35;
                break;
            default:
                break;
        }
    }

    reset(): void {
        this.vanishAge = -1;
        this.vanishBurstFired = false;
        this.defeatResultTime = 0;
        this.hitReactWeight = 0;
        this.counterFlash = 0;
        this.chargeOpacity = 0;
        this.group.active = true;
        this.rig.setScale(1, 1, 1);
        this.rig.setPosition(0, 0.035, 0);
        setRotation(this.rig, 0, 0, 0);
    }

    getBladeTip(out?: Vec3): Vec3 {
        const res = out ?? new Vec3();
        this.bladeTip.getWorldPosition(res);
        return res;
    }

    get isCharging(): boolean {
        return this.group.active && this.chargeOpacity > 0.2;
    }

    update(dt: number, snapshot: GameSnapshot, _rawTime: number): void {
        this.hitReactWeight = 0;
        this.time += dt;
        const t = this.time;
        this.counterFlash = Math.max(0, this.counterFlash - dt * 3.2);

        if (snapshot.phase === 'result' && snapshot.outcome === 'victory' && this.vanishAge >= 0) {
            this.vanishAge += dt;
            const v = clamp01(this.vanishAge / 0.46);
            if (this.vanishAge >= 0.06 && !this.vanishBurstFired) {
                this.vanishBurstFired = true;
                this.onVanish?.();
            }
            this.rig.setPosition(0, 0.35 * easeOutCubic(v) + 0.08, -0.15 * v);
            setRotation(this.rig, 0, v * 5.5, v * 0.3);
            const s = Math.max(0.001, 1 - easeInCubic(v));
            this.rig.setScale(s, s, s);
            this.group.active = v < 0.999;
            if (!this.group.active) return;
        } else if (this.vanishAge >= 0 && snapshot.phase !== 'result') {
            this.vanishAge = -1;
        }

        const phase = snapshot.phase;
        if (phase === 'result' && snapshot.outcome === 'defeat') {
            if (this.lastPhase !== 'result') this.defeatResultTime = 0;
            this.defeatResultTime += dt;
        }
        this.lastPhase = phase;

        const float = Math.sin(t * 1.9);
        const breathe = Math.sin(t * 1.9 + 0.4);
        let rigX = 0;
        let rigY = 0.035 + float * 0.028;
        let rigZ = 0;
        let rigRotX = 0.02 + breathe * 0.014;
        let rigRotY = Math.sin(t * 0.8) * 0.05;
        let rigRotZ = Math.sin(t * 0.95) * 0.02;
        let scaleX = 1;
        let scaleY = 1;
        let charge = 0;
        let chargeLine = false;
        let legBend = 0;

        const enemy = snapshot.enemy;
        const elapsed = snapshot.elapsed;

        if (phase === 'playing') {
            if (enemy.state === 'windup' && enemy.attack !== null) {
                const p = clamp01((elapsed - enemy.stateStart) / Math.max(0.001, enemy.hitAt - enemy.stateStart));
                const slow = enemy.variant === 'slow';
                const fast = enemy.variant === 'fast';
                const raiseEnd = slow ? 0.45 : fast ? 0.8 : 0.7;
                const w = easeOutCubic(clamp01(p / raiseEnd));
                const trembleStart = slow ? 0.38 : 0.62;
                const tremble = p > trembleStart ? Math.sin(t * 62) * 0.012 * clamp01((p - trembleStart) / 0.25) * (slow ? 1.35 : 1) : 0;

                if (enemy.attack === 'thrust') {
                    rigZ = -0.24 * w + tremble * 0.5;
                    rigY += -0.05 * w;
                    rigRotX = lerpTo(rigRotX, -0.2, w);
                    rigRotY = lerpTo(rigRotY, 0.14, w);
                    rigRotZ = lerpTo(rigRotZ, 0.06, w);
                    charge = w; chargeLine = true; legBend = 0.2 * w;
                } else if (enemy.attack === 'chop') {
                    rigY += 0.1 * w + tremble;
                    rigZ = -0.06 * w;
                    rigRotX = lerpTo(rigRotX, -0.18, w);
                    rigRotY = lerpTo(rigRotY, -0.06, w);
                    rigRotZ = lerpTo(rigRotZ, -0.05, w);
                    scaleY = lerpTo(scaleY, 1.025, w);
                    charge = w; legBend = 0.2 * w;
                } else if (enemy.attack === 'diagLeft') {
                    rigY += 0.06 * w;
                    rigZ = -0.08 * w;
                    rigRotZ = 0.19 * w + tremble * 0.5;
                    rigRotX = lerpTo(rigRotX, -0.12, w);
                    rigRotY = lerpTo(rigRotY, -0.2, w);
                    charge = w; legBend = 0.22 * w;
                } else if (enemy.attack === 'diagRight') {
                    rigY += 0.06 * w;
                    rigZ = -0.08 * w;
                    rigRotZ = -0.19 * w + tremble * 0.5;
                    rigRotX = lerpTo(rigRotX, -0.12, w);
                    rigRotY = lerpTo(rigRotY, 0.2, w);
                    charge = w; legBend = 0.22 * w;
                } else if (enemy.attack === 'sweepLeft') {
                    rigY += -0.09 * w + tremble * 0.5;
                    rigZ = -0.12 * w;
                    rigRotZ = 0.12 * w;
                    rigRotY = lerpTo(rigRotY, 0.28, w);
                    rigRotX = lerpTo(rigRotX, 0.08, w);
                    scaleX = lerpTo(scaleX, 1.02, w);
                    charge = w; chargeLine = true; legBend = 0.42 * w;
                } else {
                    rigY += -0.09 * w + tremble * 0.5;
                    rigZ = -0.12 * w;
                    rigRotZ = -0.12 * w;
                    rigRotY = lerpTo(rigRotY, -0.28, w);
                    rigRotX = lerpTo(rigRotX, 0.08, w);
                    scaleX = lerpTo(scaleX, 1.02, w);
                    charge = w; chargeLine = true; legBend = 0.42 * w;
                }
            } else if (enemy.state === 'recover' && enemy.attack === null && enemy.result === 'countered') {
                const recoverTotal = Math.max(0.001, enemy.until - enemy.stateStart);
                const reactElapsed = elapsed - enemy.stateStart;
                const bash = snapshot.swordplay?.strike?.kind === 'bash';
                const knock = bash ? 1.18 : 1;
                const w = swordHitReactWeight(reactElapsed, recoverTotal, SWORD_HIT_REACT_ANIM_SCALE);
                this.hitReactWeight = w;
                rigZ = -0.3 * w * knock;
                rigY += 0.07 * w;
                rigRotZ = 0.12 * w * knock;
                rigRotX = lerpTo(rigRotX, -0.28, w);
                rigRotY = lerpTo(rigRotY, 0.18, w);
                rigX = Math.sin(t * 30) * 0.015 * w;
                charge = 0; legBend = 0.16 * w;
            } else if (enemy.state === 'recover' && enemy.attack !== null) {
                const r = clamp01((elapsed - enemy.stateStart) / Math.max(0.001, enemy.until - enemy.stateStart));
                const s = 1 - easeInOutCubic(clamp01((r - 0.22) / 0.78));
                const blocked = enemy.result === 'blocked';
                const bn = blocked ? Math.pow(1 - clamp01(r / 0.8), 2) : 0;
                if (enemy.attack === 'thrust') {
                    rigZ = lerpTo(rigZ, 0.58, s) - 0.12 * bn;
                    rigY += 0.02 * s;
                    rigRotX = lerpTo(rigRotX, 0.26, s);
                    rigRotY = lerpTo(rigRotY, -0.1, s) + 0.06 * bn;
                    legBend = 0.3 * s;
                } else if (enemy.attack === 'chop') {
                    rigZ = lerpTo(rigZ, 0.44, s);
                    rigY = lerpTo(rigY, 0.02, s);
                    rigRotX = lerpTo(rigRotX, 0.3, s) - 0.1 * bn;
                    rigRotY = lerpTo(rigRotY, 0.08, s);
                    legBend = 0.34 * s;
                } else if (enemy.attack === 'diagLeft') {
                    rigZ = lerpTo(rigZ, 0.44, s);
                    rigRotZ = lerpTo(rigRotZ, -0.16, s) - 0.1 * bn;
                    rigRotX = lerpTo(rigRotX, 0.26, s);
                    rigRotY = lerpTo(rigRotY, 0.24, s);
                    legBend = 0.34 * s;
                } else if (enemy.attack === 'diagRight') {
                    rigZ = lerpTo(rigZ, 0.44, s);
                    rigRotZ = lerpTo(rigRotZ, 0.16, s) + 0.1 * bn;
                    rigRotX = lerpTo(rigRotX, 0.26, s);
                    rigRotY = lerpTo(rigRotY, -0.24, s);
                    legBend = 0.34 * s;
                } else if (enemy.attack === 'sweepLeft') {
                    rigZ = lerpTo(rigZ, 0.36, s);
                    rigY = lerpTo(rigY, 0.06, s);
                    rigRotZ = lerpTo(rigRotZ, -0.08, s);
                    rigRotY = lerpTo(rigRotY, 0.38, s);
                    rigRotX = lerpTo(rigRotX, 0.16, s);
                    legBend = 0.24 * s;
                } else {
                    rigZ = lerpTo(rigZ, 0.36, s);
                    rigY = lerpTo(rigY, 0.06, s);
                    rigRotZ = lerpTo(rigRotZ, 0.08, s);
                    rigRotY = lerpTo(rigRotY, -0.38, s);
                    rigRotX = lerpTo(rigRotX, 0.16, s);
                    legBend = 0.24 * s;
                }
            } else if (enemy.state === 'staggered') {
                const s = clamp01((elapsed - enemy.stateStart) / Math.max(0.001, enemy.until - enemy.stateStart));
                const w = 1 - easeInOutCubic(clamp01((s - 0.52) / 0.48));
                rigZ = -0.28 * w;
                rigY += 0.06 * w;
                rigRotZ = 0.12 * w;
                rigRotX = lerpTo(rigRotX, -0.26, w);
                rigRotY = lerpTo(rigRotY, -0.16, w);
                legBend = 0.15 * w;
            }
        }

        if (this.counterFlash > 0) {
            rigRotX -= 0.06 * this.counterFlash;
            rigX += Math.sin(t * 68) * 0.01 * this.counterFlash;
        }

        if (phase === 'result' && snapshot.outcome === 'defeat' && this.vanishAge < 0) {
            const k = clamp01(this.defeatResultTime / 0.4);
            const w = easeOutCubic(k);
            const laugh = Math.sin(this.defeatResultTime * 13) * 0.025 * k;
            rigY = 0.05 + Math.max(0, float) * 0.05 + laugh;
            rigZ = lerpTo(0.24, 0.05, w);
            rigRotX = lerpTo(rigRotX, -0.14, w);
            rigRotY = Math.sin(this.defeatResultTime * 6.5) * 0.05 * k;
            rigRotZ = Math.sin(this.defeatResultTime * 3.2) * 0.02 * k;
            charge = 0; legBend = 0;
        }

        // 基础悬浮 + 下蹲
        rigY += -legBend * 0.05;
        rigY += 0.03;

        this.rig.setPosition(rigX, rigY, rigZ);
        setRotation(this.rig, rigRotX, rigRotY, rigRotZ);
        this.rig.setScale(scaleX, scaleY, 1);

        this.chargeOpacity = charge;
        const pulse = 0.86 + Math.sin(t * 38) * 0.14;
        this.chargeGlow.active = charge > 0.01;
        this.chargeCore.active = charge > 0.01;
        if (charge > 0.01) {
            const gs = (0.28 + 0.64 * charge) * pulse;
            if (chargeLine) {
                this.chargeGlow.setScale(gs * 1.55 * 1.5, gs * 0.34, 0.05);
                this.chargeCore.setScale(gs * 0.9 * 1.5, gs * 0.2, 0.05);
            } else {
                this.chargeGlow.setScale(gs * 1.2, gs * 1.2, gs * 0.5);
                this.chargeCore.setScale(charge * 0.42 * pulse + 0.02, charge * 0.42 * pulse + 0.02, 0.05);
            }
        }
    }
}

function lerpTo(a: number, b: number, t: number): number {
    return a + (b - a) * t;
}
