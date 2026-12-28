/**
 * Tripo（AI 图生 3D）刀盾狗模型视图：高精度烘焙网格 + 贴图，蒙皮骨骼程序化姿态动画。
 * 节点朝向：模型在 .glb 中已面向 +Z、底部落在 y=0、左右已镜像（刀在屏幕左 / 盾在屏幕右，对应 STRIKE / BLOCK）。
 * 外层 group 旋转 180° 后镜头看到角色背面，与旧版程序化视图一致。
 * 骨骼（由 blender/tripo/rig_models.py 写入）：body / head / armDagger / armShield。
 */
import { Node, Prefab, Vec3, instantiate } from 'cc';
import type { EngineEvent, GameSnapshot } from '../game/types';
import { clamp01, damp, easeOutCubic, lerp, sampleKeys, smoothstep } from './easing';
import { LAYOUT } from './layout';
import { createGroup, createMeshNode, setRotation } from './cocos';
import { PALETTE } from './palette';
import { prepareTripoModel, setBoneEuler, type TripoBones } from './tripoModel';

/** 玩家视图接口（PlayerView 与 TripoPlayerView 共用）。 */
export interface PlayerViewLike {
    readonly group: Node;
    onEvent(ev: EngineEvent): void;
    resetPose(): void;
    update(dt: number, snapshot: GameSnapshot, rawTime: number): void;
    getShieldWorldPosition(out?: Vec3): Vec3;
}

const MODEL_SCALE = 0.82;
const INV_SCALE = 1 / MODEL_SCALE;

/** 受击倒地动画在 hitTimer 从 1 递减 0.42 时完成；失败结算期间把 hitTimer 锁在该值，保持倒地直到重新开局。 */
const KNOCKDOWN_PROGRESS = 0.42;
const KNOCKDOWN_HIT_TIMER = 1 - KNOCKDOWN_PROGRESS;

export class TripoPlayerView implements PlayerViewLike {
    readonly group: Node;
    private readonly rig: Node;
    private readonly model: Node;
    private readonly bones: TripoBones;
    private readonly shieldMarker: Node;
    private readonly daggerMarker: Node;
    private readonly shieldGlow: Node;
    private readonly daggerGlow: Node;
    private readonly shadow: Node;

    private time = 0;
    private blockBlend = 0;
    private blockPulse = 0;
    private hitTimer = 0;
    private flinchTimer = 0;
    private victoryTimer = 0;

    constructor(parent: Node, prefab: Prefab) {
        this.group = createGroup(parent, 'Player');
        this.group.setPosition(0, 0, LAYOUT.playerZ);
        setRotation(this.group, 0, Math.PI, 0);

        // 接地阴影
        this.shadow = createMeshNode(this.group, 'Shadow', 'cylinder', 0x02030a, [0, 0.03, 0], [1.55, 0.012, 1.3], { alpha: 150, technique: 1, unlit: true });

        this.rig = createGroup(this.group, 'Rig');

        // 实例化 Tripo 模型（关闭预烘焙骨骼动画并替换 unlit 贴图材质）
        this.model = instantiate(prefab);
        this.model.name = 'PlayerTripoModel';
        this.bones = prepareTripoModel(this.model);
        this.model.setPosition(0, 0, 0);
        this.model.setScale(MODEL_SCALE, MODEL_SCALE, MODEL_SCALE);
        this.rig.addChild(this.model);

        // 交互标记点（供特效与盾挡/攻击定位使用）；挂到对应手臂骨骼以跟随动作
        this.shieldMarker = createGroup(this.rig, 'ShieldMarker');
        this.shieldMarker.setPosition(-0.45, 0.48, 0.13);
        this.daggerMarker = createGroup(this.rig, 'DaggerMarker');
        this.daggerMarker.setPosition(0.41, 0.64, 0.15);

        // 盾/刀光晕（低透明度叠加，表现蓄力与格挡反馈）
        this.shieldGlow = createMeshNode(this.shieldMarker, 'ShieldGlow', 'sphere', PALETTE.fxCyan, [0, 0, 0], [0.95, 1.05, 0.16], { alpha: 36, technique: 2 });
        this.daggerGlow = createMeshNode(this.daggerMarker, 'DaggerGlow', 'sphere', PALETTE.fxAmber, [0, 0, 0], [0.2, 0.2, 0.2], { alpha: 44, technique: 2 });
        this.shieldGlow.active = false;
        this.daggerGlow.active = false;

        this.attachMarkerToBone(this.shieldMarker, this.bones.armShield, -0.15878, 0.11537, 0.07854);
        this.attachMarkerToBone(this.daggerMarker, this.bones.armDagger, 0.11, 0.31049, 0.10293);
    }

