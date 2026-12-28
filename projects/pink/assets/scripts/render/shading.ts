/** 顶点着色：用固定主光/补光方向烘焙面法线明暗，交给 builtin-unlit 的 USE_VERTEX_COLOR 渲染折纸低多边形质感。 */

const KEY = normalize([-0.45, 0.78, 0.52]);
const FILL = normalize([0.68, 0.28, 0.48]);
const RIM = normalize([0.12, 0.38, -0.82]);

function normalize(v: [number, number, number]): [number, number, number] {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
}

export function shadeForNormal(nx: number, ny: number, nz: number): number {
    const k = Math.max(0, nx * KEY[0] + ny * KEY[1] + nz * KEY[2]);
    const f = Math.max(0, nx * FILL[0] + ny * FILL[1] + nz * FILL[2]);
    const r = Math.max(0, nx * RIM[0] + ny * RIM[1] + nz * RIM[2]);
    return Math.max(0.3, Math.min(1, 0.40 + 0.56 * k + 0.24 * f + 0.16 * r));
}

export interface BakedGeometry {
    positions: number[];
    normals: number[];
    uvs: number[];
    colors: number[];
    indices: number[];
}

/** 将（可能带索引的）几何体转为逐三角形展开的平面着色几何，并写入顶点颜色。 */
export function bakeFlatGeometry(positions: number[], normals: number[] | undefined, uvs: number[] | undefined, indices: number[] | undefined): BakedGeometry {
    const count = positions.length / 3;
    const idx = indices && indices.length ? indices : Array.from({ length: count }, (_, i) => i);
    const outPos: number[] = [];
    const outNrm: number[] = [];
    const outUv: number[] = [];
    const outCol: number[] = [];
    const outIdx: number[] = [];
    for (let i = 0; i + 2 < idx.length; i += 3) {
        const i0 = idx[i], i1 = idx[i + 1], i2 = idx[i + 2];
        const ax = positions[i0 * 3], ay = positions[i0 * 3 + 1], az = positions[i0 * 3 + 2];
        const bx = positions[i1 * 3], by = positions[i1 * 3 + 1], bz = positions[i1 * 3 + 2];
        const cx = positions[i2 * 3], cy = positions[i2 * 3 + 1], cz = positions[i2 * 3 + 2];
        const ux = bx - ax, uy = by - ay, uz = bz - az;
        const vx = cx - ax, vy = cy - ay, vz = cz - az;
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len; ny /= len; nz /= len;
        const shade = shadeForNormal(nx, ny, nz);
        const base = outPos.length / 3;
        for (const v of [i0, i1, i2]) {
            outPos.push(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]);
            outNrm.push(nx, ny, nz);
            outUv.push(uvs && uvs.length >= (v + 1) * 2 ? uvs[v * 2] : 0, uvs && uvs.length >= (v + 1) * 2 ? uvs[v * 2 + 1] : 0);
            outCol.push(shade, shade, shade, 1);
        }
        outIdx.push(base, base + 1, base + 2);
    }
    void normals;
    return { positions: outPos, normals: outNrm, uvs: outUv, colors: outCol, indices: outIdx };
}
