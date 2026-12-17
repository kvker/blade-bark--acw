import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GameSnapshot } from '../../../game/src/game/types';
import type { Effects } from './effects';
import { clamp01, easeOutCubic, lerp, mulberry32 } from './easing';
import { LAYOUT } from './layout';
import { addGroup, addMesh, flat, metal } from './materials';
import { PALETTE } from './palette';
import { getDotTexture, getFogTexture, getGlowTexture, getRuneTexture } from './textures';

interface Torch {
  light: THREE.PointLight;
  flame: THREE.Sprite;
  core: THREE.Sprite;
  baseScale: number;
  baseIntensity: number;
  phase: number;
  position: THREE.Vector3;
}


/**
 * 把分组内的网格按材质合并成少量 Mesh，大幅降低 draw call。
 * 只用于静态装饰物（分组自身可继续做整体动画）；Sprite 与灯光保持不动。
 */
function collapseStaticMeshes(group: THREE.Object3D): void {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const targets: THREE.Mesh[] = [];
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const src = mesh.geometry;
    const geo = src.index ? src.toNonIndexed() : src.clone();
    // 只保留位置/法线/UV，保证 mergeGeometries 的属性集合一致
    for (const name of Object.keys(geo.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name);
    }
    if (!geo.getAttribute('uv')) {
      const count = geo.getAttribute('position').count;
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    const rel = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
    geo.applyMatrix4(rel);
    const list = buckets.get(mesh.material as THREE.Material) ?? [];
    list.push(geo);
    buckets.set(mesh.material as THREE.Material, list);
    targets.push(mesh);
  });
  if (targets.length <= 1) return;
  for (const mesh of targets) mesh.parent?.remove(mesh);
  for (const [material, geos] of buckets) {
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material);
    const basic = (material as THREE.MeshBasicMaterial).isMeshBasicMaterial === true;
    mesh.castShadow = !basic;
    mesh.receiveShadow = false;
    group.add(mesh);
  }
}

export interface WorldView {
  update(dt: number, time: number, snapshot: GameSnapshot): void;
}

