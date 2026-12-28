/**
 * 哥特月夜场景（Cocos 3D 版）：血月、城堡、远山、祭坛法阵、火把柱、墓碑、铁栅栏、枯树、云雾与环境粒子。
 * 由原 projects/game/src/render/world.ts 迁移为 builtin-unlit 纯色几何表现。
 */
import { Node } from 'cc';
import type { GameSnapshot } from '../game/types';
import type { Effects } from './effects';
import { clamp01, lerp, mulberry32 } from './easing';
import { LAYOUT } from './layout';
import { createCustomMeshNode, createGroup, createMeshNode, setRotation } from './cocos';
import { getArenaFloorMesh } from './geometry';
import { PALETTE } from './palette';

interface Torch {
    flame: Node;
    core: Node;
    phase: number;
    x: number;
    y: number;
    z: number;
}

function buildDeadTree(parent: Node, seed: number, scale = 1): Node {
    const root = createGroup(parent, 'DeadTree');
    const rand = mulberry32(seed);
    const grow = (p: Node, length: number, radius: number, depth: number): void => {
        const trunk = createMeshNode(p, 'Branch', 'cylinder', 0x0c0f1f, [0, length / 2, 0], [radius * 2, length, radius * 2], { euler: [0, 0, (rand() - 0.5) * 0.18] });
        void trunk;
        const tip = createGroup(p, 'Tip');
        tip.setPosition(0, length, 0);
        if (depth <= 0) return;
        const branches = depth > 1 ? 3 : 2;
        for (let i = 0; i < branches; i++) {
            const child = createGroup(tip, 'Child');
            const spread = (i - (branches - 1) / 2) * (0.55 + rand() * 0.35);
            setRotation(child, (rand() - 0.5) * 0.7, 0, spread + (rand() - 0.5) * 0.4);
            grow(child, length * (0.58 + rand() * 0.18), radius * 0.62, depth - 1);
        }
    };
    grow(root, 1.65, 0.17, 3);
    root.setScale(scale, scale, scale);
    return root;
}

function buildTombstone(parent: Node): Node {
    const g = createGroup(parent, 'Tomb');
    createMeshNode(g, 'Slab', 'box', 0x232b48, [0, 0.31, 0], [0.52, 0.62, 0.16]);
    createMeshNode(g, 'Top', 'cylinder', 0x232b48, [0, 0.62, 0], [0.52, 0.16, 0.52], { euler: [0, 0, Math.PI / 2] });
    createMeshNode(g, 'CrossV', 'box', 0x1a2138, [0, 0.42, 0.085], [0.07, 0.26, 0.02]);
    createMeshNode(g, 'CrossH', 'box', 0x1a2138, [0, 0.47, 0.085], [0.2, 0.065, 0.02]);
    return g;
}

function buildPillar(parent: Node, x: number, z: number, side: number, torches: Torch[]): Node {
    const g = createGroup(parent, 'Pillar');
    g.setPosition(x, 0, z);
    createMeshNode(g, 'Base', 'cylinder', 0x252d49, [0, 0.1, 0], [0.76, 0.2, 0.76]);
    createMeshNode(g, 'Shaft', 'cylinder', 0x353f61, [0, 0.84, 0], [0.38, 1.28, 0.38]);
    createMeshNode(g, 'Ring', 'cylinder', 0x252d49, [0, 1.26, 0], [0.4, 0.08, 0.4]);
    createMeshNode(g, 'Top', 'box', 0x353f61, [0, 1.5, 0], [0.42, 0.13, 0.42]);
    createMeshNode(g, 'Bowl', 'cylinder', 0x1b2238, [0, 1.635, 0], [0.48, 0.18, 0.48]);
    const halo = createMeshNode(g, 'FlameHalo', 'sphere', 0xff8a3c, [0, 2.0, 0.02], [1.25, 1.8, 0.8], { alpha: 20, technique: 2 });
    void halo;
    const flame = createMeshNode(g, 'Flame', 'sphere', 0xff9a3c, [0, 1.98, 0], [0.3, 0.62, 0.28], { alpha: 140, technique: 2 });
    const core = createMeshNode(g, 'FlameCore', 'sphere', 0xffd98a, [0, 1.9, 0.02], [0.16, 0.34, 0.16], { alpha: 190, technique: 2 });
    createMeshNode(g, 'TorchPool', 'cylinder', 0xff9a4a, [0, 0.03, 0.25], [2.6, 0.01, 2.1], { alpha: 24, technique: 2, unlit: true });
    torches.push({ flame, core, phase: side * 1.7 + 0.4, x, y: 2.05, z: z + 0.1 });
    return g;
}

