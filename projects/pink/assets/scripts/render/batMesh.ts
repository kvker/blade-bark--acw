/**
 * 蝙蝠剪影网格：按原 projects/game 的 getBatTexture 轮廓（身体 + 双耳 + 锯齿双翼）
 * 生成单面片多边形并三角化，供特效在 3D 场景中渲染真正的蝙蝠形状（替代球体粒子）。
 */
import { Mesh, utils } from 'cc';

let batMeshCache: Mesh | null = null;

type Pt = readonly [number, number];

/** 由原 canvas 像素坐标（y 向下，中心原点，翼展 ±42px）转为归一化 3D 坐标（y 向上，翼展 ±1）。 */
function buildBatOutline(): Pt[] {
    const pts: Pt[] = [];
    const add = (x: number, y: number): void => {
        pts.push([x / 42, -y / 42]);
    };
    const quad = (p0: Pt, c: Pt, p1: Pt, steps: number): void => {
        for (let i = 1; i <= steps; i++) {
            const t = i / steps;
            const mt = 1 - t;
            add(
                mt * mt * p0[0] + 2 * mt * t * c[0] + t * t * p1[0],
                mt * mt * p0[1] + 2 * mt * t * c[1] + t * t * p1[1],
            );
        }
    };
    // 顺时针轮廓（canvas y 向下）：左耳 → 头顶 → 右耳 → 右翼上缘 → 右翼锯齿 → 身体底部 → 左翼锯齿 → 左翼上缘
    add(-7, -17);
    add(-1, -11);
    add(0, -10);
    add(1, -11);
    add(7, -17);
    add(5, -8);
    add(4, -4);
    quad([4, -4], [20, -18], [42, -10], 5);
    quad([42, -10], [34, -4], [36, 4], 3);
    quad([36, 4], [28, 0], [24, 10], 3);
    quad([24, 10], [17, 4], [12, 12], 3);
    quad([12, 12], [7, 6], [4, 8], 3);
    add(3, 11);
    add(0, 14);
    add(-3, 11);
    quad([-4, 8], [-7, 6], [-12, 12], 3);
    quad([-12, 12], [-17, 4], [-24, 10], 3);
    quad([-24, 10], [-28, 0], [-36, 4], 3);
    quad([-36, 4], [-34, -4], [-42, -10], 3);
    quad([-42, -10], [-20, -18], [-4, -4], 5);
    add(-5, -8);
    return pts;
}

function signedArea(poly: Pt[]): number {
    let sum = 0;
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        sum += a[0] * b[1] - a[1] * b[0];
    }
    return sum;
}

function pointInTriangle(p: Pt, a: Pt, b: Pt, c: Pt): boolean {
    const sign = (p1: Pt, p2: Pt, p3: Pt): number =>
        (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);
    const d1 = sign(p, a, b);
    const d2 = sign(p, b, c);
    const d3 = sign(p, c, a);
    const neg = d1 < 0 || d2 < 0 || d3 < 0;
    const pos = d1 > 0 || d2 > 0 || d3 > 0;
    return !(neg && pos);
}

/** 耳切法三角化简单多边形（输出逆时针三角形索引）。 */
function triangulate(poly: Pt[]): number[] {
    const idx = poly.map((_, i) => i);
    const tris: number[] = [];
    let guard = 0;
    while (idx.length > 3 && guard++ < 2000) {
        let found = false;
        for (let i = 0; i < idx.length; i++) {
            const ia = idx[(i - 1 + idx.length) % idx.length];
            const ib = idx[i];
            const ic = idx[(i + 1) % idx.length];
            const a = poly[ia], b = poly[ib], c = poly[ic];
            const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
            if (cross <= 1e-9) continue;
            let blocked = false;
            for (const j of idx) {
                if (j === ia || j === ib || j === ic) continue;
                if (pointInTriangle(poly[j], a, b, c)) {
                    blocked = true;
                    break;
                }
            }
            if (blocked) continue;
            tris.push(ia, ib, ic);
            idx.splice(i, 1);
            found = true;
            break;
        }
        if (!found) break;
    }
    if (idx.length === 3) tris.push(idx[0], idx[1], idx[2]);
    return tris;
}

/** 单位蝙蝠剪影网格（翼展 ±1，耳尖 y≈+0.405，翼底 y≈-0.29，法线朝 ±Z 双面可见）。 */
export function getBatMesh(): Mesh {
    if (batMeshCache) return batMeshCache;
    let poly = buildBatOutline();
    if (signedArea(poly) < 0) poly = poly.slice().reverse();
    const tris = triangulate(poly);
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    // 正反各一份三角形，避免不同渲染状态下背面剔除导致看不见
    for (const facing of [1, -1]) {
        for (let i = 0; i + 2 < tris.length; i += 3) {
            const tri = facing > 0 ? [tris[i], tris[i + 1], tris[i + 2]] : [tris[i], tris[i + 2], tris[i + 1]];
            const base = positions.length / 3;
            for (const vi of tri) {
                positions.push(poly[vi][0], poly[vi][1], 0);
                normals.push(0, 0, facing);
                uvs.push(0, 0);
                colors.push(1, 1, 1, 1);
            }
            indices.push(base, base + 1, base + 2);
        }
    }
    batMeshCache = utils.MeshUtils.createMesh({ positions, normals, uvs, colors, indices });
    return batMeshCache;
}
