/**
 * Tripo 吸血鬼 BOSS 视图：高精度贴图模型 + 蒙皮骨骼程序化姿态动画。
 * 模型在 .glb 中已面向 +Z、底部 y=0、居中；保留原 EnemyView 的状态机时序与特效接口。
 * 骨骼（由 blender/tripo/rig_models.py 写入）：body / head / armR（持剑臂）/ armL（爪臂）/ cape。
 */
import { Node, Prefab, Vec3, instantiate } from 'cc';
import type { EngineEvent, GameSnapshot } from '../game/types';
import { clamp01, easeInCubic, easeInOutCubic, easeOutCubic, lerp } from './easing';
import { LAYOUT } from './layout';
import { createGroup, createMeshNode, setRotation } from './cocos';
import { PALETTE } from './palette';
import { prepareTripoModel, setBoneEuler, type TripoBones } from './tripoModel';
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

/** 模型整体放大一点，让面部、披风与剑的细节在竖屏手机上更清晰。 */
const MODEL_SCALE = 1.12;

export class TripoEnemyView implements EnemyViewLike {
    readonly group: Node;
    hitReactWeight = 0;

    private readonly rig: Node;
    private readonly model: Node;
    private readonly bones: TripoBones;
    private readonly bladeTip: Node;
    private readonly armRRestPos: Vec3 | null;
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

        createMeshNode(this.group, 'Shadow', 'cylinder', 0x02030a, [0, 0.03, 0], [2.3, 0.012, 1.65], { alpha: 145, technique: 1, unlit: true });

        this.rig = createGroup(this.group, 'Rig');
        this.model = instantiate(prefab);
        this.model.name = 'EnemyTripoModel';
        // graded BaseColor 贴图 + 提亮，保证暗色场景下面部与红眼/獠牙清晰
        this.bones = prepareTripoModel(this.model, { colorScale: [2.7, 2.55, 2.45] });
        this.model.setPosition(0, 0, 0);
        this.model.setScale(MODEL_SCALE, MODEL_SCALE, MODEL_SCALE);
        this.rig.addChild(this.model);
        this.armRRestPos = this.bones.armR ? this.bones.armR.position.clone() : null;

        // 剑尖标记（跟随持剑臂 armR，用于蓄力光球与火星）
        this.bladeTip = createGroup(this.rig, 'BladeTip');
        this.bladeTip.setPosition(-0.72, 1.899, 0.656);
        this.chargeGlow = createMeshNode(this.bladeTip, 'ChargeGlow', 'sphere', PALETTE.fxCrimson, [0, 0, 0], [0.02, 0.02, 0.02], { alpha: 120, technique: 1 });
        this.chargeCore = createMeshNode(this.bladeTip, 'ChargeCore', 'sphere', PALETTE.fxWhite, [0, 0, 0], [0.02, 0.02, 0.02], { alpha: 170, technique: 1 });
        this.chargeGlow.active = false;
        this.chargeCore.active = false;
        if (this.bones.armR) {
            // armR 静止位置 (-0.26, 1.17, 0.06)，剑尖相对它 (-0.46, 0.729, 0.596)
            this.bones.armR.addChild(this.bladeTip);
            this.bladeTip.setPosition(-0.46, 0.729, 0.596);
        }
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

