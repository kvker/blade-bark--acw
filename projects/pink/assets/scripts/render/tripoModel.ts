/**
 * Tripo 导出模型的共用初始化：
 * - 统一 layer；
 * - 关闭预烘焙骨骼动画（useBakedAnimation=false），让蒙皮骨骼按节点实时变形；
 * - 将 glTF PBR 材质替换为使用 baseColor 贴图的 unlit 材质（支持 colorScale）；
 * - 按名字收集骨骼节点（body / head / armDagger / armShield / armR / armL / cape）。
 */
import { Color, Layers, Material, MeshRenderer, Node, SkeletalAnimation, TextureBase, Vec3, gfx } from 'cc';

/** Tripo 蒙皮模型的骨骼节点集合（不存在时为 null，便于回退）。 */
export interface TripoBones {
    body: Node | null;
    head: Node | null;
    armDagger: Node | null;
    armShield: Node | null;
    armR: Node | null;
    armL: Node | null;
    cape: Node | null;
}

const BONE_NAMES: ReadonlyArray<keyof TripoBones> = ['body', 'head', 'armDagger', 'armShield', 'armR', 'armL', 'cape'];

/** 以弧度设置骨骼欧拉角（Cocos 的 setRotationFromEuler 使用角度）。 */
export function setBoneEuler(node: Node | null, x: number, y: number, z: number): void {
    if (!node) return;
    const RAD = 180 / Math.PI;
    node.setRotationFromEuler(x * RAD, y * RAD, z * RAD);
}

export function prepareTripoModel(root: Node, opts: { colorScale?: [number, number, number] } = {}): TripoBones {
    const bones: TripoBones = { body: null, head: null, armDagger: null, armShield: null, armR: null, armL: null, cape: null };
    const walk = (node: Node): void => {
        node.layer = Layers.Enum.DEFAULT;
        // 关闭预烘焙骨骼动画：即便没有 clip，默认的 baked 模式也会让骨骼关节不参与实时蒙皮
        const skelAnim = node.getComponent(SkeletalAnimation);
        if (skelAnim) skelAnim.useBakedAnimation = false;

        if (BONE_NAMES.includes(node.name as keyof TripoBones) && !bones[node.name as keyof TripoBones]) {
            bones[node.name as keyof TripoBones] = node;
        }

        const renderer = node.getComponent(MeshRenderer);
        if (renderer) {
            const mats = (renderer as unknown as { sharedMaterials?: Material[] }).sharedMaterials ?? [];
            for (let i = 0; i < mats.length; i++) {
                const source = mats[i];
                if (!source) continue;
                const tex = source.getProperty('mainTexture') as TextureBase | null;
                if (!tex) continue;
                const mat = new Material();
                // Tripo 模型（尤其面部/口腔）依赖双面渲染：在初始化时关闭背面剔除（overridePipelineStates 只对实例材质生效）
                mat.initialize({
                    effectName: 'builtin-unlit', technique: 0, defines: { USE_TEXTURE: true },
                    states: { rasterizerState: { cullMode: gfx.CullMode.NONE } },
                });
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
    return bones;
}
