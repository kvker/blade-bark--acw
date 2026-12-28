/**
 * 我方刀盾狗（Cocos 3D 版）：程序化 primitive 模型 + 程序化姿态动画。
 * 姿态数学与动画时序对齐原 projects/game/src/render/player.ts。
 * 本地朝向 +Z，外层 group 旋转 180°，所以镜头看到的是背影。
 */
import { Node, Prefab, Vec3 } from 'cc';
import type { EngineEvent, GameSnapshot } from '../game/types';
import { clamp01, damp, easeOutCubic, easeOutQuad, lerp, sampleKeys, smoothstep } from './easing';
import { LAYOUT } from './layout';
import { createCustomMeshNode, createGroup, createMeshNode, setRotation } from './cocos';
import { instantiateBlenderModel, requireNode, type BlenderModel } from './blenderModel';
import { getEarMesh, getExtrudedMesh } from './geometry';
import { PALETTE } from './palette';


function qbez(p0: [number, number], p1: [number, number], p2: [number, number], n: number): Array<[number, number]> {
    const out: Array<[number, number]> = [];
    for (let i = 0; i <= n; i++) {
        const t = i / n;
        const u = 1 - t;
        out.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
    }
    return out;
}
function ccw(points: Array<[number, number]>): Array<[number, number]> {
    let area = 0;
    for (let i = 0; i < points.length; i++) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        area += a[0] * b[1] - b[0] * a[1];
    }
    return area < 0 ? [...points].reverse() : points;
}
/** 鸢形盾（上圆下方尖）轮廓；hw 半宽，top 顶部 y，bot 底部尖 y。 */
function heaterPoints(hw: number, top: number, bot: number): Array<[number, number]> {
    const h = top - bot;
    const r = hw * 0.35;
    const pts: Array<[number, number]> = [];
    pts.push([0, bot]);
    pts.push(...qbez([0, bot], [hw * 0.52, top - h * 0.84], [hw, top - h * 0.68], 3).slice(1));
    pts.push(...qbez([hw, top - h * 0.68], [hw, top - h * 0.56], [hw, top - h * 0.42], 2).slice(1));
    pts.push([hw, top - r]);
    pts.push(...qbez([hw, top - r], [hw, top], [hw - r, top], 2).slice(1));
    pts.push(...qbez([hw - r, top], [0, top], [-hw + r, top], 3).slice(1));
    pts.push(...qbez([-hw + r, top], [-hw, top], [-hw, top - r], 2).slice(1));
    pts.push([-hw, top - h * 0.42]);
    pts.push(...qbez([-hw, top - h * 0.42], [-hw, top - h * 0.56], [-hw, top - h * 0.68], 2).slice(1));
    pts.push(...qbez([-hw, top - h * 0.68], [-hw * 0.52, top - h * 0.84], [0, bot], 3).slice(1));
    return ccw(pts);
}
function starPoints(long: number, short: number, inner: number): Array<[number, number]> {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < 16; i++) {
        const angle = Math.PI / 2 - (i * Math.PI) / 8;
        let radius: number;
        if (i % 2 === 1) radius = inner;
        else radius = (i / 2) % 2 === 0 ? long : short;
        pts.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
    }
    return ccw(pts);
}
function bladePoints(): Array<[number, number]> {
    const pts: Array<[number, number]> = [];
    pts.push([-0.045, 0], [0.05, 0], [0.062, -0.1]);
    pts.push(...qbez([0.062, -0.1], [0.088, -0.31], [0, -0.56], 3).slice(1));
    pts.push(...qbez([0, -0.56], [-0.07, -0.34], [-0.058, -0.12], 3).slice(1));
    pts.push([-0.045, 0]);
    return ccw(pts);
}
const SHIELD_RIM = getExtrudedMesh('shield-rim', heaterPoints(0.31, 0.35, -0.43), 0.05);
const SHIELD_FACE = getExtrudedMesh('shield-face', heaterPoints(0.25, 0.288, -0.34), 0.03);
const SHIELD_BACK = getExtrudedMesh('shield-back', heaterPoints(0.255, 0.293, -0.35), 0.02);
const SHIELD_STAR = getExtrudedMesh('shield-star', starPoints(0.215, 0.125, 0.055), 0.02);
const DAGGER_BLADE = getExtrudedMesh('dagger-blade', bladePoints(), 0.026);
const EAR_OUTER = getEarMesh('dog-ear-outer', 0.14, 0.215, 7);
const EAR_INNER = getEarMesh('dog-ear-inner', 0.082, 0.145, 7);