        // 击败消散：保留整套根节点 + 骨骼的消散姿态（之前版本会被后面的默认姿态覆盖，几乎只剩瞬移消失）
        let vanishK = 0;
        if (snapshot.phase === 'result' && snapshot.outcome === 'victory' && this.vanishAge >= 0) {
            this.vanishAge += dt;
            vanishK = clamp01(this.vanishAge / 0.46);
            if (this.vanishAge >= 0.06 && !this.vanishBurstFired) {
                this.vanishBurstFired = true;
                this.onVanish?.();
            }
            if (vanishK >= 0.999) {
                this.group.active = false;
                return;
            }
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
        // ---------------- 根节点变量 ----------------
        let rigX = 0;
        let rigY = 0.035 + float * 0.028;
        let rigZ = 0;
        let rigRotX = 0.02 + breathe * 0.014;
        let rigRotY = Math.sin(t * 0.8) * 0.05;
        let rigRotZ = Math.sin(t * 0.95) * 0.02;
        let scaleX = 1;
        let scaleY = 1;
        let charge = 0;
        let legBend = 0;

        // ---------------- 骨骼基础姿态（悬浮待机：呼吸、剑臂随动、披风飘动）----------------
        let bodyX = 0.02 + breathe * 0.018;
        let bodyY = Math.sin(t * 0.8 + 0.2) * 0.06;
        let bodyZ = Math.sin(t * 0.95) * 0.03;
        let headX = -0.04 + Math.sin(t * 1.1 + 0.5) * 0.035;
        let headY = Math.sin(t * 0.6 + 0.3) * 0.1;
        let headZ = Math.sin(t * 0.7) * 0.02;
        let armRX = 0.05 + Math.sin(t * 1.9 + 0.2) * 0.045;
        let armRY = 0;
        let armRZ = 0.03 + Math.sin(t * 1.4) * 0.035;
        let armLX = 0.05 + Math.sin(t * 1.9 + 0.8) * 0.045;
        let armLY = 0;
        let armLZ = -0.05 + Math.sin(t * 1.5 + 0.4) * 0.04;
        let capeX = 0.06 + Math.sin(t * 1.5 + 0.3) * 0.055;
        let capeY = 0;
        let capeZ = Math.sin(t * 1.1) * 0.07;
        // 持剑臂沿本地 +Z 的平移（用于突刺时把手臂/剑整体向前送出）
        let armRShiftZ = 0;

        const enemy = snapshot.enemy;
        const elapsed = snapshot.elapsed;
        const attack = enemy.attack;

        if (phase === 'playing') {
            if (enemy.state === 'windup' && attack !== null) {
                const p = clamp01((elapsed - enemy.stateStart) / Math.max(0.001, enemy.hitAt - enemy.stateStart));
                const slow = enemy.variant === 'slow';
                const fast = enemy.variant === 'fast';
                const raiseEnd = slow ? 0.45 : fast ? 0.8 : 0.7;
                const w = easeOutCubic(clamp01(p / raiseEnd));
                const trembleStart = slow ? 0.38 : 0.62;
                const shake = p > trembleStart ? clamp01((p - trembleStart) / 0.25) * (slow ? 1.35 : 1) : 0;
                const tremble = Math.sin(t * 62) * 0.012 * shake;
                const jitter = Math.sin(t * 57) * 0.035 * shake;

                if (attack === 'thrust') {
                    // 刺击起手：持剑手收到腰侧、剑身保持水平指向前方玩家（蓄势待戳，不举剑过头），左爪前探防护
                    rigZ = -0.18 * w + tremble * 0.5;
                    rigY += -0.04 * w;
                    rigRotX = lerpTo(rigRotX, -0.16, w);
                    rigRotY = lerpTo(rigRotY, 0.14, w);
                    rigRotZ = lerpTo(rigRotZ, 0.04, w);
                    armRX += 1.25 * w + jitter * 0.35;
                    armRY += 0.18 * w;
                    armRZ += 0.05 * w + jitter * 0.25;
                    armRShiftZ = -0.12 * w - tremble * 0.4;
                    armLX += -0.5 * w;
                    armLZ += 0.32 * w;
                    bodyX += -0.04 * w;
                    bodyY += 0.2 * w;
                    bodyZ += 0.04 * w;
                    headX += 0.02 * w;
                    headY += -0.18 * w;
                    capeX += 0.22 * w + jitter * 0.4;
                    capeZ += -0.14 * w;
                    charge = w; legBend = 0.22 * w;
                } else if (attack === 'chop') {
                    // 高举长剑过顶、身体后仰蓄势
                    rigY += 0.1 * w + tremble;
                    rigZ = -0.06 * w;
                    rigRotX = lerpTo(rigRotX, -0.18, w);
                    rigRotY = lerpTo(rigRotY, -0.06, w);
                    rigRotZ = lerpTo(rigRotZ, -0.05, w);
                    scaleY = lerpTo(scaleY, 1.025, w);
                    armRX += -1.25 * w + jitter * 0.6;
                    armRZ += 0.35 * w;
                    armRY += 0.1 * w;
                    armLX += -0.3 * w;
                    armLZ += 0.4 * w;
                    bodyX += -0.12 * w;
                    bodyY += -0.15 * w;
                    bodyZ += 0.06 * w;
                    headX += -0.12 * w;
                    headY += 0.06 * w;
                    capeX += 0.35 * w + jitter;
                    capeZ += -0.1 * w;
                    charge = w; legBend = 0.2 * w;
                } else if (attack === 'diagLeft') {
                    // 左上起手：剑举到左上高位，身体向左拧
                    rigY += 0.06 * w;
                    rigZ = -0.08 * w;
                    rigRotZ = 0.19 * w + tremble * 0.5;
                    rigRotX = lerpTo(rigRotX, -0.12, w);
                    rigRotY = lerpTo(rigRotY, -0.2, w);
                    armRX += -1.12 * w + jitter * 0.5;
                    armRZ += 0.55 * w;
                    armLX += -0.2 * w;
                    armLZ += 0.3 * w;
                    bodyX += -0.07 * w;
                    bodyY += 0.2 * w;
                    bodyZ += 0.1 * w;
                    headX += -0.08 * w;
                    headY += 0.1 * w;
                    capeX += 0.3 * w + jitter;
                    capeZ += 0.22 * w;
                    charge = w; legBend = 0.22 * w;
                } else if (attack === 'diagRight') {
                    // 右上起手：剑横举到右上高位，身体反向拧转
                    rigY += 0.06 * w;
                    rigZ = -0.08 * w;
                    rigRotZ = -0.19 * w + tremble * 0.5;
                    rigRotX = lerpTo(rigRotX, -0.12, w);
                    rigRotY = lerpTo(rigRotY, 0.2, w);
                    armRX += -1.05 * w + jitter * 0.5;
                    armRZ += -0.58 * w;
                    armRY += -0.15 * w;
                    armLX += 0.15 * w;
                    armLZ += -0.25 * w;
                    bodyX += -0.07 * w;
                    bodyY += -0.24 * w;
                    bodyZ += -0.1 * w;
                    headX += -0.08 * w;
                    headY += -0.12 * w;
                    capeX += 0.3 * w + jitter;
                    capeZ += -0.22 * w;
                    charge = w; legBend = 0.22 * w;
                } else if (attack === 'sweepLeft') {
                    // 左下起手：剑沉到左下低位，压低重心横向蓄力
                    rigY += -0.09 * w + tremble * 0.5;
                    rigZ = -0.12 * w;
                    rigRotZ = 0.12 * w;
                    rigRotY = lerpTo(rigRotY, 0.28, w);
                    rigRotX = lerpTo(rigRotX, 0.08, w);
                    scaleX = lerpTo(scaleX, 1.02, w);
                    armRX += 0.32 * w + jitter * 0.4;
                    armRZ += 1.15 * w;
                    armRY += 0.2 * w;
                    armLX += 0.15 * w;
                    armLZ += 0.35 * w;
                    bodyX += 0.06 * w;
                    bodyY += 0.28 * w;
                    bodyZ += 0.1 * w;
                    headX += 0.04 * w;
                    headY += 0.12 * w;
                    capeX += 0.25 * w + jitter;
                    capeZ += 0.25 * w;
                    charge = w; legBend = 0.42 * w;
                } else {
                    // sweepRight：右下起手，剑收到右侧低位
                    rigY += -0.09 * w + tremble * 0.5;
                    rigZ = -0.12 * w;
                    rigRotZ = -0.12 * w;
                    rigRotY = lerpTo(rigRotY, -0.28, w);
                    rigRotX = lerpTo(rigRotX, 0.08, w);
                    scaleX = lerpTo(scaleX, 1.02, w);
                    armRX += 1.45 * w + jitter * 0.4;
                    armRZ += 1.05 * w;
                    armRY += -0.15 * w;
                    armLX += 0.15 * w;
                    armLZ += -0.3 * w;
                    bodyX += 0.06 * w;
                    bodyY += -0.3 * w;
                    bodyZ += -0.1 * w;
                    headX += 0.04 * w;
                    headY += -0.12 * w;
                    capeX += 0.25 * w + jitter;
                    capeZ += -0.25 * w;
                    charge = w; legBend = 0.42 * w;
                }
            } else if (enemy.state === 'recover' && attack === null && enemy.result === 'countered') {
                // 被抢攻/拼刀命中：大幅后仰、双臂上扬外甩、披风炸开、头部后甩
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
                armRX += -0.95 * w * knock;
                armRZ += 0.55 * w * knock;
                armRY += 0.2 * w;
                armLX += -0.55 * w;
                armLZ += 0.55 * w;
                armLY += -0.15 * w;
                bodyX += -0.26 * w;
                bodyY += 0.18 * w;
                bodyZ += 0.14 * w;
                headX += -0.32 * w;
                headY += 0.22 * w;
                headZ += 0.1 * w;
                capeX += 0.6 * w * knock;
                capeZ += 0.3 * w;
                const jit = Math.sin(t * 58) * 0.05 * w;
                armRZ += jit;
                headY += jit * 0.6;
                bodyX += jit * 0.3;
            } else if (enemy.state === 'recover' && attack !== null) {
                const r = clamp01((elapsed - enemy.stateStart) / Math.max(0.001, enemy.until - enemy.stateStart));
                const s = 1 - easeInOutCubic(clamp01((r - 0.22) / 0.78));
                const blocked = enemy.result === 'blocked';
                const bn = blocked ? Math.pow(1 - clamp01(r / 0.8), 2) : 0;
                const bnc = bn * 0.35;

                if (attack === 'thrust') {
                    // 出招：剑尖始终指向玩家，手臂与剑整体向前“戳”出，配合身体突进；被盾挡时回弹
                    rigZ = lerpTo(rigZ, 0.58, s) - 0.12 * bn;
                    rigY += 0.02 * s;
                    rigRotX = lerpTo(rigRotX, 0.24, s);
                    rigRotY = lerpTo(rigRotY, -0.08, s) + 0.05 * bn;
                    legBend = 0.3 * s;
                    armRX += 1.0 * s - 0.22 * bnc;
                    armRZ += 0.5 * s - 0.18 * bnc;
                    armRY += 0.35 * s - 0.08 * bnc;
                    armRShiftZ = 0.26 * s - 0.16 * bnc;
                    armLX += 0.35 * s;
                    armLZ += -0.18 * s;
                    bodyX += 0.04 * s - 0.05 * bnc;
                    bodyY += 0.12 * s + 0.06 * bnc;
                    bodyZ += -0.03 * s;
                    headX += 0.02 * s;
                    headY += 0.1 * s;
                    capeX += 0.42 * s;
                    capeZ += 0.08 * s;
                } else if (attack === 'chop') {
                    rigZ = lerpTo(rigZ, 0.44, s);
                    rigY = lerpTo(rigY, 0.02, s);
                    rigRotX = lerpTo(rigRotX, 0.3, s) - 0.1 * bn;
                    rigRotY = lerpTo(rigRotY, 0.08, s);
                    legBend = 0.34 * s;
                    armRX += 1.15 * s - 0.3 * bnc;
                    armRZ += 0.55 * s - 0.15 * bnc;
                    armLX += 0.25 * s;
                    armLZ += -0.35 * s;
                    bodyX += 0.12 * s - 0.08 * bnc;
                    bodyY += 0.16 * s;
                    bodyZ += -0.04 * s;
                    headX += 0.07 * s;
                    headY += 0.06 * s;
                    capeX += 0.4 * s;
                    capeZ += -0.1 * s;
                } else if (attack === 'diagLeft') {
                    rigZ = lerpTo(rigZ, 0.44, s);
                    rigRotZ = lerpTo(rigRotZ, -0.16, s) - 0.1 * bn;
                    rigRotX = lerpTo(rigRotX, 0.26, s);
                    rigRotY = lerpTo(rigRotY, 0.24, s);
                    legBend = 0.34 * s;
                    armRX += 1.3 * s - 0.3 * bnc;
                    armRZ += 1.3 * s - 0.2 * bnc;
                    armRY += -0.1 * s;
                    armLX += 0.3 * s;
                    armLZ += -0.45 * s;
                    bodyX += 0.1 * s;
                    bodyY += -0.36 * s;
                    bodyZ += -0.12 * s;
                    headX += 0.04 * s;
                    headY += -0.2 * s;
                    capeX += 0.38 * s;
                    capeZ += -0.25 * s;
                } else if (attack === 'diagRight') {
                    rigZ = lerpTo(rigZ, 0.44, s);
                    rigRotZ = lerpTo(rigRotZ, 0.16, s) + 0.1 * bn;
                    rigRotX = lerpTo(rigRotX, 0.26, s);
                    rigRotY = lerpTo(rigRotY, -0.24, s);
                    legBend = 0.34 * s;
                    armRX += 1.3 * s - 0.3 * bnc;
                    armRZ += -0.35 * s + 0.15 * bnc;
                    armRY += -0.05 * s;
                    armLX += -0.25 * s;
                    armLZ += 0.45 * s;
                    bodyX += 0.1 * s;
                    bodyY += 0.36 * s;
                    bodyZ += 0.12 * s;
                    headX += 0.04 * s;
                    headY += 0.2 * s;
                    capeX += 0.38 * s;
                    capeZ += 0.25 * s;
                } else if (attack === 'sweepLeft') {
                    rigZ = lerpTo(rigZ, 0.36, s);
                    rigY = lerpTo(rigY, 0.06, s);
                    rigRotZ = lerpTo(rigRotZ, -0.08, s);
                    rigRotY = lerpTo(rigRotY, 0.38, s);
                    rigRotX = lerpTo(rigRotX, 0.16, s);
                    legBend = 0.24 * s;
                    armRX += -0.65 * s - 0.25 * bnc;
                    armRZ += -1.15 * s + 0.2 * bnc;
                    armRY += -0.15 * s;
                    armLX += 0.3 * s;
                    armLZ += -0.4 * s;
                    bodyX += 0.04 * s;
                    bodyY += -0.42 * s;
                    bodyZ += -0.08 * s;
                    headX += -0.05 * s;
                    headY += -0.18 * s;
                    capeX += 0.3 * s;
                    capeZ += -0.3 * s;
                } else {
                    rigZ = lerpTo(rigZ, 0.36, s);
                    rigY = lerpTo(rigY, 0.06, s);
                    rigRotZ = lerpTo(rigRotZ, 0.08, s);
                    rigRotY = lerpTo(rigRotY, -0.38, s);
                    rigRotX = lerpTo(rigRotX, 0.16, s);
                    legBend = 0.24 * s;
                    armRX += -0.9 * s - 0.25 * bnc;
                    armRZ += 0.8 * s - 0.2 * bnc;
                    armRY += 0.1 * s;
                    armLX += -0.2 * s;
                    armLZ += 0.36 * s;
                    bodyX += 0.04 * s;
                    bodyY += 0.42 * s;
                    bodyZ += 0.08 * s;
                    headX += -0.05 * s;
                    headY += 0.18 * s;
                    capeX += 0.3 * s;
                    capeZ += 0.3 * s;
                }
                if (blocked) {
                    // 被盾挡住：手腕与剑身回弹，头部轻震
                    armRX -= 0.28 * bn;
                    armRZ += 0.12 * bn;
                    bodyX -= 0.08 * bn;
                    headX -= 0.06 * bn;
                    capeX += 0.15 * bn;
                }
            } else if (enemy.state === 'staggered') {
                // 拼刀/重击后的硬直：垂剑、弓背、垂头
                const s = clamp01((elapsed - enemy.stateStart) / Math.max(0.001, enemy.until - enemy.stateStart));
                const w = 1 - easeInOutCubic(clamp01((s - 0.52) / 0.48));
                rigZ = -0.28 * w;
                rigY += 0.06 * w;
                rigRotZ = 0.12 * w;
                rigRotX = lerpTo(rigRotX, -0.26, w);
                rigRotY = lerpTo(rigRotY, -0.16, w);
                legBend = 0.15 * w;
                armRX += 0.55 * w;
                armRZ += -0.25 * w;
                armLX += 0.35 * w;
                armLZ += -0.22 * w;
                bodyX += 0.24 * w;
                bodyY += -0.1 * w;
                headX += 0.3 * w + Math.sin(t * 22) * 0.025 * w;
                headY += Math.sin(t * 17) * 0.04 * w;
                capeX += -0.12 * w;
                capeZ += Math.sin(t * 7) * 0.06 * w;
            }
        }

        // 命中反馈（拼刀命中 / 完美拼刀 / 成功格挡）：快速抖动，手臂回弹
        if (this.counterFlash > 0) {
            const cf = Math.min(1.15, this.counterFlash);
            rigRotX -= 0.06 * this.counterFlash;
            rigX += Math.sin(t * 68) * 0.01 * this.counterFlash;
            armRX += -0.3 * cf + Math.sin(t * 55) * 0.06 * cf;
            armRZ += 0.16 * cf;
            armLZ += 0.2 * cf;
            bodyX -= 0.08 * cf;
            headX -= 0.1 * cf;
            headY += Math.sin(t * 61) * 0.06 * cf;
            capeX += 0.2 * cf;
        }

        // 敌方胜利（玩家失败）：仰头狂笑，肩膀起伏、披风与剑臂随笑颤动
        if (phase === 'result' && snapshot.outcome === 'defeat' && this.vanishAge < 0) {
            const k = clamp01(this.defeatResultTime / 0.4);
            const w = easeOutCubic(k);
            const laugh = Math.sin(this.defeatResultTime * 13) * 0.025 * k;
            const laughOsc = Math.sin(this.defeatResultTime * 13);
            rigY = 0.05 + Math.max(0, float) * 0.05 + laugh;
            rigZ = lerpTo(0.24, 0.05, w);
            rigRotX = lerpTo(rigRotX, -0.14, w);
            rigRotY = Math.sin(this.defeatResultTime * 6.5) * 0.05 * k;
            rigRotZ = Math.sin(this.defeatResultTime * 3.2) * 0.02 * k;
            bodyX = lerp(bodyX, -0.16, w) + laughOsc * 0.035 * k;
            headX = lerp(headX, -0.32, w) + laughOsc * 0.1 * k;
            headY = lerp(headY, Math.sin(this.defeatResultTime * 6.5) * 0.08 * k, w);
            armRX = lerp(armRX, -0.32, w) + laughOsc * 0.06 * k;
            armRZ = lerp(armRZ, 0.18, w);
            armLX = lerp(armLX, -0.2, w);
            armLZ = lerp(armLZ, 0.3, w) + laughOsc * 0.04 * k;
            capeX = lerp(capeX, 0.35, w) + Math.sin(t * 5) * 0.08 * k;
            capeZ = lerp(capeZ, Math.sin(t * 3.2) * 0.15 * k, w);
            charge = 0; legBend = 0;
        }

        // 基础悬浮 + 下蹲
        rigY += -legBend * 0.05;
        rigY += 0.03;

        if (vanishK > 0) {
            // 击败消散：后仰张臂、披风炸开、旋转上浮缩小
            const ev = easeOutCubic(vanishK);
            rigZ = -0.15 * vanishK;
            rigY = 0.035 + 0.35 * ev + 0.08;
            rigRotX = lerp(rigRotX, -0.35, ev);
            rigRotY = vanishK * 5.5;
            rigRotZ = vanishK * 0.3;
            scaleX = Math.max(0.001, 1 - easeInCubic(vanishK));
            scaleY = scaleX;
            armRX += -0.9 * ev;
            armRZ += 0.5 * ev;
            armLX += -0.6 * ev;
            armLZ += 0.65 * ev;
            bodyX += -0.22 * ev;
            bodyY += Math.sin(vanishK * 18) * 0.12 * ev;
            headX += -0.35 * ev;
            headY += Math.sin(vanishK * 22) * 0.12 * ev;
            capeX += 1.1 * ev;
            capeZ += 0.2 * ev;
            charge = 0;
        }

        this.rig.setPosition(rigX, rigY, rigZ);
        setRotation(this.rig, rigRotX, rigRotY, rigRotZ);
        this.rig.setScale(scaleX, scaleY, vanishK > 0 ? scaleX : 1);

        setBoneEuler(this.bones.body, bodyX, bodyY, bodyZ);
        setBoneEuler(this.bones.head, headX, headY, headZ);
        setBoneEuler(this.bones.armR, armRX, armRY, armRZ);
        setBoneEuler(this.bones.armL, armLX, armLY, armLZ);
        setBoneEuler(this.bones.cape, capeX, capeY, capeZ);
        if (this.bones.armR && this.armRRestPos) {
            this.bones.armR.setPosition(this.armRRestPos.x, this.armRRestPos.y, this.armRRestPos.z + armRShiftZ);
        }

        this.chargeOpacity = charge;
        const pulse = 0.86 + Math.sin(t * 38) * 0.14;
        this.chargeGlow.active = charge > 0.01;
        this.chargeCore.active = charge > 0.01;
        if (charge > 0.01) {
            // 剑尖凝聚的血色光球：随剑臂移动，尺寸保持紧凑，不遮挡角色
            const gs = (0.28 + 0.64 * charge) * pulse;
            this.chargeGlow.setScale(gs * 0.92, gs * 0.92, gs * 0.42);
            this.chargeCore.setScale(charge * 0.36 * pulse + 0.03, charge * 0.36 * pulse + 0.03, 0.05);
        }
    }
}

function lerpTo(a: number, b: number, t: number): number {
    return a + (b - a) * t;
}
