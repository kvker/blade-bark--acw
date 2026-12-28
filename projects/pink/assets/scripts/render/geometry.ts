/** 程序化自定义网格：挤出多边形、旋转体（耳朵）、曲面披风、四边形面片。 */
import { Mesh, primitives, utils } from 'cc';
import { bakeFlatGeometry } from './shading';

const cache = new Map<string, Mesh>();

function createMeshFrom(positions: number[], normals: number[], uvs: number[], indices: number[], key: string): Mesh {
    const cached = cache.get(key);
    if (cached) return cached;
    const baked = bakeFlatGeometry(positions, normals, uvs, indices);
    const geo: primitives.IGeometry = {
        positions: baked.positions,
        normals: baked.normals,
        uvs: baked.uvs,
        colors: baked.colors,
        indices: baked.indices,
    };
    const mesh = utils.MeshUtils.createMesh(geo);
    cache.set(key, mesh);
    return mesh;
}

/** 将 2D 多边形（逆时针/顺时针均可）沿 Z 挤出 depth 厚度的网格，中心在原点。 */
export function getExtrudedMesh(key: string, points: Array<[number, number]>, depth: number): Mesh {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const n = points.length;
    const hz = depth / 2;
    let cx = 0, cy = 0;
    for (const [x, y] of points) { cx += x; cy += y; }
    cx /= n; cy /= n;

    // front (+Z) and back (-Z) fan from centroid
    const frontCenter = 0;
    positions.push(cx, cy, hz); normals.push(0, 0, 1); uvs.push(0.5, 0.5);
    for (let i = 0; i < n; i++) {
        positions.push(points[i][0], points[i][1], hz);
        normals.push(0, 0, 1);
        uvs.push(0.5 + points[i][0], 0.5 + points[i][1]);
    }
    for (let i = 0; i < n; i++) {
        indices.push(frontCenter, frontCenter + 1 + i, frontCenter + 1 + ((i + 1) % n));
    }
    const backStart = positions.length / 3;
    positions.push(cx, cy, -hz); normals.push(0, 0, -1); uvs.push(0.5, 0.5);
    for (let i = 0; i < n; i++) {
        positions.push(points[i][0], points[i][1], -hz);
        normals.push(0, 0, -1);
        uvs.push(0.5 - points[i][0], 0.5 + points[i][1]);
    }
    for (let i = 0; i < n; i++) {
        indices.push(backStart, backStart + 1 + ((i + 1) % n), backStart + 1 + i);
    }
    // side walls
    for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const ax = points[i][0], ay = points[i][1], bx = points[j][0], by = points[j][1];
        const ex = bx - ax, ey = by - ay;
        const len = Math.hypot(ex, ey) || 1;
        const nx = ey / len, ny = -ex / len;
        const start = positions.length / 3;
        positions.push(ax, ay, hz, bx, by, hz, bx, by, -hz, ax, ay, -hz);
        for (let k = 0; k < 4; k++) { normals.push(nx, ny, 0); uvs.push(0, k < 2 ? 1 : 0); }
        indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
    return createMeshFrom(positions, normals, uvs, indices, `ext:${key}:${depth}`);
}

/** 柴犬式圆尖立耳旋转体：y 从 0 到 height。 */
export function getEarMesh(key: string, radius: number, height: number, segments = 7): Mesh {
    const profile: Array<[number, number]> = [
        [1.0, 0.0], [1.0, 0.14], [0.9, 0.34], [0.72, 0.54], [0.52, 0.71],
        [0.34, 0.85], [0.19, 0.94], [0.07, 0.99], [0.0, 1.0],
    ];
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const rings = profile.length;
    for (let r = 0; r < rings; r++) {
        const [rad, t] = profile[r];
        for (let s = 0; s <= segments; s++) {
            const a = (s / segments) * Math.PI * 2;
            positions.push(Math.cos(a) * rad * radius, t * height, Math.sin(a) * rad * radius);
            const nx = Math.cos(a) * 0.85;
            const nz = Math.sin(a) * 0.85;
            const ny = 0.5;
            const l = Math.hypot(nx, ny, nz) || 1;
            normals.push(nx / l, ny / l, nz / l);
            uvs.push(s / segments, t);
        }
    }
    const stride = segments + 1;
    for (let r = 0; r < rings - 1; r++) {
        for (let s = 0; s < segments; s++) {
            const a = r * stride + s;
            const b = a + stride;
            indices.push(a, b, a + 1, a + 1, b, b + 1);
        }
    }
    return createMeshFrom(positions, normals, uvs, indices, `ear:${key}:${radius}:${height}:${segments}`);
}

