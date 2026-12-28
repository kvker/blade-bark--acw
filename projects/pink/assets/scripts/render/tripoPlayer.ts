/**
 * Tripo（AI 图生 3D）刀盾狗模型视图：高精度烘焙网格 + 贴图，整体程序化姿态动画。
 * 节点朝向：模型在 .glb 中已面向 +Z、底部落在 y=0、左右已镜像（刀在屏幕左 / 盾在屏幕右，对应 STRIKE / BLOCK）。
 * 外层 group 旋转 180° 后镜头看到角色背面，与旧版程序化视图一致。
 */
import { Color, Layers, Material, MeshRenderer, Node, Prefab, TextureBase, Vec3, instantiate } from 'cc';
import type { EngineEvent, GameSnapshot } from '../game/types';
import { clamp01, damp, easeOutCubic, lerp, sampleKeys, smoothstep } from './easing';
import { LAYOUT } from './layout';
import { createGroup, createMeshNode, setRotation } from './cocos';
import { PALETTE } from './palette';

/** 玩家视图接口（PlayerView 与 TripoPlayerView 共用）。 */
export interface PlayerViewLike {
    readonly group: Node;
    onEvent(ev: EngineEvent): void;
    resetPose(): void;
    update(dt: number, snapshot: GameSnapshot, rawTime: number): void;
    getShieldWorldPosition(out?: Vec3): Vec3;
}

export class TripoPlayerView implements PlayerViewLike {
    readonly group: Node;
    private readonly rig: Node;
    private readonly model: Node;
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

        // 实例化 Tripo 模型，保留 glTF 导入的 PBR 材质与贴图
        this.model = instantiate(prefab);
        this.model.name = 'PlayerTripoModel';
        this.normalizeModel(this.model);
        this.model.setPosition(0, 0, 0);
        this.model.setScale(0.82, 0.82, 0.82);
        this.rig.addChild(this.model);

        // 交互标记点（供特效与盾挡/攻击定位使用）
        this.shieldMarker = createGroup(this.rig, 'ShieldMarker');
        this.shieldMarker.setPosition(-0.45, 0.48, 0.13);
        this.daggerMarker = createGroup(this.rig, 'DaggerMarker');
        this.daggerMarker.setPosition(0.41, 0.64, 0.15);

        // 盾/刀光晕（低透明度叠加，表现蓄力与格挡反馈）
        this.shieldGlow = createMeshNode(this.shieldMarker, 'ShieldGlow', 'sphere', PALETTE.fxCyan, [0, 0, 0], [0.95, 1.05, 0.16], { alpha: 36, technique: 2 });
        this.daggerGlow = createMeshNode(this.daggerMarker, 'DaggerGlow', 'sphere', PALETTE.fxAmber, [0, 0, 0], [0.2, 0.2, 0.2], { alpha: 44, technique: 2 });

