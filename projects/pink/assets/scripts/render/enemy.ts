/**
 * 敌方吸血鬼（Cocos 3D 版）：程序化 primitive 模型 + 程序化动作。
 * 本地朝向 +Z（正对镜头与玩家）；六种招式前摇/出招、硬直、受击后仰与胜利消散对齐原 projects/game/src/render/enemy.ts。
 */
import { Node, Prefab, Vec3 } from 'cc';
import type { EngineEvent, GameSnapshot } from '../game/types';
import { clamp01, easeInCubic, easeInOutCubic, easeOutCubic } from './easing';
import { LAYOUT } from './layout';
import { createCustomMeshNode, createGroup, createMeshNode, setRotation } from './cocos';
import { instantiateBlenderModel, requireNode, type BlenderModel } from './blenderModel';
import { getCapeMesh, getQuadMesh } from './geometry';
import { PALETTE } from './palette';
import { SWORD_HIT_REACT_ANIM_SCALE, swordHitReactWeight } from './swordHitReact';

const CAPE_MESH = getCapeMesh('vampire-cape', 1.12, 1.22, 6, 8, 0.19);
const CAPE_LINING = getCapeMesh('vampire-cape-lining', 0.98, 1.16, 6, 8, 0.19);
function collarQuad(side: number, inset: number, dz: number) {
    const base: Array<[number, number, number]> = [
        [side * 0.085, 0.46, -0.13],
        [side * 0.33, 0.4, -0.03],
        [side * 0.61, 0.97, -0.06],
        [side * 0.205, 0.86, -0.22],
    ];
    const cx = base.reduce((s, p) => s + p[0], 0) / 4;
    const cy = base.reduce((s, p) => s + p[1], 0) / 4;
    const cz = base.reduce((s, p) => s + p[2], 0) / 4;
    return base.map((p) => [p[0] + (cx - p[0]) * inset, p[1] + (cy - p[1]) * inset, p[2] + (cz - p[2]) * inset + dz]);
}

export class EnemyView {
    readonly group: Node;

    private rig!: Node;
    private body!: Node;
    private head!: Node;
    private cape!: Node;
    private collar!: Node;
    private shoulderR!: Node;
    private forearmR!: Node;
    private wristR!: Node;
    private shoulderL!: Node;
    private forearmL!: Node;
    private handL!: Node;
    private legL!: Node;
    private legR!: Node;
    private bladeTip!: Node;
    private chargeGlow!: Node;
    private chargeCore!: Node;

    private time = 0;
    private vanishAge = -1;
    private vanishBurstFired = false;
    private defeatResultTime = 0;
    private counterFlash = 0;
    private lastPhase: GameSnapshot['phase'] = 'menu';
    private chargeOpacity = 0;
    private onVanish?: () => void;
    hitReactWeight = 0;

    constructor(parent: Node, onVanish?: () => void, prefab?: Prefab | null) {
        this.onVanish = onVanish;
        this.group = createGroup(parent, 'Enemy');
        this.group.setPosition(0, 0, LAYOUT.enemyZ);

        createMeshNode(this.group, 'Shadow', 'cylinder', 0x02030a, [0, 0.03, 0], [1.9, 0.012, 1.35], { alpha: 145, technique: 1, unlit: true });

        let built = false;
        if (prefab) {
            try {
                built = this.buildFromBlender(prefab);
            } catch (err) {
                console.warn('[EnemyView] Blender 模型绑定失败，回退到程序化模型：', err);
            }
        }
        if (!built) {
            this.buildProcedural();
        }
    }

    /** 使用 Blender 导出的吸血鬼模型节点作为 rig；动作逻辑不变。 */
    private buildFromBlender(prefab: Prefab): boolean {
        const model: BlenderModel = instantiateBlenderModel(prefab, this.group, 'EnemyModel');
        const n = model.nodes;
        this.rig = requireNode(n, 'Rig');
        this.legL = requireNode(n, 'LegL');
        this.legR = requireNode(n, 'LegR');
        this.body = requireNode(n, 'Body');
        this.head = requireNode(n, 'Head');
        this.collar = requireNode(n, 'Collar');
        this.cape = requireNode(n, 'Cape');
        this.shoulderR = requireNode(n, 'ShoulderR');
        this.forearmR = requireNode(n, 'ForearmR');
        this.wristR = requireNode(n, 'WristR');
        this.bladeTip = requireNode(n, 'BladeTip');
        this.shoulderL = requireNode(n, 'ShoulderL');
        this.forearmL = requireNode(n, 'ForearmL');
        this.handL = requireNode(n, 'HandL');

        this.rig.setPosition(0, 0, 0);
        this.legL.setPosition(0.105, 0.82, 0);
        this.legR.setPosition(-0.105, 0.82, 0);
        this.body.setPosition(0, 0.84, 0);
        this.head.setPosition(0, 0.56, 0.02);
        this.collar.setPosition(0, 0, -0.02);
        this.cape.setPosition(0, 0.46, -0.07);
        this.shoulderR.setPosition(-0.225, 0.42, 0);
        this.forearmR.setPosition(0, -0.175, 0);
        this.wristR.setPosition(0, -0.16, 0);
        this.bladeTip.setPosition(0, -1.085, 0);
        this.shoulderL.setPosition(0.225, 0.42, 0);
        this.forearmL.setPosition(0, -0.175, 0);
        this.handL.setPosition(0, -0.17, 0);

        this.chargeGlow = createMeshNode(this.bladeTip, 'ChargeGlow', 'sphere', PALETTE.fxCrimson, [0, 0, 0], [0.02, 0.02, 0.02], { alpha: 120, technique: 1 });
        this.chargeCore = createMeshNode(this.bladeTip, 'ChargeCore', 'sphere', PALETTE.fxWhite, [0, 0, 0], [0.02, 0.02, 0.02], { alpha: 170, technique: 1 });
        this.chargeGlow.active = false;
        this.chargeCore.active = false;
        return true;
    }

