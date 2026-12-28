/**
 * Blender 导出的 glTF 模型接入工具：
 * - 把 prefab 里的 PBR 材质替换为项目统一的 builtin-unlit 顶点色材质（与程序化 primitive 视觉一致）
 * - 收集节点名到节点，供 PlayerView / EnemyView 绑定到程序化姿态 rig。
 */
import { Layers, MeshRenderer, Node, Prefab, instantiate } from 'cc';
import { getUnlitMaterial } from './cocos';
import { PALETTE } from './palette';

const EXTRA_HEX: Record<string, number> = {
    black: 0x05060c,
    dogTongue: 0xe38a94,
};

const FALLBACK_HEX = 0x9aa0b4;

export interface BlenderModel {
    root: Node;
    nodes: Map<string, Node>;
}

/** 实例化 Blender 导出的 prefab，并递归替换材质为 unlit + 顶点色。 */
export function instantiateBlenderModel(prefab: Prefab, parent: Node, name: string): BlenderModel {
    const root = instantiate(prefab);
    root.name = name;
    const nodes = new Map<string, Node>();
    const palette = PALETTE as unknown as Record<string, number>;
    const walk = (node: Node): void => {
        node.layer = Layers.Enum.DEFAULT;
        if (!nodes.has(node.name)) nodes.set(node.name, node);
        const renderer = node.getComponent(MeshRenderer);
        if (renderer) {
            const mats = (renderer as unknown as { sharedMaterials?: Array<{ name?: string } | null> }).sharedMaterials ?? [];
            for (let i = 0; i < mats.length; i++) {
                const rawName = mats[i]?.name ?? '';
                const key = rawName.split('.')[0];
                const hex = palette[key] ?? EXTRA_HEX[key] ?? FALLBACK_HEX;
                renderer.setSharedMaterial(getUnlitMaterial(hex, { vcolor: true }), i);
            }
        }
        for (const child of node.children) walk(child);
    };
    walk(root);
    parent.addChild(root);
    return { root, nodes };
}

/** 从节点树里按名字取节点；缺失时抛出便于尽早发现模型与 rig 不同步。 */
export function requireNode(nodes: Map<string, Node>, name: string): Node {
    const node = nodes.get(name);
    if (!node) {
        throw new Error(`Blender 模型缺少节点：${name}`);
    }
    return node;
}