function buildCastle(parent: Node): Node {
    const g = createGroup(parent, 'Castle');
    const dark = 0x0c1027;
    const win = PALETTE.castleWindow;
    const tower = (x: number, w: number, h: number, roofH: number): void => {
        createMeshNode(g, 'Body', 'box', 0x0b0f22, [x, h / 2 - 0.4, 0], [w, h, w]);
        createMeshNode(g, 'Roof', 'cone', 0x080b18, [x, h - 0.4 + roofH / 2, 0], [w * 1.22, roofH, w * 1.22], { euler: [0, Math.PI / 4, 0] });
        createMeshNode(g, 'Spire', 'cone', dark, [x, h - 0.4 + roofH + 0.14, 0], [0.07, 0.34, 0.07], { euler: [0, Math.PI / 4, 0] });
        if (h > 1.8) {
            createMeshNode(g, 'Win', 'box', win, [x, h * 0.62 - 0.2, w / 2 + 0.011], [0.11, 0.24, 0.02], { unlit: true });
            createMeshNode(g, 'Win2', 'box', win, [x - w * 0.22, h * 0.42 - 0.2, w / 2 + 0.011], [0.09, 0.19, 0.02], { unlit: true });
        }
    };
    createMeshNode(g, 'Keep', 'box', 0x0b0f22, [0.25, 0.75, -0.25], [1.15, 2.3, 0.9]);
    createMeshNode(g, 'KeepRoof', 'cone', dark, [0.25, 2.425, -0.25], [1.3, 1.05, 1.3], { euler: [0, Math.PI / 4, 0] });
    tower(-0.72, 0.52, 3.05, 1.05);
    tower(1.22, 0.46, 2.55, 0.92);
    tower(-1.35, 0.34, 1.7, 0.62);
    createMeshNode(g, 'Wall', 'box', 0x0d1229, [0.1, 0.0, -0.4], [2.9, 0.85, 0.7]);
    createMeshNode(g, 'RoseWindow', 'cylinder', win, [0.25, 1.15, 0.205], [0.32, 0.02, 0.32], { euler: [Math.PI / 2, 0, 0], unlit: true });
    for (const [wx, wy] of [[-0.08, 0.55], [0.58, 0.55], [0.25, 0.25]] as const) {
        createMeshNode(g, 'SmallWin', 'box', win, [wx, wy, 0.205], [0.08, 0.2, 0.02], { unlit: true });
    }
    return g;
}

function buildCloud(parent: Node, seed: number): Node {
    const g = createGroup(parent, 'Cloud');
    const rand = mulberry32(seed);
    const count = 4 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i++) {
        createMeshNode(g, 'Puff', 'sphere', PALETTE.cloud, [(i - count / 2) * 0.48 + rand() * 0.3, (rand() - 0.5) * 0.22, (rand() - 0.5) * 0.2], [0.9 + rand() * 0.8, 0.5 + rand() * 0.25, 0.6], { alpha: 82, technique: 1 });
    }
    return g;
}

export class WorldView {
    private readonly root: Node;
    private readonly torches: Torch[] = [];
    private readonly clouds: Array<{ node: Node; speed: number; baseX: number }> = [];
    private readonly trees: Node[] = [];
    private readonly fogLayers: Array<{ node: Node; speed: number; baseX: number; phase: number }> = [];
    private readonly rune: Node;
    private emberAcc = 0;
    private flyAcc = 0;