const REST = {
    hipY: 0.46,
    bodyX: 0.035,
    shieldShoulderX: -0.42,
    shieldShoulderZ: -0.34,
    shieldForearmX: -1.02,
    bladeShoulderX: -0.22,
    bladeShoulderZ: 0.24,
    bladeForearmX: -0.72,
    bladeWristX: -1.95,
};


/** 受击倒地动画在 hitTimer 从 1 递减 0.42 时完成；失败结算期间把 hitTimer 锁在该值，保持倒地直到重新开局。 */
const KNOCKDOWN_PROGRESS = 0.42;
const KNOCKDOWN_HIT_TIMER = 1 - KNOCKDOWN_PROGRESS;

export class PlayerView {
    readonly group: Node;

    private rig!: Node;
    private hip!: Node;
    private body!: Node;
    private head!: Node;
    private earL!: Node;
    private earR!: Node;
    private tail!: Node;
    private tailMid!: Node;
    private legL!: Node;
    private legR!: Node;
    private shoulderShield!: Node;
    private forearmShield!: Node;
    private shield!: Node;
    private shoulderBlade!: Node;
    private forearmBlade!: Node;
    private wristBlade!: Node;
    private shieldGlow!: Node;
    private daggerGlow!: Node;

    private time = 0;
    private blockBlend = 0;
    private blockPulse = 0;
    private hitTimer = 0;
    private flinchTimer = 0;
    private victoryTimer = 0;

    constructor(parent: Node, prefab?: Prefab | null) {
        this.group = createGroup(parent, 'Player');
        this.group.setPosition(0, 0, LAYOUT.playerZ);
        setRotation(this.group, 0, Math.PI, 0);

        // 接地阴影
        createMeshNode(this.group, 'Shadow', 'cylinder', 0x02030a, [0, 0.03, 0], [1.75, 0.012, 1.35], { alpha: 150, technique: 1, unlit: true });

        let built = false;
        if (prefab) {
            try {
                built = this.buildFromBlender(prefab);
            } catch (err) {
                console.warn('[PlayerView] Blender 模型绑定失败，回退到程序化模型：', err);
            }
        }
        if (!built) {
            this.buildProcedural();
        }
        this.applyPose();
    }

    /** 使用 Blender 导出的模型节点作为 rig；姿态动画逻辑不变。 */
    private buildFromBlender(prefab: Prefab): boolean {
        const model: BlenderModel = instantiateBlenderModel(prefab, this.group, 'PlayerModel');
        const n = model.nodes;
        this.rig = requireNode(n, 'Rig');
        this.hip = requireNode(n, 'Hip');
        this.body = requireNode(n, 'Body');
        this.head = requireNode(n, 'Head');
        this.earL = requireNode(n, 'EarL');
        this.earR = requireNode(n, 'EarR');
        this.tail = requireNode(n, 'Tail');
        this.tailMid = requireNode(n, 'TailMid');
        this.legL = requireNode(n, 'LegL');
        this.legR = requireNode(n, 'LegR');
        this.shoulderShield = requireNode(n, 'ShoulderShield');
        this.forearmShield = requireNode(n, 'ForearmShield');
        this.shield = requireNode(n, 'Shield');
        this.shoulderBlade = requireNode(n, 'ShoulderBlade');
        this.forearmBlade = requireNode(n, 'ForearmBlade');
        this.wristBlade = requireNode(n, 'WristBlade');

        // rig 初始布局（与程序化分支一致）
        this.rig.setPosition(0, 0, 0);
        this.hip.setPosition(0, REST.hipY, 0);
        this.body.setPosition(0, 0.08, 0);
        this.head.setPosition(0, 0.48, 0.15);
        this.head.setScale(1.1, 1.1, 1.1);
        this.earL.setPosition(0.16, 0.225, 0);
        this.earR.setPosition(-0.16, 0.225, 0);
        this.tail.setPosition(0, 0, -0.34);
        this.tailMid.setPosition(0, 0, 0);
        this.shoulderShield.setPosition(-0.35, 0.37, 0.05);
        this.forearmShield.setPosition(0, -0.155, 0);
        this.shield.setPosition(-0.06, -0.2, 0.08);
        this.shoulderBlade.setPosition(0.35, 0.37, 0.05);
        this.forearmBlade.setPosition(0, -0.15, 0);
        this.wristBlade.setPosition(0, -0.12, 0);

        // 动态光晕节点（沿用程序化版本位置/尺寸）
        this.shieldGlow = createMeshNode(this.shield, 'ShieldGlow', 'sphere', PALETTE.fxCyan, [0, -0.02, -0.1], [0.8, 0.8, 0.2], { alpha: 36, technique: 1 });
        this.daggerGlow = createMeshNode(this.wristBlade, 'DaggerGlow', 'sphere', PALETTE.fxAmber, [0, -0.55, 0], [0.2, 0.2, 0.2], { alpha: 48, technique: 1 });
        return true;
    }