        this.shieldGlow.active = false;
        this.daggerGlow.active = false;
    }

    /** 统一 layer 为 DEFAULT，确保被 3D 相机渲染；并清理无用的动画组件（若存在）。 */
    private normalizeModel(root: Node): void {
        const walk = (node: Node): void => {
            node.layer = Layers.Enum.DEFAULT;
            const renderer = node.getComponent(MeshRenderer);
            if (renderer) {
                const mats = (renderer as unknown as { sharedMaterials?: Material[] }).sharedMaterials ?? [];
                for (let i = 0; i < mats.length; i++) {
                    const source = mats[i];
                    if (!source) continue;
                    const tex = source.getProperty('mainTexture') as TextureBase | null;
                    if (!tex) continue;
                    const mat = new Material();
                    mat.initialize({ effectName: 'builtin-unlit', technique: 0, defines: { USE_TEXTURE: true } });
                    mat.setProperty('mainTexture', tex);
                    mat.setProperty('mainColor', new Color(255, 255, 255, 255));
                    renderer.setSharedMaterial(mat, i);
                }
            }
            for (const child of node.children) walk(child);
        };
        walk(root);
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
        if (this.hitTimer > 0) this.hitTimer = Math.max(0, this.hitTimer - dt / 1.15);
        if (this.flinchTimer > 0) this.flinchTimer = Math.max(0, this.flinchTimer - dt / 0.45);
        if (this.victoryTimer > 0) this.victoryTimer = Math.max(0, this.victoryTimer - dt / 1.9);

        const playing = snapshot.phase === 'playing';
        const blocking = playing && snapshot.player.blocking;
        this.blockBlend = damp(this.blockBlend, blocking ? 1 : 0, 24, dt);
        const bb = this.blockBlend;
        const th = playing ? snapshot.player.thrust : null;

        const breathe = Math.sin(t * 2.2);
        let rigY = breathe * 0.014;
        let rigZ = 0;
        let rigX = 0;
        let rigRotX = breathe * 0.012;
        let rigRotY = Math.sin(t * 0.7) * 0.025;
        let rigRotZ = Math.sin(t * 1.1) * 0.018;
        let scaleX = 1 + breathe * 0.004;
        let scaleY = 1 - breathe * 0.003;
        let glow = 0.1;

        // 举盾：微微下蹲，身体向盾侧倾斜并后撤，做出迎击姿态
        rigY = lerp(rigY, -0.035, bb);
        rigZ = lerp(rigZ, -0.06, bb);
        rigRotZ = lerp(rigRotZ, -0.09, bb);
        rigRotX = lerp(rigRotX, 0.07, bb);
        scaleX = lerp(scaleX, 1.025, bb);
        scaleY = lerp(scaleY, 0.975, bb);
        rigX = lerp(rigX, 0.04, bb);

        // 刺击/斩击（经典模式）
        if (th) {
            const k = th.elapsed;
            const startup = th.startup;
            const activeEnd = th.activeEnd;
            const total = th.total;
            // 先蓄力后前冲（局部 +Z 指向敌人）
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
            const inWindow = k >= startup - 0.02 && k < activeEnd + 0.05;
            glow = inWindow ? 1 : clamp01(lerp(0.1, 0.5, 1 - Math.abs((k - startup) / Math.max(0.01, startup))));
        }

        // 剑斗模式：化解动作（按方向做整体闪避/格挡）
        const def = playing ? snapshot.swordplay?.defense ?? null : null;
        if (def && def.elapsed < def.total) {
            const k = clamp01(def.elapsed / Math.max(0.01, def.total));
            const w = Math.sin(Math.min(1, k * 2.2) * Math.PI * 0.5) * (1 - smoothstep(0.68, 1, k));
            if (def.kind === 'parry') {
                const side = def.direction === 'up' ? 0 : def.direction === 'upLeft' ? 1 : -1;
                rigRotZ += (side === 0 ? 0.18 : side * 0.2) * w;
                rigRotY += side * -0.18 * w;
                rigZ += 0.12 * w;
                rigY += 0.03 * w;
                rigRotX -= 0.16 * w;
                glow = Math.max(glow, 0.7 * w);
            } else {
                rigRotZ += (def.direction === 'downLeft' ? 0.22 : def.direction === 'downRight' ? -0.22 : 0) * w;
                rigX += (def.direction === 'downLeft' ? -0.1 : def.direction === 'downRight' ? 0.1 : 0) * w;
                rigRotX += 0.2 * w;
                rigZ -= 0.08 * w;
                if (def.grade === 'miss') rigRotZ += Math.sin(k * Math.PI) * 0.05 * w;
            }
        }

        // 剑斗盾击 / 连斩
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
                glow = Math.max(glow, 0.35 * wind);
            } else {
                const wind = smoothstep(0, 0.18, k) * (1 - smoothstep(0.3, 0.45, k));
                const sweep = smoothstep(0.22, 0.44, k) * (1 - smoothstep(0.68, 1, k));
                rigRotY += -0.35 * wind + 0.5 * sweep;
                rigRotZ += 0.16 * wind - 0.3 * sweep;
                rigZ += -0.08 * wind + 0.28 * sweep;
                rigRotX += 0.18 * sweep;
                glow = Math.max(glow, 0.5 * sweep);
            }
        }

        // 受击后仰
        if (this.flinchTimer > 0) {
            const f = Math.sin((1 - this.flinchTimer) * Math.PI) * this.flinchTimer;
            rigZ -= 0.12 * f;
            rigRotX -= 0.22 * f;
            rigRotZ += 0.12 * f;
            rigY += 0.02 * f;
        }

        if (this.blockPulse > 0) {
            const pb = this.blockPulse;
            rigZ -= Math.sin((1 - pb) * Math.PI) * 0.09 * pb;
            rigRotZ += Math.sin((1 - pb) * Math.PI) * 0.08 * pb;
            scaleX += 0.03 * pb;
            scaleY -= 0.02 * pb;
        }

        if (this.hitTimer > 0) {
            const hk = 1 - this.hitTimer;
            const fall = easeOutCubic(clamp01(hk / 0.42));
            const bounce = hk < 0.42 ? Math.sin((hk / 0.42) * Math.PI) * 0.14 : 0;
            rigRotX = lerp(rigRotX, -0.82, fall);
            rigZ = lerp(rigZ, -0.16, fall);
            rigY = lerp(rigY, 0.02 + bounce, fall);
            rigRotZ = lerp(rigRotZ, 0.15, fall);
            glow = 0;
        }

        if (this.victoryTimer > 0) {
            const vk = 1 - this.victoryTimer;
            const hop = Math.abs(Math.sin(vk * Math.PI * 2.6)) * 0.28 * Math.pow(1 - vk, 0.4);
            rigY += hop;
            rigRotY += Math.sin(vk * 22) * 0.08 * (1 - vk);
            rigRotZ += Math.sin(vk * 18) * 0.05;
            rigRotX = lerp(rigRotX, -0.12, smoothstep(0, 0.12, vk) * (1 - smoothstep(0.86, 1, vk)));
        }

        this.rig.setPosition(rigX, rigY, rigZ);
        setRotation(this.rig, rigRotX, rigRotY, rigRotZ);
        this.rig.setScale(scaleX, scaleY, scaleX);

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