/** 曲面披风（顶部 y=0，向下垂到 -height；中间向后弯曲）。 */
export function getCapeMesh(key: string, width: number, height: number, segX = 6, segY = 8, depth = 0.17): Mesh {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let iy = 0; iy <= segY; iy++) {
        const v = iy / segY; // 0 top -> 1 bottom
        const y = -v * height;
        for (let ix = 0; ix <= segX; ix++) {
            const u = ix / segX;
            const xn = u * 2 - 1;
            const x = xn * (width / 2) * (1 + 0.46 * v * v + 0.08 * v);
            const z = -0.05 - depth * Math.cos((xn * Math.PI) / 2) - 0.05 * v * (1 - xn * xn);
            positions.push(x, y, z);
            normals.push(xn * 0.3, -0.1, 1);
            uvs.push(u, 1 - v);
        }
    }
    const stride = segX + 1;
    for (let iy = 0; iy < segY; iy++) {
        for (let ix = 0; ix < segX; ix++) {
            const a = iy * stride + ix;
            const b = a + stride;
            indices.push(a, b, a + 1, a + 1, b, b + 1);
        }
    }
    return createMeshFrom(positions, normals, uvs, indices, `cape:${key}:${width}:${height}`);
}

/** 四边形面片（a→b→c→d 逆时针）。 */
export function getQuadMesh(key: string, a: number[], b: number[], c: number[], d: number[]): Mesh {
    const positions = [...a, ...b, ...c, ...a, ...c, ...d];
    const normals = [
        0, 0, 1, 0, 0, 1, 0, 0, 1,
        0, 0, 1, 0, 0, 1, 0, 0, 1,
    ];
    const uvs = [0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0];
    const indices = [0, 1, 2, 3, 4, 5];
    return createMeshFrom(positions, normals, uvs, indices, `quad:${key}`);
}

/** 竞技场石质地面：按扇形分块生成顶点色（深紫/靛蓝低多边形祭坛）。 */
export function getArenaFloorMesh(radii: number[], segments: number, shades: number[]): Mesh {
    const key = `arena:${radii.join(',')}:${segments}:${shades.join(',')}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    let seed = 9917;
    const rand = (): number => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
    };
    const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number], hex: number, bright: number): void => {
        const r = Math.min(1, (((hex >> 16) & 0xff) / 255) * bright);
        const g = Math.min(1, (((hex >> 8) & 0xff) / 255) * bright);
        const bl = Math.min(1, ((hex & 0xff) / 255) * bright);
        const base = positions.length / 3;
        for (const p of [a, b, c]) {
            positions.push(p[0], p[1], p[2]);
            normals.push(0, 1, 0);
            uvs.push(p[0] * 0.1, p[2] * 0.1);
            colors.push(r, g, bl, 1);
        }
        indices.push(base, base + 1, base + 2);
    };
    const pt = (r: number, ang: number): [number, number, number] => [Math.cos(ang) * r, 0, Math.sin(ang) * r];
    for (let i = 0; i < radii.length - 1; i++) {
        for (let j = 0; j < segments; j++) {
            const a0 = (j / segments) * Math.PI * 2;
            const a1 = ((j + 1) / segments) * Math.PI * 2;
            const p00 = pt(radii[i], a0);
            const p01 = pt(radii[i], a1);
            const p10 = pt(radii[i + 1], a0);
            const p11 = pt(radii[i + 1], a1);
            const pick = (): [number, number] => [shades[Math.floor(rand() * shades.length) % shades.length], 0.86 + rand() * 0.3];
            const c1 = pick();
            if (i === 0) {
                pushTri(p00, p11, p10, c1[0], c1[1]);
            } else {
                const c2 = pick();
                pushTri(p00, p11, p10, c1[0], c1[1]);
                pushTri(p00, p01, p11, c2[0], c2[1]);
            }
        }
    }
    const geo: primitives.IGeometry = { positions, normals, uvs, colors, indices };
    const mesh = utils.MeshUtils.createMesh(geo);
    cache.set(key, mesh);
    return mesh;
}
