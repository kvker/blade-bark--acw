/** Tripo 导出模型的共用初始化：统一 layer，并将 glTF PBR 材质替换为使用 baseColor 贴图的 unlit 材质。 */
import { Color, Layers, Material, MeshRenderer, Node, TextureBase, Vec3 } from 'cc';

export function prepareTripoModel(root: Node, opts: { colorScale?: [number, number, number] } = {}): void {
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
                if (opts.colorScale) {
                    mat.setProperty('colorScale', new Vec3(opts.colorScale[0], opts.colorScale[1], opts.colorScale[2]));
                }
                renderer.setSharedMaterial(mat, i);
            }
        }
        for (const child of node.children) walk(child);
    };
    walk(root);
}