    constructor(parent: Node, private readonly effects: Effects) {
        this.root = createGroup(parent, 'World');
        const rand = mulberry32(20261214);

        // 天空渐变背板（分层色带）
        createMeshNode(this.root, 'SkyTop', 'box', 0x04060f, [0, 8, -16], [46, 12, 0.1], { unlit: true });
        createMeshNode(this.root, 'SkyMid', 'box', 0x0f1230, [0, 2, -16], [46, 8, 0.1], { unlit: true });
        createMeshNode(this.root, 'SkyLow', 'box', 0x241c46, [0, -2.2, -16], [46, 4, 0.1], { unlit: true });

        // 星空
        for (let i = 0; i < 70; i++) {
            const star = createMeshNode(this.root, 'Star', 'sphere', PALETTE.star, [(rand() - 0.5) * 30, 2.2 + rand() * 11, -12 - rand() * 2.5], rand() * 0.1 + 0.04, { unlit: true, technique: 2 });
            star.setScale(star.scale.x, star.scale.x, star.scale.x);
        }

        // 月亮与光晕
        const moonGroup = createGroup(this.root, 'Moon');
        moonGroup.setPosition(-2.02, 2.12, -8.3);
        createMeshNode(moonGroup, 'HaloOuter', 'sphere', PALETTE.moonHalo, [0, 0, -0.1], [5.2, 5.2, 0.4], { alpha: 34, technique: 1 });
        createMeshNode(moonGroup, 'HaloInner', 'sphere', 0xfff2cc, [0, 0, -0.05], [2.7, 2.7, 0.3], { alpha: 70, technique: 1 });
        createMeshNode(moonGroup, 'Moon', 'sphere', PALETTE.moon, [0, 0, 0], [1.28, 1.28, 1.28], { unlit: true });
        const craterMat = 0xe6c98a;
        for (const [cx, cy, cr] of [[-0.22, 0.18, 0.3], [0.24, -0.12, 0.22], [0.02, 0.36, 0.16], [-0.3, -0.26, 0.18]] as const) {
            createMeshNode(moonGroup, 'Crater', 'cylinder', craterMat, [cx, cy, 0.58], [cr, 0.02, cr], { euler: [Math.PI / 2, 0, 0], unlit: true });
        }

        // 云
        for (const [seed, x, y, z, scale] of [
            [11, -2.4, 2.08, -8.1, 0.68],
            [23, -0.6, 2.58, -8.8, 0.55],
            [37, 1.9, 1.98, -8.2, 0.62],
            [51, 4.4, 2.72, -9.5, 0.75],
        ] as const) {
            const cloud = buildCloud(this.root, seed);
            cloud.setPosition(x, y, z);
            cloud.setScale(scale, scale, scale);
            this.clouds.push({ node: cloud, speed: 0.018 + rand() * 0.02, baseX: x });
        }

        // 远山
        for (const [mx, mh, mz, mw] of [[-7.5, 3.0, -13, 5.2], [-2.8, 2.1, -12.5, 4.2], [3.2, 2.6, -13, 5.6], [8.2, 3.4, -13.5, 6.2]] as const) {
            createMeshNode(this.root, 'Mountain', 'cone', 0x0b1028, [mx, -0.2 + mh / 2 - 0.6, mz], [mw * 2, mh, mw * 2], { euler: [0, Math.PI / 5, 0], unlit: true });
        }

        // 城堡
        const castle = buildCastle(this.root);
        castle.setPosition(0.55, -0.88, -8.0);
        castle.setScale(0.92, 0.92, 0.92);

        // 地面与祭坛
        createMeshNode(this.root, 'OuterGround', 'cylinder', 0x05070e, [0, -0.35, 0], [92, 0.1, 92], { unlit: true });
        createMeshNode(this.root, 'Dais', 'cylinder', 0x161b32, [0, -0.16, 0], [(LAYOUT.arenaRadius + 0.3) * 2, 0.32, (LAYOUT.arenaRadius + 0.3) * 2]);
        createMeshNode(this.root, 'Trim', 'torus', 0x3a466e, [0, 0.0, 0], [LAYOUT.arenaRadius * 2 + 0.08, 0.15, LAYOUT.arenaRadius * 2 + 0.08], { unlit: true });
        // 地面分色环：扇形分块顶点色（深紫/靛蓝低多边形祭坛）
        const floorMesh = getArenaFloorMesh([0, 0.62, 1.2, 1.78, 2.32, LAYOUT.arenaRadius], 26, [0x2b2c55, 0x332b60, 0x24274e, 0x3b336a, 0x2e2f5e]);
        createCustomMeshNode(this.root, 'ArenaFloor', floorMesh, 0xffffff, [0, 0.004, 0], 1, { vcolor: true });
        createMeshNode(this.root, 'RuneRing', 'torus', PALETTE.rune, [0, 0.02, -0.05], [2.7, 0.05, 2.7], { alpha: 110, technique: 1 });
        this.rune = createGroup(this.root, 'Rune');
        this.rune.setPosition(0, 0.015, -0.05);
        createMeshNode(this.rune, 'RuneBar1', 'box', PALETTE.rune, [0, 0, 0], [2.4, 0.02, 0.04], { alpha: 140, technique: 2 });
        createMeshNode(this.rune, 'RuneBar2', 'box', PALETTE.rune, [0, 0, 0], [0.04, 0.02, 2.4], { alpha: 140, technique: 2 });
        createMeshNode(this.rune, 'RuneBar3', 'box', PALETTE.rune, [0, 0, 0], [2.4, 0.02, 0.04], { alpha: 90, technique: 2, euler: [0, Math.PI / 4, 0] });
        createMeshNode(this.rune, 'RuneBar4', 'box', PALETTE.rune, [0, 0, 0], [2.4, 0.02, 0.04], { alpha: 90, technique: 2, euler: [0, -Math.PI / 4, 0] });

        // 火把柱
        buildPillar(this.root, -2.08, -1.25, -1, this.torches);
        buildPillar(this.root, 2.08, -1.25, 1, this.torches);

        // 墓碑
        const tombSpots: Array<[number, number, number, number]> = [
            [-1.62, -3.15, 0.2, 0.12], [1.2, -3.35, -0.15, -0.1], [2.85, -2.5, -0.35, 0.18],
            [-2.95, -2.4, 0.3, -0.16], [0.35, -3.75, 0.05, 0.06], [-4.0, -3.2, 0.15, 0.1], [4.1, -3.4, -0.2, -0.1],
        ];
        for (const [tx, tz, ry, rz] of tombSpots) {
            const tomb = buildTombstone(this.root);
            tomb.setPosition(tx, -0.28, tz);
            setRotation(tomb, 0, ry, rz);
            const s = 0.9 + rand() * 0.35;
            tomb.setScale(s, s, s);
        }

        // 铁栅栏
        for (let i = 0; i < 23; i++) {
            const x = -7.8 + i * 0.72;
            createMeshNode(this.root, 'FencePost', 'cylinder', 0x111524, [x, 0.42, -4.55], [0.08, 1.35, 0.08]);
            createMeshNode(this.root, 'FenceTip', 'cone', 0x111524, [x, 1.2, -4.55], [0.14, 0.22, 0.14]);
        }
        for (const y of [0.22, 0.92]) {
            createMeshNode(this.root, 'FenceBar', 'box', 0x111524, [0.9, y, -4.55], [16.4, 0.055, 0.055]);
        }

        // 枯树
        for (const [seed, x, z, scale, rot] of [[101, -3.7, -2.9, 1.25, 0.4], [202, 3.9, -3.1, 1.35, -0.6], [303, -6.2, -5.0, 1.5, 1.1], [404, 6.5, -5.2, 1.6, -0.9]] as const) {
            const tree = buildDeadTree(this.root, seed);
            tree.setPosition(x, -0.3, z);
            setRotation(tree, 0, rot, 0);
            tree.setScale(scale, scale, scale);
            this.trees.push(tree);
        }

        // 雾气层
        const layers: Array<[number, number, number, number, number, number, number]> = [
            [15, 2.1, 0, 0.35, -3.4, 0.3, 0x9db0ec],
            [13, 1.7, 1.5, 0.25, -2.4, 0.2, 0xb79be8],
            [11, 1.3, -1.2, 0.16, 2.8, 0.16, 0x8fa6e0],
            [17, 2.2, 0, 0.5, -5.2, 0.26, 0x7f90d8],
        ];
        for (let i = 0; i < layers.length; i++) {
            const [w, h, x, y, z, opacity, color] = layers[i];
            const alpha = Math.round(opacity * 150);
            const node = createMeshNode(this.root, 'FogLayer', 'box', color, [x, y, z], [w, h * 0.55, 0.05], { alpha, technique: 1 });
            this.fogLayers.push({ node, speed: (i % 2 === 0 ? 1 : -1) * (0.06 + i * 0.015), baseX: x, phase: i * 1.8 });
        }
        const fg = createMeshNode(this.root, 'FogFront', 'box', 0x8496d8, [0, 0.25, 3.4], [12, 1.2, 0.05], { alpha: 22, technique: 1 });
        this.fogLayers.push({ node: fg, speed: 0.05, baseX: 0, phase: 0.7 });
    }