    private buildProcedural(): void {
        this.rig = createGroup(this.group, 'Rig');

        const SKIN = PALETTE.vampireSkin;
        const SKIN_SHADE = PALETTE.vampireSkinShade;
        const HAIR = PALETTE.vampireHair;
        const SUIT = PALETTE.vampireSuit;
        const SUIT_LIGHT = PALETTE.vampireSuitLight;
        const CAPE = 0x140d24;
        const LINING = 0x74142f;
        const RED = PALETTE.vampireRed;
        const BOOT = 0x18122c;
        const GOLD = PALETTE.brass;
        const FANG = PALETTE.vampireFang;

        // 腿与尖头靴
        for (const [side, leg] of [[1, 'LegL'], [-1, 'LegR']] as const) {
            const node = createGroup(this.rig, leg);
            node.setPosition(side * 0.105, 0.82, 0);
            createMeshNode(node, 'Suit', 'cylinder', SUIT, [0, -0.26, 0], [0.132, 0.42, 0.132]);
            createMeshNode(node, 'Boot', 'cylinder', BOOT, [0, -0.56, 0], [0.14, 0.22, 0.14]);
            createMeshNode(node, 'Shoe', 'cone', BOOT, [0, -0.74, 0.12], [0.15, 0.3, 0.12], { euler: [Math.PI / 2 + 0.18, 0, 0] });
            createMeshNode(node, 'Ankle', 'sphere', BOOT, [0, -0.73, 0], [0.14, 0.14, 0.14]);
            if (side > 0) (this as unknown as { legL: Node }).legL = node;
            else (this as unknown as { legR: Node }).legR = node;
        }
        // 上面的 as 赋值只作占位，实际引用在下方绑定（保持 TS 只读字段初始化）
        this.legL = this.rig.getChildByName('LegL')!;
        this.legR = this.rig.getChildByName('LegR')!;

        // 躯干
        this.body = createGroup(this.rig, 'Body');
        this.body.setPosition(0, 0.84, 0);
        createMeshNode(this.body, 'Torso', 'cylinder', SUIT, [0, 0.25, 0], [0.35, 0.52, 0.29]);
        createMeshNode(this.body, 'Vest', 'box', LINING, [0, 0.25, 0.135], [0.15, 0.38, 0.045], { euler: [-0.03, 0, 0] });
        createMeshNode(this.body, 'Shirt', 'box', FANG, [0, 0.33, 0.142], [0.07, 0.2, 0.052], { euler: [-0.03, 0, 0] });
        createMeshNode(this.body, 'Cravat', 'sphere', RED, [0, 0.5, 0.14], [0.13, 0.1, 0.06]);
        createMeshNode(this.body, 'Brooch', 'cylinder', GOLD, [0, 0.27, 0.175], [0.104, 0.03, 0.104], { euler: [Math.PI / 2, 0, 0] });
        createMeshNode(this.body, 'BroochGem', 'sphere', RED, [0, 0.27, 0.197], [0.064, 0.064, 0.064]);
        createMeshNode(this.body, 'Belt', 'cylinder', 0x140f26, [0, 0.02, 0], [0.36, 0.06, 0.36]);
        createMeshNode(this.body, 'PadL', 'sphere', SUIT_LIGHT, [0.225, 0.42, 0], [0.198, 0.153, 0.18]);
        createMeshNode(this.body, 'PadR', 'sphere', SUIT_LIGHT, [-0.225, 0.42, 0], [0.198, 0.153, 0.18]);

        // 高领与披风（曲面披风 + 四边形高领，双面材质）
        this.collar = createGroup(this.body, 'Collar');
        this.collar.setPosition(0, 0, -0.02);
        for (const side of [1, -1]) {
            const outer = collarQuad(side, 0, 0);
            const inner = collarQuad(side, 0.14, 0.022);
            createCustomMeshNode(
                this.collar, `CollarOuter${side}`,
                getQuadMesh(`collar-o-${side}`, outer[0], outer[1], outer[2], outer[3]),
                CAPE, [0, 0, 0], 1, { technique: 3 },
            );
            createCustomMeshNode(
                this.collar, `CollarInner${side}`,
                getQuadMesh(`collar-i-${side}`, inner[0], inner[1], inner[2], inner[3]),
                LINING, [0, 0, 0], 1, { technique: 3 },
            );
        }
        this.cape = createGroup(this.body, 'Cape');
        this.cape.setPosition(0, 0.46, -0.07);
        createCustomMeshNode(this.cape, 'CapeMesh', CAPE_MESH, CAPE, [0, 0, 0], 1, { technique: 3 });
        createCustomMeshNode(this.cape, 'CapeLining', CAPE_LINING, LINING, [0, 0, 0.018], 1, { technique: 3 });

        // 头
        this.head = createGroup(this.body, 'Head');
        this.head.setPosition(0, 0.56, 0.02);
        createMeshNode(this.head, 'Skull', 'sphere', SKIN, [0, 0.18, 0], [0.47, 0.52, 0.46]);
        createMeshNode(this.head, 'Jaw', 'sphere', SKIN_SHADE, [0, 0.055, 0.08], [0.27, 0.22, 0.27]);
        for (const side of [1, -1]) {
            createMeshNode(this.head, `Ear${side}`, 'cone', SKIN, [side * 0.235, 0.26, -0.02], [0.116, 0.22, 0.116], { euler: [-0.1, 0, side * -1.0] });
            createMeshNode(this.head, `Eye${side}`, 'sphere', RED, [side * 0.095, 0.075, 0.222], [0.086, 0.058, 0.043]);
            createMeshNode(this.head, `EyeShine${side}`, 'sphere', 0xffd7dd, [side * 0.095 + 0.015, 0.085, 0.242], [0.024, 0.024, 0.024]);
            createMeshNode(this.head, `Brow${side}`, 'box', HAIR, [side * 0.1, 0.14, 0.218], [0.115, 0.03, 0.035], { euler: [0, 0, side * 0.32] });
            createMeshNode(this.head, `Sideburn${side}`, 'box', HAIR, [side * 0.215, 0.12, 0.045], [0.035, 0.14, 0.06], { euler: [0, 0, side * 0.14] });
            createMeshNode(this.head, `Fang${side}`, 'cone', FANG, [side * 0.05, -0.118, 0.228], [0.048, 0.095, 0.048], { euler: [Math.PI, 0, 0] });
        }
        createMeshNode(this.head, 'HairCap', 'sphere', HAIR, [0, 0.2, -0.015], [0.52, 0.52, 0.52], { euler: [-0.52, 0, 0] });
        createMeshNode(this.head, 'HairPeak', 'cone', HAIR, [0, 0.155, 0.232], [0.12, 0.17, 0.04], { euler: [Math.PI, 0, 0] });
        createMeshNode(this.head, 'Nose', 'cone', SKIN_SHADE, [0, 0.02, 0.245], [0.056, 0.075, 0.056], { euler: [Math.PI / 2 + 0.55, 0, 0] });
        createMeshNode(this.head, 'Mouth', 'box', 0x3a1a33, [0, -0.075, 0.228], [0.11, 0.022, 0.022], { euler: [-0.1, 0, 0] });

        // 持剑臂（本地 -X，屏幕左侧）
        this.shoulderR = createGroup(this.body, 'ShoulderR');
        this.shoulderR.setPosition(-0.225, 0.42, 0);
        createMeshNode(this.shoulderR, 'Upper', 'cylinder', SUIT, [0, -0.085, 0], [0.12, 0.24, 0.12]);
        this.forearmR = createGroup(this.shoulderR, 'ForearmR');
        this.forearmR.setPosition(0, -0.175, 0);
        createMeshNode(this.forearmR, 'Forearm', 'cylinder', SUIT, [0, -0.07, 0], [0.104, 0.2, 0.104]);
        createMeshNode(this.forearmR, 'Cuff', 'cylinder', BOOT, [0, -0.125, 0], [0.116, 0.08, 0.116]);
        createMeshNode(this.forearmR, 'Hand', 'sphere', SKIN, [0, -0.16, 0], [0.124, 0.124, 0.124]);
        this.wristR = createGroup(this.forearmR, 'WristR');
        this.wristR.setPosition(0, -0.16, 0);
        createMeshNode(this.wristR, 'Grip', 'cylinder', PALETTE.vampireGrip, [0, 0, 0], [0.05, 0.16, 0.05]);
        createMeshNode(this.wristR, 'Pommel', 'sphere', GOLD, [0, 0.095, 0], [0.084, 0.084, 0.084]);
        createMeshNode(this.wristR, 'Guard', 'box', GOLD, [0, -0.085, 0], [0.21, 0.036, 0.05]);
        createMeshNode(this.wristR, 'GuardL', 'sphere', GOLD, [0.105, -0.075, 0], [0.06, 0.075, 0.06]);
        createMeshNode(this.wristR, 'GuardR', 'sphere', GOLD, [-0.105, -0.075, 0], [0.06, 0.075, 0.06]);
        createMeshNode(this.wristR, 'Blade', 'cone', PALETTE.vampireBlade, [0, -0.59, 0], [0.11, 0.98, 0.11], { euler: [Math.PI, Math.PI / 4, 0] });
        createMeshNode(this.wristR, 'Rune', 'box', RED, [0, -0.44, 0.02], [0.02, 0.66, 0.03]);
        this.bladeTip = createGroup(this.wristR, 'BladeTip');
        this.bladeTip.setPosition(0, -1.085, 0);
        this.chargeGlow = createMeshNode(this.bladeTip, 'ChargeGlow', 'sphere', PALETTE.fxCrimson, [0, 0, 0], [0.02, 0.02, 0.02], { alpha: 120, technique: 1 });
        this.chargeCore = createMeshNode(this.bladeTip, 'ChargeCore', 'sphere', PALETTE.fxWhite, [0, 0, 0], [0.02, 0.02, 0.02], { alpha: 170, technique: 1 });
        this.chargeGlow.active = false;
        this.chargeCore.active = false;

        // 空手（本地 +X，屏幕右侧）
        this.shoulderL = createGroup(this.body, 'ShoulderL');
        this.shoulderL.setPosition(0.225, 0.42, 0);
        createMeshNode(this.shoulderL, 'Upper', 'cylinder', SUIT, [0, -0.085, 0], [0.116, 0.24, 0.116]);
        this.forearmL = createGroup(this.shoulderL, 'ForearmL');
        this.forearmL.setPosition(0, -0.175, 0);
        createMeshNode(this.forearmL, 'Forearm', 'cylinder', SUIT, [0, -0.07, 0], [0.1, 0.2, 0.1]);
        createMeshNode(this.forearmL, 'Cuff', 'cylinder', BOOT, [0, -0.125, 0], [0.112, 0.08, 0.112]);
        createMeshNode(this.forearmL, 'Hand', 'sphere', SKIN, [0, -0.16, 0], [0.12, 0.12, 0.12]);
        this.handL = createGroup(this.forearmL, 'HandL');
        this.handL.setPosition(0, -0.17, 0);
        for (const [fx, fy, rz] of [[-0.04, -0.07, 0.25], [0, -0.085, 0], [0.04, -0.07, -0.25]] as const) {
            createMeshNode(this.handL, `Finger${fx}`, 'cone', SKIN, [fx, fy, 0.035], [0.04, 0.14, 0.04], { euler: [Math.PI - 0.35, 0, rz] });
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
        this.group.active = true;
        this.rig.setScale(1, 1, 1);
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
        let rigY = 0.035 + float * 0.028;
        let rigZ = 0;
        let rigRotX = 0;
        let rigRotZ = 0;
        let bodyX = 0.02 + breathe * 0.012;
        let bodyY = Math.sin(t * 0.8) * 0.06;
        let bodyZ = Math.sin(t * 0.95) * 0.018;
        let headX = -0.02 + breathe * 0.02;
        let headY = Math.sin(t * 0.62 + 1.2) * 0.1;
        let headZ = Math.sin(t * 0.85) * 0.04;
        let shoulderRx = -0.18 + Math.sin(t * 1.9) * 0.04;
        let shoulderRy = 0;
        let shoulderRz = -0.32 - Math.sin(t * 1.2) * 0.03;
        let forearmRx = -0.72 + Math.sin(t * 1.9 + 0.6) * 0.04;
        let wristRx = -2.1 + Math.sin(t * 1.4 + 0.3) * 0.06;
        let shoulderLx = 0.08 + Math.sin(t * 1.9 + 1.1) * 0.05;
        let shoulderLz = 0.34 + Math.sin(t * 1.3) * 0.04;
        let forearmLx = -0.35 + Math.sin(t * 1.9 + 1.6) * 0.05;
        let handLx = 0.2;
        let capeRotX = 0.08 + Math.sin(t * 1.7) * 0.05;
        let capeRotZ = Math.sin(t * 1.1 + 0.6) * 0.05;
        let capeScaleX = 1.02 + Math.sin(t * 1.5) * 0.03;
        let collarScale = 1 + Math.sin(t * 1.9 + 0.3) * 0.012;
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
                    rigZ = -0.23 * w + tremble * 0.5;
                    rigY += -0.045 * w;
                    bodyX = lerpTo(bodyX, -0.25, w);
                    bodyY = lerpTo(bodyY, 0.15, w);
                    headX = lerpTo(headX, 0.17, w);
                    headY = lerpTo(headY, -0.06, w);
                    shoulderRx = lerpTo(shoulderRx, 0.74, w) + tremble;
                    shoulderRy = lerpTo(shoulderRy, -0.2, w);
                    shoulderRz = lerpTo(shoulderRz, -0.28, w);
                    forearmRx = lerpTo(forearmRx, -1.74, w);
                    wristRx = lerpTo(wristRx, -0.58, w);
                    shoulderLx = lerpTo(shoulderLx, -1.48, w);
                    shoulderLz = lerpTo(shoulderLz, 0.1, w);
                    forearmLx = lerpTo(forearmLx, -0.06, w);
                    handLx = lerpTo(handLx, -0.42, w);
                    capeRotX = lerpTo(capeRotX, -0.2, w);
                    capeScaleX = lerpTo(capeScaleX, 1.06, w);
                    charge = w; chargeLine = true; legBend = 0.2 * w;
                } else if (enemy.attack === 'chop') {
                    rigY += 0.08 * w + tremble;
                    rigZ = -0.05 * w;
                    bodyX = lerpTo(bodyX, -0.17, w); bodyY = lerpTo(bodyY, -0.1, w);
                    headX = lerpTo(headX, -0.06, w); headY = lerpTo(headY, 0.05, w);
                    shoulderRx = lerpTo(shoulderRx, -2.82, w) + tremble; shoulderRy = lerpTo(shoulderRy, 0, w); shoulderRz = lerpTo(shoulderRz, -0.12, w);
                    forearmRx = lerpTo(forearmRx, -0.36, w); wristRx = lerpTo(wristRx, 0.22, w);
                    shoulderLx = lerpTo(shoulderLx, 0.45, w); shoulderLz = lerpTo(shoulderLz, 0.95, w); forearmLx = lerpTo(forearmLx, -0.3, w); handLx = lerpTo(handLx, -0.3, w);
                    capeRotX = lerpTo(capeRotX, -0.3, w); capeRotZ = Math.sin(t * 20) * 0.03 * w; capeScaleX = lerpTo(capeScaleX, 1.62, w);
                    collarScale = lerpTo(collarScale, 1.08, w); charge = w; legBend = 0.2 * w;
                } else if (enemy.attack === 'diagLeft') {
                    rigY += 0.05 * w; rigZ = -0.08 * w; rigRotZ = 0.17 * w + tremble * 0.5;
                    bodyX = lerpTo(bodyX, -0.16, w); bodyY = lerpTo(bodyY, 0.36, w);
                    headX = lerpTo(headX, -0.04, w); headY = lerpTo(headY, -0.22, w);
                    shoulderRx = lerpTo(shoulderRx, -2.55, w) + tremble; shoulderRy = lerpTo(shoulderRy, 0.25, w); shoulderRz = lerpTo(shoulderRz, -0.9, w);
                    forearmRx = lerpTo(forearmRx, -0.3, w); wristRx = lerpTo(wristRx, 0.25, w);
                    shoulderLx = lerpTo(shoulderLx, 0.32, w); shoulderLz = lerpTo(shoulderLz, 0.85, w); forearmLx = lerpTo(forearmLx, -0.3, w);
                    capeRotX = lerpTo(capeRotX, -0.26, w); capeRotZ = Math.sin(t * 18) * 0.04 * w; capeScaleX = lerpTo(capeScaleX, 1.5, w);
                    collarScale = lerpTo(collarScale, 1.06, w); charge = w; legBend = 0.22 * w;
                } else if (enemy.attack === 'diagRight') {
                    rigY += 0.05 * w; rigZ = -0.08 * w; rigRotZ = -0.17 * w + tremble * 0.5;
                    bodyX = lerpTo(bodyX, -0.14, w); bodyY = lerpTo(bodyY, -0.34, w);
                    headX = lerpTo(headX, -0.04, w); headY = lerpTo(headY, 0.24, w);
                    shoulderRx = lerpTo(shoulderRx, -2.2, w) + tremble; shoulderRy = lerpTo(shoulderRy, -0.45, w); shoulderRz = lerpTo(shoulderRz, 0.95, w);
                    forearmRx = lerpTo(forearmRx, -0.55, w); wristRx = lerpTo(wristRx, 0.3, w);
                    shoulderLx = lerpTo(shoulderLx, 0.22, w); shoulderLz = lerpTo(shoulderLz, 0.55, w); forearmLx = lerpTo(forearmLx, -0.35, w);
                    capeRotX = lerpTo(capeRotX, -0.26, w); capeRotZ = Math.sin(t * 18) * 0.04 * w; capeScaleX = lerpTo(capeScaleX, 1.5, w);
                    collarScale = lerpTo(collarScale, 1.06, w); charge = w; legBend = 0.22 * w;
                } else if (enemy.attack === 'sweepLeft') {
                    rigY += -0.1 * w + tremble * 0.5; rigZ = -0.12 * w; rigRotZ = 0.1 * w;
                    bodyX = lerpTo(bodyX, 0.32, w); bodyY = lerpTo(bodyY, 0.24, w);
                    headX = lerpTo(headX, -0.12, w); headY = lerpTo(headY, -0.16, w);
                    shoulderRx = lerpTo(shoulderRx, 0.95, w) + tremble; shoulderRy = lerpTo(shoulderRy, -0.1, w); shoulderRz = lerpTo(shoulderRz, -0.55, w);
                    forearmRx = lerpTo(forearmRx, -0.5, w); wristRx = lerpTo(wristRx, -0.2, w);
                    shoulderLx = lerpTo(shoulderLx, -0.35, w); shoulderLz = lerpTo(shoulderLz, 0.9, w); forearmLx = lerpTo(forearmLx, -0.25, w); handLx = lerpTo(handLx, -0.4, w);
                    capeRotX = lerpTo(capeRotX, -0.12, w); capeScaleX = lerpTo(capeScaleX, 1.4, w); charge = w; chargeLine = true; legBend = 0.42 * w;
                } else {
                    rigY += -0.1 * w + tremble * 0.5; rigZ = -0.12 * w; rigRotZ = -0.1 * w;
                    bodyX = lerpTo(bodyX, 0.32, w); bodyY = lerpTo(bodyY, -0.24, w);
                    headX = lerpTo(headX, -0.12, w); headY = lerpTo(headY, 0.16, w);
                    shoulderRx = lerpTo(shoulderRx, 0.95, w) + tremble; shoulderRy = lerpTo(shoulderRy, 0.1, w); shoulderRz = lerpTo(shoulderRz, 0.55, w);
                    forearmRx = lerpTo(forearmRx, -0.5, w); wristRx = lerpTo(wristRx, -0.2, w);
                    shoulderLx = lerpTo(shoulderLx, -0.35, w); shoulderLz = lerpTo(shoulderLz, 0.55, w); forearmLx = lerpTo(forearmLx, -0.25, w); handLx = lerpTo(handLx, -0.4, w);
                    capeRotX = lerpTo(capeRotX, -0.12, w); capeScaleX = lerpTo(capeScaleX, 1.4, w); charge = w; chargeLine = true; legBend = 0.42 * w;
                }
            } else if (enemy.state === 'recover' && enemy.attack === null && enemy.result === 'countered') {
                const recoverTotal = Math.max(0.001, enemy.until - enemy.stateStart);
                const reactElapsed = elapsed - enemy.stateStart;
                const bash = snapshot.swordplay?.strike?.kind === 'bash';
                const knock = bash ? 1.18 : 1;
                const w = swordHitReactWeight(reactElapsed, recoverTotal, SWORD_HIT_REACT_ANIM_SCALE);
                this.hitReactWeight = w;
                rigZ = -0.3 * w * knock; rigY += 0.07 * w; rigRotZ = 0.12 * w * knock;
                bodyX = lerpTo(bodyX, bash ? -0.52 : -0.42, w); bodyY = lerpTo(bodyY, 0.24, w);
                headX = lerpTo(headX, -0.38, w); headY = lerpTo(headY, 0.2, w);
                shoulderRx = lerpTo(shoulderRx, -0.85, w); shoulderRz = lerpTo(shoulderRz, -1.12, w);
                forearmRx = lerpTo(forearmRx, -0.32, w); wristRx = lerpTo(wristRx, -1.0, w);
                shoulderLx = lerpTo(shoulderLx, -0.42, w); shoulderLz = lerpTo(shoulderLz, 1.08, w);
                forearmLx = lerpTo(forearmLx, -0.1, w); handLx = lerpTo(handLx, -0.55, w);
                capeRotX = lerpTo(capeRotX, 0.62, w); capeRotZ = Math.sin(t * 26) * 0.1 * w; capeScaleX = lerpTo(capeScaleX, 1.48, w);
                charge = 0; legBend = 0.16 * w;
            } else if (enemy.state === 'recover' && enemy.attack !== null) {
                const r = clamp01((elapsed - enemy.stateStart) / Math.max(0.001, enemy.until - enemy.stateStart));
                const s = 1 - easeInOutCubic(clamp01((r - 0.22) / 0.78));
                const blocked = enemy.result === 'blocked';
                const bn = blocked ? Math.pow(1 - clamp01(r / 0.8), 2) : 0;
                if (enemy.attack === 'thrust') {
                    rigZ = lerpTo(rigZ, 0.56, s) - 0.12 * bn; rigY += 0.02 * s;
                    bodyX = lerpTo(bodyX, 0.3, s); bodyY = lerpTo(bodyY, 0.28, s);
                    headX = lerpTo(headX, -0.1, s); headY = lerpTo(headY, -0.2, s);
                    shoulderRx = lerpTo(shoulderRx, -1.36, s) + bn * 0.05; shoulderRy = lerpTo(shoulderRy, -0.35, s); shoulderRz = lerpTo(shoulderRz, -0.12, s) - 0.28 * bn;
                    forearmRx = lerpTo(forearmRx, -0.04, s); wristRx = lerpTo(wristRx, 0.04, s) + 0.85 * bn;
                    shoulderLx = lerpTo(shoulderLx, 0.52, s); shoulderLz = lerpTo(shoulderLz, 0.62, s); forearmLx = lerpTo(forearmLx, -0.28, s); handLx = lerpTo(handLx, 0.1, s);
                    capeRotX = lerpTo(capeRotX, 0.35, s); capeScaleX = lerpTo(capeScaleX, 1.2, s); legBend = 0.3 * s;
                } else if (enemy.attack === 'chop') {
                    rigZ = lerpTo(rigZ, 0.44, s); rigY = lerpTo(rigY, 0.02, s);
                    bodyX = lerpTo(bodyX, 0.44, s); bodyY = lerpTo(bodyY, 0.12, s);
                    headX = lerpTo(headX, 0.12, s); headY = lerpTo(headY, 0.0, s);
                    shoulderRx = lerpTo(shoulderRx, -0.55, s); shoulderRz = lerpTo(shoulderRz, -0.08, s);
                    forearmRx = lerpTo(forearmRx, -0.2, s); wristRx = lerpTo(wristRx, -0.35, s);
                    shoulderLx = lerpTo(shoulderLx, 0.55, s); shoulderLz = lerpTo(shoulderLz, 0.75, s); forearmLx = lerpTo(forearmLx, -0.2, s);
                    capeRotX = lerpTo(capeRotX, 0.5, s); capeScaleX = lerpTo(capeScaleX, 1.35, s); legBend = 0.34 * s;
                } else if (enemy.attack === 'diagLeft') {
                    rigZ = lerpTo(rigZ, 0.46, s); rigY = lerpTo(rigY, 0.02, s); rigRotZ = lerpTo(rigRotZ, -0.14, s) - 0.1 * bn;
                    bodyX = lerpTo(bodyX, 0.4, s); bodyY = lerpTo(bodyY, -0.34, s);
                    headX = lerpTo(headX, 0.1, s); headY = lerpTo(headY, 0.2, s);
                    shoulderRx = lerpTo(shoulderRx, -0.6, s); shoulderRy = lerpTo(shoulderRy, -0.3, s); shoulderRz = lerpTo(shoulderRz, 0.55, s);
                    forearmRx = lerpTo(forearmRx, -0.2, s); wristRx = lerpTo(wristRx, -0.35, s);
                    shoulderLx = lerpTo(shoulderLx, 0.5, s); shoulderLz = lerpTo(shoulderLz, 0.7, s); forearmLx = lerpTo(forearmLx, -0.2, s);
                    capeRotX = lerpTo(capeRotX, 0.45, s); capeScaleX = lerpTo(capeScaleX, 1.3, s); legBend = 0.34 * s;
                } else if (enemy.attack === 'diagRight') {
                    rigZ = lerpTo(rigZ, 0.46, s); rigY = lerpTo(rigY, 0.02, s); rigRotZ = lerpTo(rigRotZ, 0.14, s) + 0.1 * bn;
                    bodyX = lerpTo(bodyX, 0.4, s); bodyY = lerpTo(bodyY, 0.34, s);
                    headX = lerpTo(headX, 0.1, s); headY = lerpTo(headY, -0.2, s);
                    shoulderRx = lerpTo(shoulderRx, -0.55, s); shoulderRy = lerpTo(shoulderRy, 0.35, s); shoulderRz = lerpTo(shoulderRz, -0.6, s);
                    forearmRx = lerpTo(forearmRx, -0.2, s); wristRx = lerpTo(wristRx, -0.35, s);
                    shoulderLx = lerpTo(shoulderLx, 0.5, s); shoulderLz = lerpTo(shoulderLz, 0.4, s); forearmLx = lerpTo(forearmLx, -0.2, s);
                    capeRotX = lerpTo(capeRotX, 0.45, s); capeScaleX = lerpTo(capeScaleX, 1.3, s); legBend = 0.34 * s;
                } else if (enemy.attack === 'sweepLeft') {
                    rigZ = lerpTo(rigZ, 0.36, s); rigY = lerpTo(rigY, 0.08, s); rigRotZ = lerpTo(rigRotZ, -0.06, s);
                    bodyX = lerpTo(bodyX, 0.16, s); bodyY = lerpTo(bodyY, -0.2, s);
                    headX = lerpTo(headX, -0.06, s); headY = lerpTo(headY, 0.16, s);
                    shoulderRx = lerpTo(shoulderRx, -1.95, s); shoulderRy = lerpTo(shoulderRy, -0.15, s); shoulderRz = lerpTo(shoulderRz, 0.2, s);
                    forearmRx = lerpTo(forearmRx, -0.2, s); wristRx = lerpTo(wristRx, 0.12, s);
                    shoulderLx = lerpTo(shoulderLx, 0.35, s); shoulderLz = lerpTo(shoulderLz, 0.6, s); forearmLx = lerpTo(forearmLx, -0.3, s);
                    capeRotX = lerpTo(capeRotX, 0.3, s); capeScaleX = lerpTo(capeScaleX, 1.25, s); legBend = 0.24 * s;
                } else {
                    rigZ = lerpTo(rigZ, 0.36, s); rigY = lerpTo(rigY, 0.08, s); rigRotZ = lerpTo(rigRotZ, 0.06, s);
                    bodyX = lerpTo(bodyX, 0.16, s); bodyY = lerpTo(bodyY, 0.2, s);
                    headX = lerpTo(headX, -0.06, s); headY = lerpTo(headY, -0.16, s);
                    shoulderRx = lerpTo(shoulderRx, -1.95, s); shoulderRy = lerpTo(shoulderRy, 0.15, s); shoulderRz = lerpTo(shoulderRz, -0.2, s);
                    forearmRx = lerpTo(forearmRx, -0.2, s); wristRx = lerpTo(wristRx, 0.12, s);
                    shoulderLx = lerpTo(shoulderLx, 0.35, s); shoulderLz = lerpTo(shoulderLz, 0.4, s); forearmLx = lerpTo(forearmLx, -0.3, s);
                    capeRotX = lerpTo(capeRotX, 0.3, s); capeScaleX = lerpTo(capeScaleX, 1.25, s); legBend = 0.24 * s;
                }
            } else if (enemy.state === 'staggered') {
                const s = clamp01((elapsed - enemy.stateStart) / Math.max(0.001, enemy.until - enemy.stateStart));
                const w = 1 - easeInOutCubic(clamp01((s - 0.52) / 0.48));
                rigZ = -0.28 * w; rigY += 0.06 * w; rigRotZ = 0.12 * w;
                bodyX = lerpTo(bodyX, -0.4, w); bodyY = lerpTo(bodyY, -0.3, w);
                headX = lerpTo(headX, -0.32, w); headY = lerpTo(headY, -0.2, w);
                shoulderRx = lerpTo(shoulderRx, -0.75, w); shoulderRz = lerpTo(shoulderRz, -1.05, w);
                forearmRx = lerpTo(forearmRx, -0.35, w); wristRx = lerpTo(wristRx, -1.05, w);
                shoulderLx = lerpTo(shoulderLx, -0.35, w); shoulderLz = lerpTo(shoulderLz, 1.05, w);
                forearmLx = lerpTo(forearmLx, -0.1, w); handLx = lerpTo(handLx, -0.5, w);
                capeRotX = lerpTo(capeRotX, 0.55, w); capeRotZ = Math.sin(t * 22) * 0.12 * w; capeScaleX = lerpTo(capeScaleX, 1.4, w);
                legBend = 0.15 * w;
            }
        }

        if (this.counterFlash > 0) {
            bodyX -= 0.08 * this.counterFlash;
        }

        if (phase === 'result' && snapshot.outcome === 'defeat' && this.vanishAge < 0) {
            const k = clamp01(this.defeatResultTime / 0.4);
            const w = easeOutCubic(k);
            const laugh = Math.sin(this.defeatResultTime * 13) * 0.02 * k;
            rigY = 0.05 + Math.max(0, float) * 0.05 + laugh;
            rigZ = lerpTo(0.3, 0.05, w);
            bodyX = lerpTo(0.2, -0.14, w); bodyY = 0; bodyZ = Math.sin(this.defeatResultTime * 6.5) * 0.04 * k;
            headX = lerpTo(headX, -0.28, w);
            shoulderRx = lerpTo(shoulderRx, -1.25, w); shoulderRz = lerpTo(shoulderRz, -0.75, w);
            forearmRx = lerpTo(forearmRx, -0.35, w); wristRx = lerpTo(wristRx, -0.55, w);
            shoulderLx = lerpTo(shoulderLx, -0.5, w); shoulderLz = lerpTo(shoulderLz, 1.15, w);
            forearmLx = lerpTo(forearmLx, -0.25, w); handLx = lerpTo(handLx, -0.2, w);
            capeRotX = 0.22 + Math.sin(t * 2.6) * 0.08;
            capeScaleX = 1.28 + Math.sin(t * 2.1) * 0.06;
            collarScale = 1.06;
            charge = 0; legBend = 0;
        }

        this.rig.setPosition(Math.sin(t * 70) * 0.02 * this.counterFlash, rigY, rigZ);
        setRotation(this.rig, rigRotX, 0, rigRotZ);
        setRotation(this.body, bodyX, bodyY, bodyZ);
        this.body.setPosition(0, 0.84 - legBend * 0.04, 0);
        setRotation(this.head, headX, headY, headZ);
        setRotation(this.cape, capeRotX, 0, capeRotZ);
        this.cape.setScale(capeScaleX, 1, 1);
        this.collar.setScale(collarScale, collarScale, collarScale);
        setRotation(this.shoulderR, shoulderRx, shoulderRy, shoulderRz);
        setRotation(this.forearmR, forearmRx, 0, 0);
        setRotation(this.wristR, wristRx, 0, 0);
        setRotation(this.shoulderL, shoulderLx, 0, shoulderLz);
        setRotation(this.forearmL, forearmLx, 0, 0);
        setRotation(this.handL, handLx, 0, 0);
        setRotation(this.legL, 0.06 + Math.sin(t * 1.9 + 0.8) * 0.05 + legBend * 0.6, 0, 0);
        setRotation(this.legR, 0.06 + Math.sin(t * 1.9 + 1.7) * 0.05 - legBend * 0.35, 0, 0);

        this.chargeOpacity = charge;
        const pulse = 0.86 + Math.sin(t * 38) * 0.14;
        this.chargeGlow.active = charge > 0.01;
        this.chargeCore.active = charge > 0.01;
        if (charge > 0.01) {
            const gs = (charge > 0 ? 0.28 + 0.64 * charge : 0.01) * pulse;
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
