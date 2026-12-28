/**
 * Cocos 渲染基础工具：共享 primitive 网格、unlit 材质缓存、节点/颜色/欧拉角辅助。
 * 对应原 Three.js 渲染层中的 materials.ts；全部使用 builtin-unlit 纯色材质，无外部贴图资源。
 */
import { Color, Layers, Material, Mesh, MeshRenderer, Node, primitives, utils } from 'cc';
import { bakeFlatGeometry } from './shading';

export type MeshKind =
    | 'box'
    | 'sphere'
    | 'cylinder'
    | 'cone'
    | 'capsule'
    | 'torus'
    | 'circle'
    | 'quad'
    | 'plane';

const meshCache = new Map<string, Mesh>();
const opaqueMatCache = new Map<string, Material>();
const alphaMatCache = new Map<string, Material>();
const addMatCache = new Map<string, Material>();

export function hexToRgba(hex: number, alpha = 255): Color {
    const r = (hex >> 16) & 0xff;
    const g = (hex >> 8) & 0xff;
    const b = hex & 0xff;
    return new Color(r, g, b, alpha);
}

function buildRawGeometry(kind: MeshKind): primitives.IGeometry {
    switch (kind) {
        case 'sphere':
            return primitives.sphere(0.5, { segments: 10 });
        case 'cylinder':
            return primitives.cylinder(0.5, 0.5, 1, { radialSegments: 10, heightSegments: 1 });
        case 'cone':
            return primitives.cone(0.5, 1, { radialSegments: 8, heightSegments: 1 });
        case 'capsule':
            return primitives.capsule(0.5, 0.5, 1, { sides: 10, heightSegments: 3 });
        case 'torus':
            return primitives.torus(0.5, 0.018, { radialSegments: 5, tubularSegments: 24 }) as primitives.IGeometry;
        case 'circle':
            return primitives.circle({ segments: 24 });
        case 'quad':
            return primitives.quad();
        case 'plane':
            return primitives.plane({ width: 1, length: 1, widthSegments: 1, lengthSegments: 1 });
        case 'box':
        default:
            return primitives.box({ width: 1, height: 1, length: 1 });
    }
}

/** 单位网格（展开为平面三角形并烘焙顶点明暗）：box=1³，sphere/cylinder/cone/capsule/torus 直径/高约 1。 */
export function getMesh(kind: MeshKind): Mesh {
    const cached = meshCache.get(kind);
    if (cached) {
        return cached;
    }
    const raw = buildRawGeometry(kind);
    const baked = bakeFlatGeometry(raw.positions, raw.normals, raw.uvs, raw.indices);
    const mesh = utils.MeshUtils.createMesh({
        positions: baked.positions,
        normals: baked.normals,
        uvs: baked.uvs,
        colors: baked.colors,
        indices: baked.indices,
    });
    meshCache.set(kind, mesh);
    return mesh;
}

/** builtin-unlit 材质：technique 0=opaque，1=transparent（alpha 混合），2=add（叠加）。 */
export function getUnlitMaterial(hex: number, opts: { alpha?: number; technique?: number; vcolor?: boolean } = {}): Material {
    const alpha = opts.alpha ?? 255;
    const technique = opts.technique ?? (alpha < 255 ? 1 : 0);
    const vcolor = opts.vcolor === true;
    const cache = technique === 2 ? addMatCache : technique === 1 ? alphaMatCache : opaqueMatCache;
    const key = `${hex.toString(16)}:${alpha.toString(16)}:${vcolor ? 'v' : 'p'}`;
    const cached = cache.get(key);
    if (cached) {
        return cached;
    }
    const material = new Material();
    material.initialize({ effectName: 'builtin-unlit', technique, defines: vcolor ? { USE_VERTEX_COLOR: true } : {} });
    material.setProperty('mainColor', hexToRgba(hex, alpha));
    cache.set(key, material);
    return material;
}