function buildArenaFloor(): THREE.Mesh {
  const segments = 26;
  const radii = [0, 0.62, 1.2, 1.78, 2.32, LAYOUT.arenaRadius];
  const positions: number[] = [];
  const colors: number[] = [];
  const normals: number[] = [];
  const shades = [0x354261, 0x2c3753, 0x3d4a6c, 0x303b59, 0x28324d];
  const rand = mulberry32(9917);

  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number], color: number): void => {
    positions.push(...a, ...b, ...c);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    const col = new THREE.Color(color);
    colors.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
  };
  const pt = (r: number, a: number): [number, number, number] => [Math.cos(a) * r, 0, Math.sin(a) * r];

  for (let i = 0; i < radii.length - 1; i++) {
    const r0 = radii[i];
    const r1 = radii[i + 1];
    for (let j = 0; j < segments; j++) {
      const a0 = (j / segments) * Math.PI * 2;
      const a1 = ((j + 1) / segments) * Math.PI * 2;
      const p00 = pt(r0, a0);
      const p01 = pt(r0, a1);
      const p10 = pt(r1, a0);
      const p11 = pt(r1, a1);
      const pick = (): number => {
        let base = shades[Math.floor(rand() * shades.length)];
        // 轻微明度扰动
        const c = new THREE.Color(base);
        const f = 0.88 + rand() * 0.24;
        c.multiplyScalar(f);
        base = c.getHex();
        return base;
      };
      if (i === 0) {
        pushTri(p00, p11, p10, pick());
      } else {
        pushTri(p00, p11, p10, pick());
        pushTri(p00, p01, p11, pick());
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.04,
    flatShading: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.position.y = 0.002;
  return mesh;
}

function buildDeadTree(seed: number, scale = 1): THREE.Group {
  const root = new THREE.Group();
  const rand = mulberry32(seed);
  const mat = flat(PALETTE.tree, { roughness: 0.96 });
  const grow = (parent: THREE.Object3D, length: number, radius: number, depth: number): void => {
    const geo = new THREE.CylinderGeometry(radius * 0.68, radius, length, 5, 1);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = length / 2;
    mesh.rotation.z = (rand() - 0.5) * 0.18;
    mesh.castShadow = true;
    parent.add(mesh);

    const tip = new THREE.Group();
    tip.position.y = length;
    parent.add(tip);

    if (depth <= 0) return;
    const branches = depth > 1 ? 3 : 2;
    for (let i = 0; i < branches; i++) {
      const child = new THREE.Group();
      const spread = (i - (branches - 1) / 2) * (0.55 + rand() * 0.35);
      child.rotation.z = spread + (rand() - 0.5) * 0.4;
      child.rotation.x = (rand() - 0.5) * 0.7;
      tip.add(child);
      grow(child, length * (0.58 + rand() * 0.18), radius * 0.62, depth - 1);
    }
  };
  grow(root, 1.65, 0.17, 3);
  collapseStaticMeshes(root);
  root.scale.setScalar(scale);
  return root;
}

function buildTombstone(): THREE.Group {
  const g = new THREE.Group();
  const stone = flat(0x2b3454, { roughness: 0.95 });
  const slab = addMesh(g, new THREE.BoxGeometry(0.52, 0.62, 0.16), stone, 0, 0.31, 0);
  slab.castShadow = true;
  const top = addMesh(g, new THREE.CylinderGeometry(0.26, 0.26, 0.16, 10, 1, false, 0, Math.PI), stone, 0, 0.62, 0);
  top.rotation.y = Math.PI / 2;
  top.rotation.x = Math.PI / 2;
  top.scale.set(1, 1, 1);
  // 墓碑上的十字刻痕
  addMesh(g, new THREE.BoxGeometry(0.07, 0.26, 0.02), flat(0x1a2138, { roughness: 1 }), 0, 0.42, 0.085);
  addMesh(g, new THREE.BoxGeometry(0.2, 0.065, 0.02), flat(0x1a2138, { roughness: 1 }), 0, 0.47, 0.085);
  collapseStaticMeshes(g);
  return g;
}

function buildPillar(x: number, z: number, side: number, torches: Torch[]): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const stone = flat(0x353f61, { roughness: 0.92 });
  const stoneDark = flat(0x252d49, { roughness: 0.95 });
  const iron = metal(0x1b2238, { roughness: 0.5, metalness: 0.6 });

  addMesh(g, new THREE.CylinderGeometry(0.32, 0.38, 0.2, 6), stoneDark, 0, 0.1, 0);
  addMesh(g, new THREE.CylinderGeometry(0.13, 0.19, 1.28, 6), stone, 0, 0.84, 0);
  addMesh(g, new THREE.CylinderGeometry(0.2, 0.2, 0.08, 6), stoneDark, 0, 1.26, 0);
  addMesh(g, new THREE.BoxGeometry(0.42, 0.13, 0.42), stone, 0, 1.5, 0);
  addMesh(g, new THREE.CylinderGeometry(0.24, 0.12, 0.18, 8), iron, 0, 1.635, 0);
  addMesh(g, new THREE.TorusGeometry(0.235, 0.03, 5, 8), flat(PALETTE.brass, { roughness: 0.4, metalness: 0.7 }), 0, 1.71, 0).rotation.x = Math.PI / 2;

  // 火焰：外层大光晕 + 内层亮核（Sprite 永远面向镜头）
  const flameMat = new THREE.SpriteMaterial({
    map: getGlowTexture(),
    color: PALETTE.torch,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flame = new THREE.Sprite(flameMat);
  flame.position.set(0, 1.95, 0);
  flame.scale.set(1.05, 1.45, 1);
  flame.renderOrder = 12;
  g.add(flame);

  const coreMat = new THREE.SpriteMaterial({
    map: getGlowTexture(),
    color: PALETTE.flameCore,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const core = new THREE.Sprite(coreMat);
  core.position.set(0, 1.88, 0.02);
  core.scale.set(0.52, 0.72, 1);
  core.renderOrder = 13;
  g.add(core);

  const light = new THREE.PointLight(PALETTE.torch, 22, 8.5, 2);
  light.position.set(0, 2.02, 0.1);
  g.add(light);

  collapseStaticMeshes(g);
  torches.push({
    light,
    flame,
    core,
    baseScale: 1,
    baseIntensity: 22,
    phase: side * 1.7 + 0.4,
    position: new THREE.Vector3(x, 2.05, z + 0.1),
  });
  return g;
}

function buildCastle(): THREE.Group {
  const g = new THREE.Group();
  const mat = flat(PALETTE.castle, { roughness: 1, emissive: 0x080b1e, emissiveIntensity: 0.5 });
  const dark = flat(0x0c1027, { roughness: 1 });
  const winMat = new THREE.MeshBasicMaterial({ color: PALETTE.castleWindow, fog: false });

  const tower = (x: number, w: number, h: number, roofH: number): void => {
    const body = addMesh(g, new THREE.BoxGeometry(w, h, w), mat, x, h / 2 - 0.4, 0);
    body.castShadow = false;
    const roof = addMesh(g, new THREE.ConeGeometry(w * 0.86, roofH, 4), dark, x, h - 0.4 + roofH / 2, 0);
    roof.rotation.y = Math.PI / 4;
    // 塔尖小旗/避雷针
    addMesh(g, new THREE.ConeGeometry(0.035, 0.34, 4), dark, x, h - 0.4 + roofH + 0.14, 0);
    // 亮着暖光的哥特窗
    if (h > 1.8) {
      addMesh(g, new THREE.PlaneGeometry(0.11, 0.24), winMat, x, h * 0.62 - 0.2, w / 2 + 0.011).castShadow = false;
      addMesh(g, new THREE.PlaneGeometry(0.09, 0.19), winMat, x - w * 0.22, h * 0.42 - 0.2, w / 2 + 0.011).castShadow = false;
    }
  };

  // 中央主楼 + 两侧尖塔
  const keep = addMesh(g, new THREE.BoxGeometry(1.15, 2.3, 0.9), mat, 0.25, 0.75, -0.25);
  keep.castShadow = false;
  const keepRoof = addMesh(g, new THREE.ConeGeometry(0.92, 1.05, 4), dark, 0.25, 1.9 + 0.525, -0.25);
  keepRoof.rotation.y = Math.PI / 4;
  tower(-0.72, 0.52, 3.05, 1.05);
  tower(1.22, 0.46, 2.55, 0.92);
  tower(-1.35, 0.34, 1.7, 0.62);
  // 城墙
  addMesh(g, new THREE.BoxGeometry(2.9, 0.85, 0.7), flat(0x0d1229, { roughness: 1 }), 0.1, 0.0, -0.4).castShadow = false;

  // 玫瑰窗
  const rose = addMesh(g, new THREE.CircleGeometry(0.16, 10), winMat, 0.25, 1.15, 0.205);
  rose.castShadow = false;
  // 几扇小窗
  for (const [wx, wy] of [
    [-0.08, 0.55],
    [0.58, 0.55],
    [0.25, 0.25],
  ] as const) {
    addMesh(g, new THREE.PlaneGeometry(0.08, 0.2), winMat, wx, wy, 0.205).castShadow = false;
  }
  collapseStaticMeshes(g);
  return g;
}

function buildCloud(seed: number): THREE.Group {
  const g = new THREE.Group();
  const rand = mulberry32(seed);
  const mat = new THREE.MeshBasicMaterial({ color: PALETTE.cloud, transparent: true, opacity: 0.78, fog: false });
  const count = 4 + Math.floor(rand() * 3);
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 + rand() * 0.4, 1), mat);
    mesh.position.set((i - count / 2) * 0.48 + rand() * 0.3, (rand() - 0.5) * 0.22, (rand() - 0.5) * 0.2);
    mesh.scale.set(1.5 + rand() * 0.8, 0.55 + rand() * 0.25, 1);
    g.add(mesh);
  }
  collapseStaticMeshes(g);
  return g;
}

export function createWorld(scene: THREE.Scene, effects: Effects): WorldView {
  const root = new THREE.Group();
  scene.add(root);
  const rand = mulberry32(20261214);

  scene.background = new THREE.Color(0x050918);
  scene.fog = new THREE.FogExp2(0x0a1028, 0.021);

  // ------------------------------------------------------------ 灯光
  const hemi = new THREE.HemisphereLight(0x93a8ff, 0x2a1d3f, 1.05);
  scene.add(hemi);

  const moonLight = new THREE.DirectionalLight(0xc3d2ff, 2.4);
  moonLight.position.set(-4.6, 8.2, 6.6);
  moonLight.target.position.set(0, 0.7, -0.35);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  moonLight.shadow.camera.left = -4.4;
  moonLight.shadow.camera.right = 4.4;
  moonLight.shadow.camera.top = 5.2;
  moonLight.shadow.camera.bottom = -4.2;
  moonLight.shadow.camera.near = 1;
  moonLight.shadow.camera.far = 24;
  moonLight.shadow.bias = -0.0006;
  moonLight.shadow.normalBias = 0.03;
  scene.add(moonLight, moonLight.target);

  const fillLight = new THREE.DirectionalLight(0x7f8fdd, 0.6);
  fillLight.position.set(4.5, 3.5, 5.5);
  scene.add(fillLight);

  // 主角与敌人各补一盏很小的光，保证角色在暗色场景里轮廓清晰
  const heroLight = new THREE.PointLight(0xffc98a, 7.5, 5.5, 2);
  heroLight.position.set(0.8, 2.3, 2.9);
  scene.add(heroLight);
  const villainLight = new THREE.PointLight(0xff5c7a, 5.5, 4.6, 2);
  villainLight.position.set(-0.9, 1.8, -2.8);
  scene.add(villainLight);

  // ------------------------------------------------------------ 天空渐变背板
  {
    const geo = new THREE.PlaneGeometry(44, 26, 1, 12);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    const cLow = new THREE.Color(0x3a2b66);
    const cMid = new THREE.Color(0x181c4a);
    const cHigh = new THREE.Color(0x060a1e);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) + 5; // 平面中心在 y=5
      const c = new THREE.Color();
      if (y < 2) c.copy(cLow).lerp(cMid, clamp01((y + 6) / 8));
      else c.copy(cMid).lerp(cHigh, clamp01((y - 2) / 7));
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const sky = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false }),
    );
    sky.position.set(0, 5, -15);
    sky.renderOrder = -10;
    scene.add(sky);
  }

  // 星空
  {
    const starGeo = new THREE.BufferGeometry();
    const starPos: number[] = [];
    for (let i = 0; i < 190; i++) {
      starPos.push((rand() - 0.5) * 30, 2.2 + rand() * 11, -12 - rand() * 2.5);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.14,
      map: getDotTexture(),
      color: PALETTE.star,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      sizeAttenuation: true,
    });
    const stars = new THREE.Points(starGeo, starMat);
    stars.renderOrder = -9;
    scene.add(stars);
  }

  // ------------------------------------------------------------ 月亮与光晕
  const moonGroup = new THREE.Group();
  moonGroup.position.set(-2.02, 2.12, -8.3);
  scene.add(moonGroup);
  {
    const haloOuter = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: PALETTE.moonHalo,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    haloOuter.scale.set(5.6, 5.6, 1);
    haloOuter.renderOrder = -8;
    moonGroup.add(haloOuter);

    const haloInner = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: 0xfff2cc,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    haloInner.scale.set(2.7, 2.7, 1);
    haloInner.renderOrder = -7;
    moonGroup.add(haloInner);

    const moon = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.64, 2),
      new THREE.MeshStandardMaterial({
        color: PALETTE.moon,
        emissive: PALETTE.moonShade,
        emissiveIntensity: 0.72,
        roughness: 1,
        flatShading: true,
        fog: false,
      }),
    );
    moon.renderOrder = -6;
    moonGroup.add(moon);

    // 月面环形山
    const craterMat = new THREE.MeshStandardMaterial({
      color: PALETTE.moonShade,
      emissive: 0xd8b878,
      emissiveIntensity: 0.4,
      roughness: 1,
      flatShading: true,
      fog: false,
    });
    for (const [cx, cy, cz, cr] of [
      [-0.22, 0.18, 0.56, 0.15],
      [0.24, -0.12, 0.55, 0.11],
      [0.02, 0.36, 0.5, 0.08],
      [-0.3, -0.26, 0.48, 0.09],
    ] as const) {
      const crater = new THREE.Mesh(new THREE.CylinderGeometry(cr, cr * 0.82, 0.02, 7), craterMat);
      crater.position.set(cx, cy, cz);
      crater.lookAt(0, 0, 5);
      crater.rotateX(Math.PI / 2);
      crater.renderOrder = -5;
      moonGroup.add(crater);
    }
  }

  // 云
  const clouds: Array<{ group: THREE.Group; speed: number; baseX: number }> = [];
  for (const [seed, x, y, z, scale, opacity] of [
    [11, -2.4, 2.08, -8.1, 0.68, 0.82],
    [23, -0.6, 2.58, -8.8, 0.55, 0.68],
    [37, 1.9, 1.98, -8.2, 0.62, 0.78],
    [51, 4.4, 2.72, -9.5, 0.75, 0.62],
  ] as const) {
    const cloud = buildCloud(seed);
    cloud.position.set(x, y, z);
    cloud.scale.setScalar(scale);
    cloud.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = opacity;
    });
    cloud.renderOrder = -4;
    scene.add(cloud);
    clouds.push({ group: cloud, speed: 0.018 + rand() * 0.02, baseX: x });
  }

  // 远山剪影
  for (const [mx, mh, mz, mw] of [
    [-7.5, 3.0, -13, 5.2],
    [-2.8, 2.1, -12.5, 4.2],
    [3.2, 2.6, -13, 5.6],
    [8.2, 3.4, -13.5, 6.2],
  ] as const) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(mw, mh, 5), new THREE.MeshBasicMaterial({ color: 0x0b1028, fog: false }));
    m.position.set(mx, -0.2 + mh / 2 - 0.6, mz);
    scene.add(m);
  }

  // 城堡
  const castle = buildCastle();
  castle.position.set(0.55, -0.88, -8.0);
  castle.scale.setScalar(0.92);
  scene.add(castle);

  // ------------------------------------------------------------ 地面与祭坛
  {
    const outer = new THREE.Mesh(
      new THREE.CircleGeometry(46, 40),
      flat(PALETTE.groundOuter, { roughness: 1, metalness: 0 }),
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -0.3;
    outer.receiveShadow = true;
    root.add(outer);
  }

  const dais = addMesh(
    root,
    new THREE.CylinderGeometry(LAYOUT.arenaRadius + 0.08, LAYOUT.arenaRadius + 0.3, 0.32, 20, 1),
    flat(PALETTE.stoneDark, { roughness: 0.95 }),
    0,
    -0.16,
    0,
  );
  dais.receiveShadow = true;
  dais.castShadow = false;

  // 祭坛外圈装饰石沿
  const trim = addMesh(
    root,
    new THREE.TorusGeometry(LAYOUT.arenaRadius + 0.04, 0.075, 5, 32),
    flat(0x44527a, { roughness: 0.88 }),
    0,
    0.0,
    0,
  );
  trim.rotation.x = Math.PI / 2;
  trim.receiveShadow = true;

  const floor = buildArenaFloor();
  root.add(floor);

  // 中央法阵
  const runeMat = new THREE.MeshBasicMaterial({
    map: getRuneTexture(),
    color: PALETTE.rune,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7), runeMat);
  rune.rotation.x = -Math.PI / 2;
  rune.rotation.z = 0.2;
  rune.position.set(0, 0.015, -0.05);
  rune.renderOrder = 2;
  root.add(rune);

  // ------------------------------------------------------------ 火把柱
  const torches: Torch[] = [];
  root.add(buildPillar(-2.08, -1.25, -1, torches));
  root.add(buildPillar(2.08, -1.25, 1, torches));

  // ------------------------------------------------------------ 墓碑
  const tombSpots: Array<[number, number, number, number]> = [
    [-1.62, -3.15, 0.2, 0.12],
    [1.2, -3.35, -0.15, -0.1],
    [2.85, -2.5, -0.35, 0.18],
    [-2.95, -2.4, 0.3, -0.16],
    [0.35, -3.75, 0.05, 0.06],
    [-4.0, -3.2, 0.15, 0.1],
    [4.1, -3.4, -0.2, -0.1],
  ];
  for (const [tx, tz, ry, rz] of tombSpots) {
    const tomb = buildTombstone();
    tomb.position.set(tx, -0.28, tz);
    tomb.rotation.y = ry;
    tomb.rotation.z = rz;
    tomb.scale.setScalar(0.9 + rand() * 0.35);
    root.add(tomb);
  }

  // ------------------------------------------------------------ 铁栅栏
  {
    const fenceMat = metal(0x1b2038, { roughness: 0.55, metalness: 0.55 });
    const fence = new THREE.Group();
    for (let i = 0; i < 23; i++) {
      const x = -7.8 + i * 0.72;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.35, 5), fenceMat);
      post.position.set(x, 0.42, -4.55);
      fence.add(post);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 4), fenceMat);
      tip.position.set(x, 1.2, -4.55);
      fence.add(tip);
    }
    for (const y of [0.22, 0.92]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.055, 0.055), fenceMat);
      bar.position.set(0.9, y, -4.55);
      fence.add(bar);
    }
    collapseStaticMeshes(fence);
    root.add(fence);
  }

  // ------------------------------------------------------------ 枯树
  const trees: Array<{ group: THREE.Group; baseRot: number; phase: number }> = [];
  for (const [seed, x, z, scale, rot] of [
    [101, -3.7, -2.9, 1.25, 0.4],
    [202, 3.9, -3.1, 1.35, -0.6],
    [303, -6.2, -5.0, 1.5, 1.1],
    [404, 6.5, -5.2, 1.6, -0.9],
  ] as const) {
    const tree = buildDeadTree(seed, scale);
    tree.position.set(x, -0.3, z);
    tree.rotation.y = rot;
    root.add(tree);
    trees.push({ group: tree, baseRot: rot, phase: rand() * 6 });
  }

  // ------------------------------------------------------------ 雾气层
  const fogLayers: Array<{ mesh: THREE.Mesh; speed: number; baseX: number; phase: number }> = [];
  {
    const tex = getFogTexture();
    const layers: Array<[number, number, number, number, number, number, number]> = [
      // width, height, x, y, z, opacity, color
      [15, 2.1, 0, 0.35, -3.4, 0.3, 0x9db0ec],
      [13, 1.7, 1.5, 0.25, -2.4, 0.2, 0xb79be8],
      [11, 1.3, -1.2, 0.16, 2.8, 0.16, 0x8fa6e0],
      [17, 2.2, 0, 0.5, -5.2, 0.26, 0x7f90d8],
    ];
    for (let i = 0; i < layers.length; i++) {
      const [w, h, x, y, z, opacity, color] = layers[i];
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.position.set(x, y, z);
      mesh.renderOrder = 4;
      root.add(mesh);
      fogLayers.push({ mesh, speed: (i % 2 === 0 ? 1 : -1) * (0.06 + i * 0.015), baseX: x, phase: i * 1.8 });
    }
  }

  // 镜头最前方的薄雾
  {
    const fgMat = new THREE.MeshBasicMaterial({
      map: getFogTexture(),
      color: 0x8496d8,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      fog: false,
    });
    const fg = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.5), fgMat);
    fg.position.set(0, 0.25, 3.4);
    fg.renderOrder = 20;
    root.add(fg);
    fogLayers.push({ mesh: fg, speed: 0.05, baseX: 0, phase: 0.7 });
  }

  // ------------------------------------------------------------ 环境粒子计时
  let emberAcc = 0;
  let flyAcc = 0;

  const update = (dt: number, time: number, snapshot: GameSnapshot): void => {
    // 火把闪烁
    for (const torch of torches) {
      const f = 0.84 + 0.12 * Math.sin(time * 12.3 + torch.phase) + 0.06 * Math.sin(time * 29.7 + torch.phase * 2.1) + 0.04 * Math.sin(time * 6.1 + torch.phase);
      torch.light.intensity = torch.baseIntensity * f;
      torch.flame.scale.set(1.05 * (0.94 + 0.08 * Math.sin(time * 15 + torch.phase)), 1.45 * (0.92 + 0.1 * f), 1);
      torch.flame.position.x = Math.sin(time * 9 + torch.phase) * 0.015;
      torch.core.position.x = -Math.sin(time * 11 + torch.phase) * 0.02;
      torch.core.scale.set(0.5 + 0.05 * Math.sin(time * 18 + torch.phase), 0.7 + 0.08 * f, 1);
    }

    // 法阵呼吸
    runeMat.opacity = 0.16 + 0.06 * Math.sin(time * 1.4) + (snapshot.phase === 'playing' ? 0.04 : 0);
    rune.rotation.z = 0.2 + time * 0.035;

    // 云缓慢飘动
    for (const cloud of clouds) {
      cloud.group.position.x = cloud.baseX + Math.sin(time * cloud.speed * 2 + cloud.baseX) * 0.45;
    }

    // 枯树微摆
    for (const tree of trees) {
      tree.group.rotation.z = Math.sin(time * 0.7 + tree.phase) * 0.018;
    }

    // 雾气漂移
    for (const layer of fogLayers) {
      layer.mesh.position.x = layer.baseX + Math.sin(time * 0.16 + layer.phase) * 0.9;
      (layer.mesh.material as THREE.MeshBasicMaterial).opacity =
        (layer.mesh.renderOrder === 20 ? 0.09 : 0.19 + layer.speed * 1.3) * (0.85 + 0.25 * Math.sin(time * 0.5 + layer.phase));
    }

    // 暗角氛围光：玩家胜利时整体偏暖，落败时偏红（只做轻微呼吸）
    const outcome = snapshot.phase === 'result' ? snapshot.outcome : null;
    const targetHemi = outcome === 'victory' ? 1.2 : outcome === 'defeat' ? 0.85 : 1.05;
    hemi.intensity = lerp(hemi.intensity, targetHemi, 1 - Math.exp(-2 * dt));
    void easeOutCubic;

    // 火把余烬
    emberAcc += dt;
    while (emberAcc >= 0.065) {
      emberAcc -= 0.065;
      const torch = torches[Math.floor(Math.random() * torches.length)];
      effects.emitEmber({
        x: torch.position.x + (Math.random() - 0.5) * 0.25,
        y: torch.position.y + Math.random() * 0.25,
        z: torch.position.z + (Math.random() - 0.5) * 0.2,
        vx: (Math.random() - 0.5) * 0.35,
        vy: 0.55 + Math.random() * 0.8,
        vz: (Math.random() - 0.5) * 0.2,
        color: Math.random() < 0.35 ? PALETTE.fxGold : PALETTE.torch,
        size: 0.035 + Math.random() * 0.045,
        life: 1.1 + Math.random() * 1.2,
        growth: -0.45,
        alpha: 0.95,
      });
    }

    // 萤火 / 魔法光点
    flyAcc += dt;
    while (flyAcc >= 0.32) {
      flyAcc -= 0.32;
      const side = Math.random() < 0.5 ? -1 : 1;
      effects.emitEmber({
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
        alpha: 0.75,
      });
    }
  };

  return { update };
}