    /** 旧版程序化 primitive 模型（Blender 资源缺失时的回退）。 */
    private buildProcedural(): void {
        this.rig = createGroup(this.group, 'Rig');
        this.hip = createGroup(this.rig, 'Hip');
        this.hip.setPosition(0, REST.hipY, 0);

        const FUR = PALETTE.fur;
        const CREAM = PALETTE.furLight;
        const NOSE = PALETTE.dogNose;
        const EYE = PALETTE.dogEye;
        const BRASS = PALETTE.brass;
        const GOLD = PALETTE.gold;
        const LEATHER_DARK = PALETTE.leatherDark;

        // 四条短粗腿 + 奶油色脚爪
        this.legL = createGroup(this.hip, 'LegL');
        this.legL.setPosition(0.2, -0.11, 0.03);
        createMeshNode(this.legL, 'Leg', 'cylinder', FUR, [0, -0.1, 0], [0.2, 0.24, 0.2]);
        createMeshNode(this.legL, 'Paw', 'sphere', CREAM, [0, -0.25, 0.05], [0.23, 0.14, 0.28]);
        this.legR = createGroup(this.hip, 'LegR');
        this.legR.setPosition(-0.2, -0.11, 0.03);
        createMeshNode(this.legR, 'Leg', 'cylinder', FUR, [0, -0.1, 0], [0.2, 0.24, 0.2]);
        createMeshNode(this.legR, 'Paw', 'sphere', CREAM, [0, -0.25, 0.05], [0.23, 0.14, 0.28]);

        // 躯干：圆滚滚的土豆身材
        this.body = createGroup(this.hip, 'Body');
        this.body.setPosition(0, 0.08, 0);
        createMeshNode(this.body, 'Torso', 'sphere', FUR, [0, 0.16, -0.02], [0.84, 0.75, 0.8]);
        createMeshNode(this.body, 'Belly', 'sphere', CREAM, [0, 0.05, 0.14], [0.59, 0.52, 0.59]);
        createMeshNode(this.body, 'Chest', 'sphere', CREAM, [0, 0.29, 0.26], [0.4, 0.36, 0.3]);
        // 背部深色毛斑（背影层次）
        createMeshNode(this.body, 'BackPatch', 'sphere', PALETTE.furMid, [0, 0.24, -0.3], [0.56, 0.42, 0.22]);
        createMeshNode(this.body, 'BackPatchDark', 'sphere', PALETTE.furDark, [0, 0.36, -0.31], [0.34, 0.22, 0.14]);

        // 头部
        this.head = createGroup(this.body, 'Head');
        this.head.setPosition(0, 0.48, 0.15);
        this.head.setScale(1.1, 1.1, 1.1);
        createMeshNode(this.head, 'Skull', 'sphere', FUR, [0, 0.07, 0], [0.54, 0.47, 0.5]);
        createMeshNode(this.head, 'FaceCream', 'sphere', CREAM, [0, -0.012, 0.105], [0.38, 0.25, 0.33]);
        createMeshNode(this.head, 'Muzzle', 'sphere', CREAM, [0, 0.03, 0.215], [0.24, 0.18, 0.23]);
        createMeshNode(this.head, 'Nose', 'sphere', NOSE, [0, 0.085, 0.315], [0.125, 0.09, 0.1]);
        createMeshNode(this.head, 'Mouth', 'box', NOSE, [0, -0.005, 0.305], [0.085, 0.016, 0.02], { euler: [0.18, 0, 0] });
        for (const side of [1, -1]) {
            createMeshNode(this.head, `Eye${side}`, 'sphere', EYE, [side * 0.105, 0.145, 0.212], [0.07, 0.08, 0.045]);
            createMeshNode(this.head, `EyeShine${side}`, 'sphere', 0xffffff, [side * 0.105 + 0.012, 0.158, 0.232], [0.022, 0.022, 0.022]);
            createMeshNode(this.head, `Brow${side}`, 'sphere', CREAM, [side * 0.09, 0.218, 0.192], [0.076, 0.05, 0.036]);
            createMeshNode(this.head, `Cheek${side}`, 'sphere', CREAM, [side * 0.185, 0.045, 0.085], [0.198, 0.18, 0.18]);
        }
        // 呆毛
        createMeshNode(this.head, 'Tuft0', 'cone', FUR, [-0.05, 0.35, 0.06], [0.084, 0.1, 0.084], { euler: [-0.25, 0, 0.42] });
        createMeshNode(this.head, 'Tuft1', 'cone', FUR, [0, 0.37, 0.03], [0.084, 0.12, 0.084], { euler: [-0.25, 0, 0] });
        createMeshNode(this.head, 'Tuft2', 'cone', FUR, [0.055, 0.35, 0.05], [0.084, 0.1, 0.084], { euler: [-0.25, 0, -0.45] });

        // 耳朵：柴犬式圆尖立耳（旋转体）
        this.earL = createGroup(this.head, 'EarL');
        this.earL.setPosition(0.16, 0.225, 0.0);
        createCustomMeshNode(this.earL, 'EarMesh', EAR_OUTER, 0xb87a46, [0, 0, 0], [0.98, 1, 0.62]);
        createCustomMeshNode(this.earL, 'EarInner', EAR_INNER, PALETTE.earInner, [0, 0.014, 0.034], [0.98, 1, 0.52]);
        this.earR = createGroup(this.head, 'EarR');
        this.earR.setPosition(-0.16, 0.225, 0.0);
        createCustomMeshNode(this.earR, 'EarMesh', EAR_OUTER, 0xb87a46, [0, 0, 0], [0.98, 1, 0.62]);
        createCustomMeshNode(this.earR, 'EarInner', EAR_INNER, PALETTE.earInner, [0, 0.014, 0.034], [0.98, 1, 0.52]);

        // 尾巴
        this.tail = createGroup(this.body, 'Tail');
        this.tail.setPosition(0, 0.0, -0.34);
        createMeshNode(this.tail, 'TailBall', 'sphere', PALETTE.furMid, [0, 0, -0.05], [0.24, 0.22, 0.22]);
        createMeshNode(this.tail, 'TailTip', 'sphere', CREAM, [0, 0.01, 0.055], [0.16, 0.15, 0.15]);
        this.tailMid = createGroup(this.tail, 'TailMid');

        // 盾牌臂（本地 -X，对应屏幕右侧 BLOCK）
        this.shoulderShield = createGroup(this.body, 'ShoulderShield');
        this.shoulderShield.setPosition(-0.35, 0.37, 0.05);
        createMeshNode(this.shoulderShield, 'Shoulder', 'sphere', FUR, [0, 0, 0], [0.236, 0.236, 0.236]);
        createMeshNode(this.shoulderShield, 'Upper', 'cylinder', FUR, [0, -0.085, 0], [0.164, 0.14, 0.164]);
        this.forearmShield = createGroup(this.shoulderShield, 'ForearmShield');
        this.forearmShield.setPosition(0, -0.155, 0);
        createMeshNode(this.forearmShield, 'Forearm', 'cylinder', FUR, [0, -0.05, 0], [0.15, 0.12, 0.15]);
        createMeshNode(this.forearmShield, 'Paw', 'sphere', CREAM, [0, -0.135, 0.005], [0.184, 0.184, 0.184]);
        this.shield = createGroup(this.forearmShield, 'Shield');
        this.shield.setPosition(-0.06, -0.2, 0.08);
        // 盾牌：鸢形金属盾（挤出几何）+ 金色包边 + 八角星徽 + 中心圆钉 + 背板皮带
        createCustomMeshNode(this.shield, 'Rim', SHIELD_RIM, GOLD, [0, -0.04, 0], 1);
        createCustomMeshNode(this.shield, 'Face', SHIELD_FACE, PALETTE.shieldFace, [0, -0.04, 0.022], 1);
        createCustomMeshNode(this.shield, 'Star', SHIELD_STAR, GOLD, [0, -0.045, 0.052], 1);
        createMeshNode(this.shield, 'Boss', 'cylinder', BRASS, [0, -0.05, 0.07], [0.13, 0.05, 0.13], { euler: [Math.PI / 2, 0, 0] });
        createCustomMeshNode(this.shield, 'BackPlate', SHIELD_BACK, PALETTE.shieldBack, [0, -0.04, -0.04], 1);
        for (const yy of [0.09, -0.09]) {
            createMeshNode(this.shield, `Strap${yy}`, 'box', 0x3a2c22, [0, yy, -0.062], [0.36, 0.055, 0.022]);
            createMeshNode(this.shield, `RivetL${yy}`, 'sphere', BRASS, [0.15, yy, -0.072], [0.04, 0.04, 0.02]);
            createMeshNode(this.shield, `RivetR${yy}`, 'sphere', BRASS, [-0.15, yy, -0.072], [0.04, 0.04, 0.02]);
        }
        createMeshNode(this.shield, 'Grip', 'box', LEATHER_DARK, [0, 0, -0.072], [0.06, 0.24, 0.03]);
        this.shieldGlow = createMeshNode(this.shield, 'ShieldGlow', 'sphere', PALETTE.fxCyan, [0, -0.02, -0.1], [0.8, 0.8, 0.2], { alpha: 36, technique: 1 });

        // 短刀臂（本地 +X，对应屏幕左侧 STRIKE）
        this.shoulderBlade = createGroup(this.body, 'ShoulderBlade');
        this.shoulderBlade.setPosition(0.35, 0.37, 0.05);
        createMeshNode(this.shoulderBlade, 'Shoulder', 'sphere', FUR, [0, 0, 0], [0.236, 0.236, 0.236]);
        createMeshNode(this.shoulderBlade, 'Upper', 'cylinder', FUR, [0, -0.08, 0], [0.16, 0.13, 0.16]);
        this.forearmBlade = createGroup(this.shoulderBlade, 'ForearmBlade');
        this.forearmBlade.setPosition(0, -0.15, 0);
        createMeshNode(this.forearmBlade, 'Forearm', 'cylinder', FUR, [0, -0.045, 0], [0.146, 0.11, 0.146]);
        createMeshNode(this.forearmBlade, 'Paw', 'sphere', CREAM, [0, -0.12, 0.005], [0.18, 0.18, 0.18]);
        this.wristBlade = createGroup(this.forearmBlade, 'WristBlade');
        this.wristBlade.setPosition(0, -0.12, 0);
        // 短刀：皮柄 + 黄铜护手/柄头 + 宽刃短刀（叶形挤出刀身）
        createMeshNode(this.wristBlade, 'Grip', 'cylinder', LEATHER_DARK, [0, 0.005, 0], [0.078, 0.15, 0.078]);
        createMeshNode(this.wristBlade, 'Guard', 'box', BRASS, [0, -0.075, 0], [0.155, 0.034, 0.062]);
        createMeshNode(this.wristBlade, 'Pommel', 'sphere', BRASS, [0, 0.092, 0], [0.088, 0.088, 0.088]);
        createCustomMeshNode(this.wristBlade, 'Blade', DAGGER_BLADE, PALETTE.steel, [0, -0.09, 0], 1);
        createMeshNode(this.wristBlade, 'BladeRidge', 'box', BRASS, [0, -0.27, 0.02], [0.012, 0.3, 0.036]);
        this.daggerGlow = createMeshNode(this.wristBlade, 'DaggerGlow', 'sphere', PALETTE.fxAmber, [0, -0.55, 0], [0.2, 0.2, 0.2], { alpha: 48, technique: 1 });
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
        let rigY = 0;
        let rigZ = 0;
        let rigRotX = 0;
        let hipY = REST.hipY + breathe * 0.012;
        let bodyX = REST.bodyX + breathe * 0.015;
        let bodyZ = Math.sin(t * 1.1) * 0.02;
        let bodyY = Math.sin(t * 0.6) * 0.025;
        let headY = Math.sin(t * 0.72) * 0.09;
        let headX = -0.03 + Math.sin(t * 2.2 + 0.4) * 0.025;
        let headZ = 0;
        let shieldShoulderX = REST.shieldShoulderX + Math.sin(t * 2.2 + 0.5) * 0.018;
        let shieldShoulderY = 0;
        let shieldShoulderZ = REST.shieldShoulderZ;
        let shieldForearmX = REST.shieldForearmX + Math.sin(t * 2.2 + 0.9) * 0.02;
        let shieldTiltX = 0.08;
        let shieldTiltZ = -0.05;
        let bladeShoulderX = REST.bladeShoulderX + Math.sin(t * 2.2 + 0.2) * 0.02;
        let bladeShoulderY = 0;
        let bladeShoulderZ = REST.bladeShoulderZ;
        let bladeForearmX = REST.bladeForearmX + Math.sin(t * 2.2 + 0.6) * 0.02;
        let bladeWristX = REST.bladeWristX + Math.sin(t * 2.2 + 0.8) * 0.04;

        // 举盾目标
        hipY = lerp(hipY, REST.hipY - 0.085, bb);
        bodyX = lerp(bodyX, 0.16, bb);
        bodyZ = lerp(bodyZ, 0, bb);
        shieldShoulderX = lerp(shieldShoulderX, -1.28, bb);
        shieldShoulderY = lerp(shieldShoulderY, 0.12, bb);
        shieldShoulderZ = lerp(shieldShoulderZ, -0.02, bb);
        shieldForearmX = lerp(shieldForearmX, -0.78, bb);
        shieldTiltX = lerp(shieldTiltX, -0.12, bb);
        shieldTiltZ = lerp(shieldTiltZ, -0.03, bb);
        headX = lerp(headX, 0.1, bb);
        bladeShoulderX = lerp(bladeShoulderX, 0.12, bb);
        bladeShoulderZ = lerp(bladeShoulderZ, 0.38, bb);
        bladeForearmX = lerp(bladeForearmX, -1.05, bb);
        bladeWristX = lerp(bladeWristX, -1.35, bb);

        let earLz = -0.3 - Math.sin(t * 2.6) * 0.04;
        let earRz = 0.3 + Math.sin(t * 2.6 + 0.4) * 0.04;
        let earRx = -0.06;
        let tailWag = Math.sin(t * 6.5) * 0.26 + Math.sin(t * 1.3) * 0.08;
        let tailLift = -0.55 + Math.sin(t * 2.4) * 0.05;
        let tailMidCurl = 1.05 + Math.sin(t * 3.1) * 0.06;
        let legSwing = 0;
        earRx -= bb * 0.26;
        earLz += bb * 0.14;
        earRz -= bb * 0.14;

        let glow = 0.1;
        if (th) {
            const k = th.elapsed;
            const startup = th.startup;
            const activeEnd = th.activeEnd;
            const total = th.total;
            const S = [
                [0, REST.bladeShoulderX], [startup * 0.92, 0.6], [startup + 0.055, -1.34],
                [activeEnd, -1.36], [activeEnd + (total - activeEnd) * 0.45, -1.1], [total, REST.bladeShoulderX],
            ] as const;
            const F = [
                [0, REST.bladeForearmX], [startup * 0.92, -1.42], [startup + 0.055, -0.04],
                [activeEnd, -0.04], [activeEnd + (total - activeEnd) * 0.45, -0.45], [total, REST.bladeForearmX],
            ] as const;
            const W = [
                [0, REST.bladeWristX], [startup * 0.92, -1.1], [startup + 0.055, 0.12],
                [activeEnd, 0.12], [activeEnd + (total - activeEnd) * 0.45, -0.8], [total, REST.bladeWristX],
            ] as const;
            const L = [
                [0, 0], [startup * 0.92, -0.075], [startup + 0.07, 0.43], [activeEnd, 0.35],
                [activeEnd + (total - activeEnd) * 0.5, 0.16], [total, 0],
            ] as const;
            const B = [
                [0, REST.bodyX], [startup * 0.92, -0.1], [startup + 0.07, 0.31], [activeEnd, 0.25], [total, REST.bodyX],
            ] as const;
            const SL = [
                [0, shieldShoulderX], [startup * 0.92, shieldShoulderX + 0.25], [startup + 0.07, -0.08],
                [activeEnd, -0.12], [total, shieldShoulderX],
            ] as const;
            bladeShoulderX = sampleKeys(S, k);
            bladeShoulderZ = sampleKeys([
                [0, bladeShoulderZ], [startup * 0.92, 0.36], [startup + 0.055, 0.02], [activeEnd, 0.02], [total, REST.bladeShoulderZ],
            ] as const, k);
            bladeForearmX = sampleKeys(F, k);
            bladeWristX = sampleKeys(W, k);
            rigZ = sampleKeys(L, k);
            bodyX = sampleKeys(B, k);
            shieldShoulderX = sampleKeys(SL, k);
            shieldShoulderZ = lerp(shieldShoulderZ, -0.5, smoothstep(0, startup * 0.9, k) * (1 - smoothstep(activeEnd, total, k)));
            shieldForearmX = lerp(shieldForearmX, -0.8, 0.4);
            hipY -= 0.035 * Math.sin(clamp01(k / total) * Math.PI);
            bodyZ *= 0.35;
            headX = -bodyX * 0.45;
            headY *= 0.2;
            legSwing = clamp01(rigZ * 2.2) * 0.55;
            earRx += sampleKeys([
                [0, 0], [startup * 0.92, 0.35], [startup + 0.06, -0.4], [activeEnd, -0.1], [total, 0],
            ] as const, k);
            tailWag = sampleKeys([
                [0, tailWag], [startup + 0.06, 0.5], [activeEnd, -0.3], [total, tailWag],
            ] as const, k);
            const inWindow = k >= startup - 0.02 && k < activeEnd + 0.05;
            glow = inWindow ? 1 : lerp(0.1, 0.45, 1 - Math.abs((k - startup) / Math.max(0.01, startup)));
            glow = clamp01(glow);
        }

        // 剑斗方向化解动作
        const def = playing ? snapshot.swordplay?.defense ?? null : null;
        if (def && def.elapsed < def.total) {
            const k = clamp01(def.elapsed / Math.max(0.01, def.total));
            const w = Math.sin(Math.min(1, k * 2.2) * Math.PI * 0.5) * (1 - smoothstep(0.68, 1, k));
            if (def.kind === 'parry') {
                if (def.direction === 'up') {
                    bladeShoulderX = lerp(bladeShoulderX, -2.35, w);
                    bladeShoulderZ = lerp(bladeShoulderZ, 0.18, w);
                    bladeForearmX = lerp(bladeForearmX, -0.3, w);
                    bladeWristX = lerp(bladeWristX, 0.12, w);
                } else {
                    const side = def.direction === 'upLeft' ? 1 : -1;
                    bladeShoulderX = lerp(bladeShoulderX, -1.82, w);
                    bladeShoulderZ = lerp(bladeShoulderZ, 0.4 + side * 0.58, w);
                    bladeForearmX = lerp(bladeForearmX, -0.45, w);
                    bladeWristX = lerp(bladeWristX, 0.36, w);
                    bodyZ += side * 0.14 * w;
                }
                glow = Math.max(glow, 0.65 * w);
            } else {
                shieldShoulderX = lerp(shieldShoulderX, -1.36, w);
                const shieldSide = def.direction === 'downLeft' ? 1 : def.direction === 'downRight' ? -1 : 0;
                shieldTiltZ += (shieldSide !== 0 ? shieldSide * 0.46 : 0.55) * w;
                if (shieldSide !== 0) bodyZ += shieldSide * 0.08 * w;
                if (def.grade === 'miss') rigZ += Math.sin(k * Math.PI) * 0.04 * w;
            }
        }

        // 剑斗盾击
        const strike = playing ? snapshot.swordplay?.strike ?? null : null;
        if (strike && strike.kind === 'bash') {
            const k = clamp01(strike.elapsed / Math.max(0.01, strike.total));
            const wind = smoothstep(0, 0.16, k) * (1 - smoothstep(0.24, 0.42, k));
            const shove = smoothstep(0.16, 0.38, k) * (1 - smoothstep(0.62, 1, k));
            rigZ += -0.12 * wind + 0.42 * shove;
            hipY -= 0.05 * shove;
            bodyX = lerp(bodyX, -0.14, wind);
            bodyX = lerp(bodyX, 0.34, shove);
            shieldShoulderX = lerp(shieldShoulderX, -0.72, wind);
            shieldShoulderX = lerp(shieldShoulderX, -1.52, shove);
            shieldShoulderZ = lerp(shieldShoulderZ, -0.06, shove);
            shieldForearmX = lerp(shieldForearmX, -1.25, wind);
            shieldForearmX = lerp(shieldForearmX, -0.32, shove);
            shieldTiltX += 0.34 * shove - 0.12 * wind;
            headX = lerp(headX, 0.16, shove);
            headY *= 0.25;
            earRx += 0.32 * wind - 0.4 * shove;
            tailWag = lerp(tailWag, 0.55, shove);
            legSwing = Math.max(legSwing, 0.45 * shove);
            glow = Math.max(glow, 0.35 * wind);
        }

        if (this.flinchTimer > 0) {
            const f = Math.sin((1 - this.flinchTimer) * Math.PI) * this.flinchTimer;
            rigZ -= 0.12 * f;
            bodyX -= 0.26 * f;
            headX -= 0.2 * f;
            earRx -= 0.3 * f;
            shieldShoulderX -= 0.25 * f;
            bladeShoulderX += 0.2 * f;
        }

        if (this.blockPulse > 0) {
            const pb = this.blockPulse;
            rigZ -= Math.sin((1 - pb) * Math.PI) * 0.08 * pb;
            shieldTiltX += Math.sin((1 - pb) * Math.PI) * 0.14 * pb;
            earRx -= pb * 0.2;
        }

        if (this.hitTimer > 0) {
            const hk = 1 - this.hitTimer;
            const fall = easeOutCubic(clamp01(hk / KNOCKDOWN_PROGRESS));
            const bounce = hk < KNOCKDOWN_PROGRESS ? Math.sin((hk / KNOCKDOWN_PROGRESS) * Math.PI) * 0.14 : 0;
            rigRotX = -0.8 * fall;
            rigZ = -0.15 * easeOutQuad(fall);
            rigY = bounce + 0.03 * fall;
            bodyX = lerp(0.05, -0.25, fall);
            bladeShoulderX = lerp(bladeShoulderX, -2.35, fall);
            bladeShoulderZ = lerp(bladeShoulderZ, 0.65, fall);
            bladeForearmX = lerp(bladeForearmX, -0.15, fall);
            bladeWristX = lerp(bladeWristX, -0.7, fall);
            shieldShoulderX = lerp(shieldShoulderX, -1.95, fall);
            shieldShoulderZ = lerp(shieldShoulderZ, -0.55, fall);
            shieldForearmX = lerp(shieldForearmX, -0.25, fall);
            shieldTiltX = 0;
            headX = lerp(headX, -0.4, fall);
            earRx = lerp(earRx, -0.85, fall);
            earLz = lerp(earLz, -0.95, fall);
            earRz = lerp(earRz, 0.95, fall);
            tailWag = 0;
            tailLift = lerp(tailLift, 0.2, fall);
            legSwing = 0;
            setRotation(this.legL, lerp(0.05, 0.7, fall), 0, 0);
            setRotation(this.legR, lerp(0.05, 0.45, fall), 0, 0);
        } else {
            setRotation(this.legL, 0.03 - legSwing * 0.8, 0, 0);
            setRotation(this.legR, -0.03 + legSwing, 0, 0);
        }

        if (this.victoryTimer > 0) {
            const vk = 1 - this.victoryTimer;
            const hop = Math.abs(Math.sin(vk * Math.PI * 2.6)) * 0.3 * Math.pow(1 - vk, 0.4);
            rigY += hop;
            const raise = smoothstep(0, 0.12, vk) * (1 - smoothstep(0.86, 1, vk));
            bodyX = lerp(bodyX, -0.12 + Math.sin(vk * 20) * 0.02, raise);
            bladeShoulderX = lerp(bladeShoulderX, -2.45, raise);
            bladeShoulderZ = lerp(bladeShoulderZ, 0.55, raise);
            bladeForearmX = lerp(bladeForearmX, -0.25, raise);
            bladeWristX = lerp(bladeWristX, -0.5, raise);
            shieldShoulderX = lerp(shieldShoulderX, -2.2, raise);
            shieldShoulderZ = lerp(shieldShoulderZ, -0.5, raise);
            shieldForearmX = lerp(shieldForearmX, -0.45, raise);
            shieldTiltX = lerp(shieldTiltX, -0.2, raise);
            headX = lerp(headX, -0.18 + Math.sin(vk * 22) * 0.03, raise);
            earRx -= Math.abs(hop) * 0.8;
            tailWag = Math.sin(t * 24) * 0.55;
            bodyZ = Math.sin(vk * 19) * 0.06;
        }

        this.rig.setPosition(0, rigY, rigZ);
        setRotation(this.rig, rigRotX, 0, 0);
        this.hip.setPosition(0, hipY, 0);
        setRotation(this.body, bodyX, bodyY, bodyZ);
        setRotation(this.head, headX, headY, headZ);
        setRotation(this.earL, earRx, 0, earLz);
        setRotation(this.earR, earRx, 0, earRz);
        setRotation(this.tail, tailLift, tailWag * 0.45, tailWag);
        setRotation(this.tailMid, tailMidCurl, 0, 0);
        setRotation(this.shoulderShield, shieldShoulderX, shieldShoulderY, shieldShoulderZ);
        setRotation(this.forearmShield, shieldForearmX, 0, 0);
        setRotation(this.shield, -(shieldShoulderX + shieldForearmX) + shieldTiltX, -0.06, shieldTiltZ);
        setRotation(this.shoulderBlade, bladeShoulderX, bladeShoulderY, bladeShoulderZ);
        setRotation(this.forearmBlade, bladeForearmX, 0, 0);
        setRotation(this.wristBlade, bladeWristX, 0, 0);

        const shieldGlowScale = 0.54 + bb * 0.05 + this.blockPulse * 0.07;
        this.shieldGlow.setScale(shieldGlowScale * 1.6, shieldGlowScale * 1.6, 0.15);
        this.daggerGlow.setScale(0.45 + glow * 0.55, 0.45 + glow * 0.55, 0.45 + glow * 0.15);
    }

    getShieldWorldPosition(out?: Vec3): Vec3 {
        const res = out ?? new Vec3();
        this.shield.getWorldPosition(res);
        return res;
    }

    private applyPose(): void {
        this.rig.setPosition(0, 0, 0);
        setRotation(this.body, REST.bodyX, 0, 0);
        setRotation(this.shoulderShield, REST.shieldShoulderX, 0, REST.shieldShoulderZ);
        setRotation(this.forearmShield, REST.shieldForearmX, 0, 0);
        setRotation(this.shield, -(REST.shieldShoulderX + REST.shieldForearmX) + 0.08, -0.06, -0.05);
        setRotation(this.shoulderBlade, REST.bladeShoulderX, 0, REST.bladeShoulderZ);
        setRotation(this.forearmBlade, REST.bladeForearmX, 0, 0);
        setRotation(this.wristBlade, REST.bladeWristX, 0, 0);
        setRotation(this.earL, -0.06, 0, -0.3);
        setRotation(this.earR, -0.06, 0, 0.3);
    }
}