/** 独立材质实例（可用于修改颜色/透明度而不影响共享材质）。 */
export function createUnlitMaterial(hex: number, opts: { alpha?: number; technique?: number } = {}): Material {
    const material = new Material();
    material.initialize({ effectName: 'builtin-unlit', technique: opts.technique ?? ((opts.alpha ?? 255) < 255 ? 1 : 0) });
    material.setProperty('mainColor', hexToRgba(hex, opts.alpha ?? 255));
    return material;
}

export function createGroup(parent: Node | null, name: string): Node {
    const node = new Node(name);
    node.layer = Layers.Enum.DEFAULT;
    if (parent) {
        parent.addChild(node);
    }
    return node;
}

export interface MeshNodeOptions {
    alpha?: number;
    technique?: number;
    euler?: [number, number, number]; // 弧度（与 Three.js 习惯一致，内部转角度）
    unlit?: boolean;
    vcolor?: boolean;
    roughness?: number;
    metallic?: number;
    emissive?: number;
}

/** 创建 primitive 网格节点；pos 为本地坐标，scale 为三轴尺寸（球/圆柱单位直径）。 */
export function createMeshNode(
    parent: Node,
    name: string,
    kind: MeshKind,
    hex: number,
    pos: [number, number, number],
    scale: [number, number, number] | number,
    opts: MeshNodeOptions = {},
): Node {
    const node = new Node(name);
    node.layer = Layers.Enum.DEFAULT;
    const renderer = node.addComponent(MeshRenderer);
    renderer.mesh = getMesh(kind);
    const shaded = opts.unlit !== true && opts.technique === undefined && (opts.alpha ?? 255) === 255;
    renderer.setSharedMaterial(getUnlitMaterial(hex, { alpha: opts.alpha, technique: opts.technique, vcolor: shaded }), 0);
    node.setPosition(pos[0], pos[1], pos[2]);
    const s = typeof scale === 'number' ? ([scale, scale, scale] as [number, number, number]) : scale;
    node.setScale(s[0], s[1], s[2]);
    if (opts.euler) {
        setRotation(node, opts.euler[0], opts.euler[1], opts.euler[2]);
    }
    parent.addChild(node);
    return node;
}

/** 使用自定义 Mesh 创建节点（纯色 unlit / 双面材质）。 */
export function createCustomMeshNode(
    parent: Node,
    name: string,
    mesh: Mesh,
    hex: number,
    pos: [number, number, number],
    scale: [number, number, number] | number = 1,
    opts: MeshNodeOptions = {},
): Node {
    const node = new Node(name);
    node.layer = Layers.Enum.DEFAULT;
    const renderer = node.addComponent(MeshRenderer);
    renderer.mesh = mesh;
    const alpha = opts.alpha ?? 255;
    const technique = opts.technique ?? (alpha < 255 ? 1 : 0);
    const shaded = opts.vcolor !== undefined ? opts.vcolor : (opts.unlit !== true && (alpha === 255 || technique === 3));
    renderer.setSharedMaterial(getUnlitMaterial(hex, { alpha, technique, vcolor: shaded }), 0);
    node.setPosition(pos[0], pos[1], pos[2]);
    const s = typeof scale === 'number' ? ([scale, scale, scale] as [number, number, number]) : scale;
    node.setScale(s[0], s[1], s[2]);
    if (opts.euler) setRotation(node, opts.euler[0], opts.euler[1], opts.euler[2]);
    parent.addChild(node);
    return node;
}

/** Three.js 习惯：用弧度设置欧拉角；Cocos 内部换算成角度。 */
export function setRotation(node: Node, rx: number, ry: number, rz: number): void {
    const D = 180 / Math.PI;
    node.setRotationFromEuler(rx * D, ry * D, rz * D);
}

export function setPos(node: Node, x: number, y: number, z: number): void {
    node.setPosition(x, y, z);
}

export function setScale(node: Node, x: number, y: number, z: number): void {
    node.setScale(x, y, z);
}

/** 克隆节点树（仅用于静态场景原型，不复制组件逻辑）。 */
export function destroyNode(node: Node): void {
    if (!node || !node.isValid) {
        return;
    }
    node.removeFromParent();
    node.destroy();
}