    update(dt: number, time: number, snapshot: GameSnapshot): void {
        for (const torch of this.torches) {
            const f = 0.84 + 0.12 * Math.sin(time * 12.3 + torch.phase) + 0.06 * Math.sin(time * 29.7 + torch.phase * 2.1) + 0.04 * Math.sin(time * 6.1 + torch.phase);
            torch.flame.setScale(0.3 * (0.94 + 0.08 * Math.sin(time * 15 + torch.phase)), 0.62 * (0.92 + 0.1 * f), 0.28);
            torch.flame.setPosition(Math.sin(time * 9 + torch.phase) * 0.015, 1.98, 0);
            torch.core.setScale(0.16 + 0.025 * Math.sin(time * 18 + torch.phase), 0.34 + 0.05 * f, 0.16);
            torch.core.setPosition(-Math.sin(time * 11 + torch.phase) * 0.02, 1.9, 0.02);
        }
        this.rune.setRotationFromEuler(0, 0.2 + time * 0.035, 0);
        for (const cloud of this.clouds) {
            cloud.node.setPosition(cloud.baseX + Math.sin(time * cloud.speed * 2 + cloud.baseX) * 0.45, cloud.node.position.y, cloud.node.position.z);
        }
        for (let i = 0; i < this.trees.length; i++) {
            const tree = this.trees[i];
            tree.setRotationFromEuler(0, tree.eulerAngles.y, Math.sin(time * 0.7 + i * 1.3) * 0.018);
        }
        for (const layer of this.fogLayers) {
            layer.node.setPosition(layer.baseX + Math.sin(time * 0.16 + layer.phase) * 0.9, layer.node.position.y, layer.node.position.z);
        }
        void snapshot;

        this.emberAcc += dt;
        while (this.emberAcc >= 0.065) {
            this.emberAcc -= 0.065;
            const torch = this.torches[Math.floor(Math.random() * this.torches.length)];
            this.effects.emitEmber({
                x: torch.x + (Math.random() - 0.5) * 0.25,
                y: torch.y + Math.random() * 0.25,
                z: torch.z + (Math.random() - 0.5) * 0.2,
                vx: (Math.random() - 0.5) * 0.35,
                vy: 0.55 + Math.random() * 0.8,
                vz: (Math.random() - 0.5) * 0.2,
                color: Math.random() < 0.35 ? PALETTE.fxGold : PALETTE.torch,
                size: 0.035 + Math.random() * 0.045,
                life: 1.1 + Math.random() * 1.2,
                growth: -0.45,
            });
        }
        this.flyAcc += dt;
        while (this.flyAcc >= 0.32) {
            this.flyAcc -= 0.32;
            const side = Math.random() < 0.5 ? -1 : 1;
            this.effects.emitEmber({
                x: side * (0.6 + Math.random() * 1.9),
                y: 0.35 + Math.random() * 1.4,
                z: -2.4 + Math.random() * 3.8,
                vx: (Math.random() - 0.5) * 0.18,
                vy: 0.05 + Math.random() * 0.16,
                vz: (Math.random() - 0.5) * 0.15,
                color: Math.random() < 0.55 ? 0xc8f0a8 : 0xffe6a8,
                size: 0.045 + Math.random() * 0.035,
                life: 2.4 + Math.random() * 2.2,
                growth: -0.2,
            });
        }
    }
}