    /** 把标记节点挂到骨骼（局部偏移按骨骼模型坐标给出），并补偿骨骼继承的模型缩放。 */
    private attachMarkerToBone(marker: Node, bone: Node | null, x: number, y: number, z: number): void {
        if (!bone) return;
        bone.addChild(marker);
        marker.setPosition(x, y, z);
        marker.setScale(INV_SCALE, INV_SCALE, INV_SCALE);
    }

    onEvent(ev: EngineEvent): void {
        switch (ev.type) {
            case 'round_start':
                this.blockPulse = 0;
                this.hitTimer = 0;
                this.flinchTimer = 0;
                this.victoryTimer = 0;
                this.blockBlend = 0;
                break;
            case 'block_success':
                this.blockPulse = 1;
                break;
            case 'player_hit':
                this.hitTimer = 1;
                break;
            case 'sword_damage':
                this.flinchTimer = 1;
                break;
            case 'victory':
                this.victoryTimer = 1;
                break;
            default:
                break;
        }
    }

    resetPose(): void {
        this.blockPulse = 0;
        this.hitTimer = 0;
        this.flinchTimer = 0;
        this.victoryTimer = 0;
        this.blockBlend = 0;
    }

    update(dt: number, snapshot: GameSnapshot, _rawTime: number): void {
        this.time += dt;
        const t = this.time;
        this.blockPulse = Math.max(0, this.blockPulse - dt * 4.2);
        // 失败结算期间推进到完整倒地后锁住（hitTimer=0.58 → hk=0.42 → fall=1），直到 round_start/resetPose 才复位
        const defeated = snapshot.phase === 'result' && snapshot.outcome === 'defeat';
        if (this.hitTimer > 0) {
            const floor = defeated ? KNOCKDOWN_HIT_TIMER : 0;
            this.hitTimer = Math.max(floor, this.hitTimer - dt / 1.15);
        }
        if (this.flinchTimer > 0) this.flinchTimer = Math.max(0, this.flinchTimer - dt / 0.45);
        if (this.victoryTimer > 0) this.victoryTimer = Math.max(0, this.victoryTimer - dt / 1.9);

        const playing = snapshot.phase === 'playing';
        const blocking = playing && snapshot.player.blocking;
        this.blockBlend = damp(this.blockBlend, blocking ? 1 : 0, 24, dt);
        const bb = this.blockBlend;
        const th = playing ? snapshot.player.thrust : null;

        const breathe = Math.sin(t * 2.2);
        // ---------------- 根节点（整体位移/重心/后仰）----------------
        let rigY = breathe * 0.014;
        let rigZ = 0;
        let rigX = 0;
        let rigRotX = breathe * 0.012;
        let rigRotY = Math.sin(t * 0.7) * 0.025;
        let rigRotZ = Math.sin(t * 1.1) * 0.018;
        let scaleX = 1 + breathe * 0.004;
        let scaleY = 1 - breathe * 0.003;
        let glow = 0.1;

        // ---------------- 骨骼基础姿态（待机呼吸）----------------
        let bodyX = 0.03 + breathe * 0.02;
        let bodyY = Math.sin(t * 0.6) * 0.05;
        let bodyZ = Math.sin(t * 1.1) * 0.025;
        let headX = -0.04 + Math.sin(t * 2.2 + 0.4) * 0.03;
        let headY = Math.sin(t * 0.72) * 0.10;
        let headZ = 0;
        let dagX = Math.sin(t * 2.2 + 0.2) * 0.05;
        let dagY = 0;
        let dagZ = Math.sin(t * 1.3) * 0.04;
        let shX = Math.sin(t * 2.2 + 0.5) * 0.05;
        let shY = 0;
        let shZ = -Math.sin(t * 1.4) * 0.035;

        // 举盾：微微下蹲，身体向盾侧倾斜并后撤，同时举高盾牌、护在身前
        rigY = lerp(rigY, -0.035, bb);
        rigZ = lerp(rigZ, -0.06, bb);
        rigRotZ = lerp(rigRotZ, -0.09, bb);
        rigRotX = lerp(rigRotX, 0.07, bb);
        scaleX = lerp(scaleX, 1.025, bb);
        scaleY = lerp(scaleY, 0.975, bb);
        rigX = lerp(rigX, 0.04, bb);

        bodyX = lerp(bodyX, 0.18, bb);
        bodyY = lerp(bodyY, 0.14, bb);
        bodyZ = lerp(bodyZ, 0.10, bb);
        shX = lerp(shX, 0.66, bb);
        shY = lerp(shY, -0.32, bb);
        shZ = lerp(shZ, -1.45, bb);
        dagX = lerp(dagX, -0.28, bb);
        dagZ = lerp(dagZ, -0.42, bb);
        headX = lerp(headX, 0.12, bb);
        headY = lerp(headY, 0.06, bb);

        // 刺击/抢攻（经典模式）：先回臂蓄力，再转体前刺，收招带惯性
        if (th) {
            const k = th.elapsed;
            const startup = th.startup;
            const activeEnd = th.activeEnd;
            const total = th.total;
            // 根节点前冲（局部 +Z 指向敌人）
            rigZ += sampleKeys([
                [0, 0], [startup * 0.92, -0.11], [startup + 0.06, 0.34],
                [activeEnd, 0.26], [activeEnd + (total - activeEnd) * 0.5, 0.12], [total, 0],
            ] as const, k);
            rigRotX += sampleKeys([
                [0, 0], [startup * 0.92, -0.12], [startup + 0.06, 0.26],
                [activeEnd, 0.2], [total, 0],
            ] as const, k);
            rigRotY += sampleKeys([
                [0, 0], [startup * 0.92, -0.12], [startup + 0.06, 0.16], [activeEnd, 0.12], [total, 0],
            ] as const, k);
            rigY += sampleKeys([
                [0, 0], [startup * 0.92, -0.06], [startup + 0.06, 0.05], [activeEnd, 0.02], [total, 0],
            ] as const, k);
            // 手臂：蓄力回拉并外展，出刀瞬间前刺至几乎水平指向前方
            const wind = sampleKeys([[0, 0], [startup * 0.92, 1], [startup + 0.055, 0], [total, 0]], k);
            const lunge = sampleKeys([
                [0, 0], [startup * 0.92, 0], [startup + 0.055, 1], [activeEnd, 0.94],
                [activeEnd + (total - activeEnd) * 0.45, 0.38], [total, 0],
            ] as const, k);
            // 出手弧线：从后下方蓄力，向左上-前方斜刺（背视角也能看清短刀与手臂）
            dagX += sampleKeys([
                [0, 0], [startup * 0.92, -0.6], [startup + 0.055, 0.78],
                [activeEnd, 0.72], [activeEnd + (total - activeEnd) * 0.45, 0.36], [total, 0],
            ] as const, k);
            dagZ += sampleKeys([
                [0, 0], [startup * 0.92, -0.78], [startup + 0.055, 0.86],
                [activeEnd, 0.8], [activeEnd + (total - activeEnd) * 0.45, 0.38], [total, 0],
            ] as const, k);
            dagY += 0.15 * lunge;
            bodyX += sampleKeys([
                [0, 0], [startup * 0.92, -0.15], [startup + 0.06, 0.28], [activeEnd, 0.22], [total, 0],
            ] as const, k);
            bodyY += sampleKeys([
                [0, 0], [startup * 0.92, 0.24], [startup + 0.06, -0.3], [activeEnd, -0.24], [total, 0],
            ] as const, k);
            bodyZ -= 0.08 * lunge;
            shX += -0.22 * wind + 0.38 * lunge;
            shZ += 0.12 * wind - 0.36 * lunge;
            headX += 0.06 * wind - 0.1 * lunge;
            headY += 0.14 * wind - 0.2 * lunge;
            const inWindow = k >= startup - 0.02 && k < activeEnd + 0.05;
            glow = inWindow ? 1 : clamp01(lerp(0.1, 0.5, 1 - Math.abs((k - startup) / Math.max(0.01, startup))));
        }

        // 剑斗模式：化解动作（短刀拼刀 / 盾格挡），手臂朝对应方向迎击
        const def = playing ? snapshot.swordplay?.defense ?? null : null;
        if (def && def.elapsed < def.total) {
            const k = clamp01(def.elapsed / Math.max(0.01, def.total));
            const w = Math.sin(Math.min(1, k * 2.2) * Math.PI * 0.5) * (1 - smoothstep(0.68, 1, k));
            if (def.kind === 'parry') {
                if (def.direction === 'up') {
                    dagZ = lerp(dagZ, 0.92, w);
                    dagX = lerp(dagX, 0.38, w);
                    bodyX -= 0.14 * w;
                    shZ = lerp(shZ, -0.35, w * 0.6);
                } else if (def.direction === 'upLeft') {
                    dagZ = lerp(dagZ, -0.2, w);
                    dagX = lerp(dagX, 0.72, w);
                    bodyY += 0.22 * w;
                    bodyZ -= 0.13 * w;
                    shZ = lerp(shZ, -0.3, w * 0.5);
                } else {
                    dagZ = lerp(dagZ, 1.12, w);
                    dagX = lerp(dagX, 0.4, w);
                    bodyY -= 0.26 * w;
                    bodyZ += 0.13 * w;
                    shZ = lerp(shZ, -0.4, w * 0.5);
                }
                headX -= 0.1 * w;
                rigRotZ += (def.direction === 'upLeft' ? -0.18 : def.direction === 'upRight' ? 0.18 : 0) * w;
                rigZ += 0.12 * w;
                rigY += 0.03 * w;
                rigRotX -= 0.16 * w;
                glow = Math.max(glow, 0.7 * w);
            } else {
                // 盾格挡：举盾并朝来向迎上
                shZ = lerp(shZ, -1.48, w);
                shX = lerp(shX, 0.72, w);
                shY = lerp(shY, -0.32, w);
                bodyX = lerp(bodyX, 0.18, w);
                bodyZ = lerp(bodyZ, 0.11, w);
                const side = def.direction === 'downLeft' ? 1 : def.direction === 'downRight' ? -1 : 0;
                bodyY += 0.2 * side * w;
                bodyZ += 0.09 * side * w;
                shY += 0.22 * side * w;
                dagX = lerp(dagX, -0.3, w);
                dagZ = lerp(dagZ, -0.5, w);
                if (def.grade === 'miss') {
                    const j = Math.sin(k * Math.PI) * w;
                    bodyZ += Math.sin(k * Math.PI * 6) * 0.05 * j;
                    rigRotZ += Math.sin(k * Math.PI) * 0.05 * w;
                }
                headX = lerp(headX, 0.12, w);
                rigRotZ += (side !== 0 ? side * 0.22 : 0) * w;
                rigX += (side !== 0 ? side * -0.1 : 0) * w;
                rigRotX += 0.2 * w;
                rigZ -= 0.08 * w;
            }
        }

        // 剑斗盾击 / 短刀连斩
        const strike = playing ? snapshot.swordplay?.strike ?? null : null;
        if (strike) {
            const k = clamp01(strike.elapsed / Math.max(0.01, strike.total));
            if (strike.kind === 'bash') {
                const wind = smoothstep(0, 0.16, k) * (1 - smoothstep(0.24, 0.42, k));
                const shove = smoothstep(0.16, 0.38, k) * (1 - smoothstep(0.62, 1, k));
                rigZ += -0.14 * wind + 0.44 * shove;
                rigY += -0.06 * shove;
                rigRotX += -0.12 * wind + 0.3 * shove;
                rigRotZ += -0.12 * shove;
                // 盾牌先收后撞，短刀外展保持平衡
                shX += -0.8 * wind + 1.2 * shove;
                shZ += -0.42 * wind - 0.9 * shove;
                shY += -0.22 * shove;
                bodyY += 0.28 * wind - 0.34 * shove;
                bodyX += -0.12 * wind + 0.24 * shove;
                bodyZ += -0.06 * wind;
                dagX += 0.42 * wind - 0.2 * shove;
                dagZ += -0.6 * wind - 0.2 * shove;
                headX += -0.08 * wind + 0.16 * shove;
                headY += -0.16 * wind + 0.18 * shove;
                glow = Math.max(glow, 0.35 * wind);
            } else {
                const wind = smoothstep(0, 0.18, k) * (1 - smoothstep(0.3, 0.45, k));
                const sweep = smoothstep(0.22, 0.44, k) * (1 - smoothstep(0.68, 1, k));
                rigRotY += -0.35 * wind + 0.5 * sweep;
                rigRotZ += 0.16 * wind - 0.3 * sweep;
                rigZ += -0.08 * wind + 0.28 * sweep;
                rigRotX += 0.18 * sweep;
                // 短刀：反向蓄力后大幅横斩，躯干与头部联动
                dagX += -0.6 * wind + 0.72 * sweep;
                dagZ += -0.8 * wind + 1.08 * sweep;
                dagY += -0.22 * wind + 0.34 * sweep;
                bodyY += -0.28 * wind + 0.4 * sweep;
                bodyX += -0.06 * wind + 0.16 * sweep;
                bodyZ += 0.09 * wind - 0.14 * sweep;
                shX += -0.15 * wind + 0.32 * sweep;
                shZ += 0.35 * wind - 0.28 * sweep;
                headY += 0.16 * wind - 0.2 * sweep;
                headX += 0.06 * sweep;
                glow = Math.max(glow, 0.5 * sweep);
            }
        }

        // 受击后仰（剑斗扣血）
        if (this.flinchTimer > 0) {
            const f = Math.sin((1 - this.flinchTimer) * Math.PI) * this.flinchTimer;
            rigZ -= 0.12 * f;
            rigRotX -= 0.22 * f;
            rigRotZ += 0.12 * f;
            rigY += 0.02 * f;
            bodyX -= 0.28 * f;
            bodyZ += 0.1 * f;
            headX -= 0.24 * f;
            dagZ -= 0.55 * f;
            dagX -= 0.25 * f;
            shZ -= 0.45 * f;
            shX -= 0.2 * f;
        }

        if (this.blockPulse > 0) {
            const pb = this.blockPulse;
            rigZ -= Math.sin((1 - pb) * Math.PI) * 0.09 * pb;
            rigRotZ += Math.sin((1 - pb) * Math.PI) * 0.08 * pb;
            scaleX += 0.03 * pb;
            scaleY -= 0.02 * pb;
            shX -= 0.2 * pb;
            shZ -= 0.14 * pb;
            bodyX += 0.04 * pb;
        }

        if (this.hitTimer > 0) {
            const hk = 1 - this.hitTimer;
            const fall = easeOutCubic(clamp01(hk / KNOCKDOWN_PROGRESS));
            const bounce = hk < KNOCKDOWN_PROGRESS ? Math.sin((hk / KNOCKDOWN_PROGRESS) * Math.PI) * 0.14 : 0;
            rigRotX = lerp(rigRotX, -0.82, fall);
            rigZ = lerp(rigZ, -0.16, fall);
            rigY = lerp(rigY, 0.02 + bounce, fall);
            rigRotZ = lerp(rigRotZ, 0.15, fall);
            dagX = lerp(dagX, -0.95, fall);
            dagZ = lerp(dagZ, 0.55, fall);
            shX = lerp(shX, -0.85, fall);
            shZ = lerp(shZ, -0.7, fall);
            bodyX = lerp(bodyX, -0.25, fall);
            bodyY *= 1 - fall;
            bodyZ = lerp(bodyZ, 0.12, fall);
            headX = lerp(headX, -0.45, fall);
            glow = 0;
        }

        if (this.victoryTimer > 0) {
            const vk = 1 - this.victoryTimer;
            const hop = Math.abs(Math.sin(vk * Math.PI * 2.6)) * 0.28 * Math.pow(1 - vk, 0.4);
            const raise = smoothstep(0, 0.12, vk) * (1 - smoothstep(0.86, 1, vk));
            rigY += hop;
            rigRotY += Math.sin(vk * 22) * 0.08 * (1 - vk);
            rigRotZ += Math.sin(vk * 18) * 0.05;
            rigRotX = lerp(rigRotX, -0.12, raise);
            // 举刀举盾欢呼
            dagZ = lerp(dagZ, 0.95 + Math.sin(vk * 24) * 0.12, raise);
            dagX = lerp(dagX, 0.3, raise);
            dagY = lerp(dagY, Math.sin(vk * 22) * 0.2, raise);
            shZ = lerp(shZ, -0.95 - Math.sin(vk * 24 + 0.6) * 0.1, raise);
            shX = lerp(shX, 0.38, raise);
            bodyX = lerp(bodyX, -0.14, raise);
            bodyY = lerp(bodyY, Math.sin(vk * 20) * 0.1, raise);
            bodyZ = lerp(bodyZ, Math.sin(vk * 19) * 0.07, raise);
            headX = lerp(headX, -0.26, raise);
        }

        // 根节点应用
        this.rig.setPosition(rigX, rigY, rigZ);
        setRotation(this.rig, rigRotX, rigRotY, rigRotZ);
        this.rig.setScale(scaleX, scaleY, scaleX);

        // 骨骼应用
        setBoneEuler(this.bones.body, bodyX, bodyY, bodyZ);
        setBoneEuler(this.bones.head, headX, headY, headZ);
        setBoneEuler(this.bones.armDagger, dagX, dagY, dagZ);
        setBoneEuler(this.bones.armShield, shX, shY, shZ);

        // 盾与刀光晕反馈（轻量叠加，不盖住贴图细节）
        const shieldPulse = bb * 0.35 + this.blockPulse * 0.6;
        this.shieldGlow.active = shieldPulse > 0.03;
        if (this.shieldGlow.active) {
            const s = 0.85 + shieldPulse * 0.35;
            this.shieldGlow.setScale(s, s * 1.08, 0.14);
        }
        this.daggerGlow.active = glow > 0.28;
        if (this.daggerGlow.active) {
            const gs = 0.18 + glow * 0.42;
            this.daggerGlow.setScale(gs, gs, gs * 0.4);
        }
    }

    getShieldWorldPosition(out?: Vec3): Vec3 {
        const res = out ?? new Vec3();
        this.shieldMarker.getWorldPosition(res);
        return res;
    }
}
