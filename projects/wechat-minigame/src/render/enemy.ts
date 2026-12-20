import * as THREE from 'three';
import type { EngineEvent, GameSnapshot } from '../../../game/src/game/types';
import {
  clamp01,
  damp,
  easeInCubic,
  easeInOutCubic,
  easeOutCubic,
  easeOutQuad,
  lerp,
  smoothstep,
} from './easing';
import { LAYOUT } from './layout';
import { addGroup, addMesh, enableShadows, flat, glowMat, metal } from './materials';
import { PALETTE } from './palette';
import { SWORD_HIT_REACT_ANIM_SCALE, swordHitReactWeight } from './swordHitReact';
import { getGlowTexture } from './textures';

function quadGeometry(a: number[], b: number[], c: number[], d: number[]): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const vertices = new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]);
  geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geo.computeVertexNormals();
  return geo;
}

function insetQuad(points: number[][], amount: number, dz: number): number[][] {
  const cx = points.reduce((s, p) => s + p[0], 0) / points.length;
  const cy = points.reduce((s, p) => s + p[1], 0) / points.length;
  const cz = points.reduce((s, p) => s + p[2], 0) / points.length;
  return points.map((p) => [
    p[0] + (cx - p[0]) * amount,
    p[1] + (cy - p[1]) * amount,
    p[2] + (cz - p[2]) * amount + dz,
  ]);
}

function makeCapeGeometry(width: number, height: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 6, 8);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const v = clamp01((height / 2 - y) / height);
    const xn = x / (width / 2);
    const nx = x * (1 + 0.46 * v * v + 0.08 * v);
    const nz = -0.05 - 0.17 * Math.cos((xn * Math.PI) / 2) - 0.05 * v * (1 - xn * xn);
    pos.setXYZ(i, nx, y - height / 2, nz);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * 敌方吸血鬼：Q 版低多边形 + 程序化动作。
 * 本地朝向 +Z（正对镜头与玩家），所以看到的是正脸与完整前摇剪影。
 */
export class EnemyView {
  readonly group = new THREE.Group();

  private readonly rig = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly cape = new THREE.Group();
  private readonly collar = new THREE.Group();
  private readonly shoulderR = new THREE.Group();
  private readonly forearmR = new THREE.Group();
  private readonly wristR = new THREE.Group();
  private readonly shoulderL = new THREE.Group();
  private readonly forearmL = new THREE.Group();
  private readonly handL = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private readonly bladeTip = new THREE.Object3D();
  private readonly chargeGlow: THREE.Sprite;
  private readonly chargeCore: THREE.Sprite;
  private readonly bladeMat: THREE.MeshStandardMaterial;
  private readonly eyeMat: THREE.MeshStandardMaterial;
  private readonly gemMat: THREE.MeshStandardMaterial;
  private readonly bodyMats: THREE.MeshStandardMaterial[] = [];

  private time = 0;
  private vanishAge = -1;
  private vanishBurstFired = false;
  private defeatResultTime = 0;
  private counterFlash = 0;
  private lastPhase: GameSnapshot['phase'] = 'menu';
  private onVanish?: () => void;

  constructor(onVanish?: () => void) {
    this.onVanish = onVanish;
    this.group.position.set(0, 0, LAYOUT.enemyZ);
    this.group.add(this.rig);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 1.15),
      new THREE.MeshBasicMaterial({
        map: getGlowTexture(),
        color: 0x03050c,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    shadow.renderOrder = 1;
    this.group.add(shadow);

    // ---------------- 材质
    const skinMat = flat(PALETTE.vampireSkin, { roughness: 0.72 });
    const skinShadeMat = flat(PALETTE.vampireSkinShade, { roughness: 0.78 });
    const hairMat = flat(PALETTE.vampireHair, { roughness: 0.55 });
    const suitMat = flat(PALETTE.vampireSuit, { roughness: 0.8 });
    const suitLightMat = flat(PALETTE.vampireSuitLight, { roughness: 0.78 });
    const capeMat = flat(PALETTE.vampireCape, { roughness: 0.9, side: THREE.DoubleSide });
    const capeLightMat = flat(PALETTE.vampireCapeLight, { roughness: 0.88, side: THREE.DoubleSide });
    const liningMat = flat(PALETTE.vampireLining, { roughness: 0.85, side: THREE.DoubleSide });
    const redMat = flat(PALETTE.vampireRed, { roughness: 0.7 });
    const bootMat = flat(0x18122c, { roughness: 0.65 });
    const goldMat = metal(PALETTE.brass, { roughness: 0.34, metalness: 0.8 });
    const fangMat = flat(PALETTE.vampireFang, { roughness: 0.4 });
    this.bodyMats.push(skinMat, suitMat, capeMat, liningMat, hairMat, bootMat);
    this.bladeMat = metal(PALETTE.vampireBlade, {
      roughness: 0.2,
      metalness: 0.92,
      emissive: PALETTE.vampireRed,
      emissiveIntensity: 0.35,
    });
    this.eyeMat = glowMat(PALETTE.vampireRed, 2.8);
    this.gemMat = glowMat(PALETTE.vampireRed, 1.6);

    // ---------------- 腿与尖头靴
    for (const [side, leg] of [
      [1, this.legL],
      [-1, this.legR],
    ] as const) {
      leg.position.set(side * 0.105, 0.82, 0);
      this.rig.add(leg);
      addMesh(leg, new THREE.CapsuleGeometry(0.066, 0.42, 3, 6), suitMat, 0, -0.26, 0);
      // 靴筒
      addMesh(leg, new THREE.CylinderGeometry(0.072, 0.062, 0.22, 6), bootMat, 0, -0.56, 0);
      // 尖头鞋
      const shoe = addMesh(leg, new THREE.ConeGeometry(0.075, 0.3, 5), bootMat, 0, -0.74, 0.12);
      shoe.rotation.x = Math.PI / 2 + 0.18;
      shoe.scale.set(1, 1, 0.8);
      addMesh(leg, new THREE.SphereGeometry(0.07, 6, 4), bootMat, 0, -0.73, 0);
    }

    // ---------------- 躯干
    this.body.position.set(0, 0.84, 0);
    this.rig.add(this.body);
    const torso = addMesh(this.body, new THREE.CapsuleGeometry(0.175, 0.3, 4, 8), suitMat, 0, 0.25, 0);
    torso.scale.set(1, 1, 0.82);

    // 猩红马甲 / 衬衣
    const vest = addMesh(this.body, new THREE.BoxGeometry(0.15, 0.38, 0.045), liningMat, 0, 0.25, 0.135);
    vest.rotation.x = -0.03;
    const shirt = addMesh(this.body, new THREE.BoxGeometry(0.07, 0.2, 0.052), flat(PALETTE.vampireFang, { roughness: 0.8 }), 0, 0.33, 0.142);
    shirt.rotation.x = -0.03;
    // 领结 / 领巾
    const cravat = addMesh(this.body, new THREE.OctahedronGeometry(0.07, 0), redMat, 0, 0.5, 0.14);
    cravat.scale.set(1.05, 0.8, 0.5);
    // 金链与宝石胸针
    const chain = addMesh(this.body, new THREE.TorusGeometry(0.075, 0.012, 5, 10, Math.PI), goldMat, 0, 0.34, 0.17);
    chain.rotation.z = Math.PI;
    const brooch = addGroup(this.body, 0, 0.27, 0.175);
    const medallion = addMesh(brooch, new THREE.CylinderGeometry(0.052, 0.052, 0.03, 8), goldMat, 0, 0, 0);
    medallion.rotation.x = Math.PI / 2;
    addMesh(brooch, new THREE.SphereGeometry(0.032, 6, 4), this.gemMat, 0, 0, 0.022);
    // 腰封
    addMesh(this.body, new THREE.TorusGeometry(0.178, 0.03, 5, 10), flat(0x140f26, { roughness: 0.7 }), 0, 0.02, 0).rotation.x = Math.PI / 2;

    // 肩部垫肩
    for (const side of [1, -1]) {
      const pad = addMesh(this.body, new THREE.SphereGeometry(0.09, 6, 5), suitLightMat, side * 0.225, 0.42, 0);
      pad.scale.set(1.1, 0.85, 1);
    }

    // ---------------- 高领与披风
    this.collar.position.set(0, 0, -0.02);
    this.body.add(this.collar);
    for (const side of [1, -1]) {
      const pts = [
        [side * 0.085, 0.46, -0.13],
        [side * 0.33, 0.4, -0.03],
        [side * 0.61, 0.97, -0.06],
        [side * 0.205, 0.86, -0.22],
      ];
      const outer = addMesh(this.collar, quadGeometry(pts[0], pts[1], pts[2], pts[3]), capeMat);
      outer.castShadow = true;
      const innerPts = insetQuad(pts, 0.1, 0.02);
      addMesh(this.collar, quadGeometry(innerPts[0], innerPts[1], innerPts[2], innerPts[3]), liningMat).castShadow = false;
    }

    this.cape.position.set(0, 0.46, -0.07);
    this.body.add(this.cape);
    const capeGeo = makeCapeGeometry(1.0, 1.16);
    addMesh(this.cape, capeGeo, capeMat);
    const lining = addMesh(this.cape, capeGeo, liningMat, 0, 0, 0.022);
    lining.scale.set(0.9, 0.97, 1);
    lining.castShadow = false;

    // ---------------- 头
    this.head.position.set(0, 0.56, 0.02);
    this.body.add(this.head);
    const skull = addMesh(this.head, new THREE.SphereGeometry(0.25, 8, 6), skinMat, 0, 0.18, 0);
    skull.scale.set(0.94, 1.05, 0.92);
    // 下巴
    const jaw = addMesh(this.head, new THREE.SphereGeometry(0.13, 6, 5), skinShadeMat, 0, 0.055, 0.08);
    jaw.scale.set(1.05, 0.85, 1.05);

    // 尖耳
    for (const side of [1, -1]) {
      const ear = addMesh(this.head, new THREE.ConeGeometry(0.058, 0.22, 4), skinMat, side * 0.235, 0.2, -0.02);
      ear.rotation.z = side * -1.0;
      ear.rotation.x = -0.1;
    }

    // 背头与美人尖
    const hairCap = addMesh(
      this.head,
      new THREE.SphereGeometry(0.265, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
      0,
      0.2,
      -0.015,
    );
    hairCap.rotation.x = -0.52;
    hairCap.scale.set(0.98, 0.98, 0.98);
    const peak = addMesh(this.head, new THREE.ConeGeometry(0.06, 0.17, 4), hairMat, 0, 0.155, 0.232);
    peak.rotation.x = Math.PI;
    peak.scale.set(1, 1, 0.35);
    for (const side of [1, -1]) {
      const sideburn = addMesh(this.head, new THREE.BoxGeometry(0.035, 0.14, 0.06), hairMat, side * 0.215, 0.12, 0.045);
      sideburn.rotation.z = side * 0.14;
    }

    // 猩红发光双眼
    for (const side of [1, -1]) {
      const eye = addMesh(this.head, new THREE.SphereGeometry(0.043, 6, 5), this.eyeMat, side * 0.095, 0.075, 0.222);
      eye.scale.set(1, 0.68, 0.5);
      addMesh(this.head, new THREE.SphereGeometry(0.012, 5, 4), flat(0xffd7dd, { emissive: 0xff9aa9, emissiveIntensity: 1.2 }), side * 0.095 + 0.015, 0.085, 0.242);
      const brow = addMesh(this.head, new THREE.BoxGeometry(0.115, 0.03, 0.035), hairMat, side * 0.1, 0.14, 0.218);
      brow.rotation.z = side * 0.32;
    }
    // 鼻子与嘴
    const nose = addMesh(this.head, new THREE.ConeGeometry(0.028, 0.075, 4), skinShadeMat, 0, 0.02, 0.245);
    nose.rotation.x = Math.PI / 2 + 0.55;
    const mouth = addMesh(this.head, new THREE.BoxGeometry(0.11, 0.022, 0.022), flat(0x3a1a33, { roughness: 0.6 }), 0, -0.075, 0.228);
    mouth.rotation.x = -0.1;
    // 獠牙
    for (const side of [1, -1]) {
      const fang = addMesh(this.head, new THREE.ConeGeometry(0.024, 0.095, 4), fangMat, side * 0.05, -0.118, 0.228);
      fang.rotation.x = Math.PI;
    }

    // ---------------- 持剑臂（本地 -X，屏幕左侧）
    this.shoulderR.position.set(-0.225, 0.42, 0);
    this.body.add(this.shoulderR);
    addMesh(this.shoulderR, new THREE.CapsuleGeometry(0.06, 0.14, 3, 6), suitMat, 0, -0.085, 0);
    this.forearmR.position.set(0, -0.175, 0);
    this.shoulderR.add(this.forearmR);
    addMesh(this.forearmR, new THREE.CapsuleGeometry(0.052, 0.12, 3, 6), suitMat, 0, -0.07, 0);
    addMesh(this.forearmR, new THREE.CylinderGeometry(0.058, 0.066, 0.08, 6), bootMat, 0, -0.125, 0);
    addMesh(this.forearmR, new THREE.SphereGeometry(0.062, 6, 5), skinMat, 0, -0.16, 0);

    this.wristR.position.set(0, -0.16, 0);
    this.forearmR.add(this.wristR);
    // 剑柄与护手
    addMesh(this.wristR, new THREE.CylinderGeometry(0.025, 0.03, 0.16, 6), flat(PALETTE.vampireGrip, { roughness: 0.6 }), 0, 0, 0);
    addMesh(this.wristR, new THREE.SphereGeometry(0.042, 6, 5), goldMat, 0, 0.095, 0);
    addMesh(this.wristR, new THREE.BoxGeometry(0.21, 0.036, 0.05), goldMat, 0, -0.085, 0);
    for (const side of [1, -1]) {
      const guardTip = addMesh(this.wristR, new THREE.SphereGeometry(0.03, 5, 4), goldMat, side * 0.105, -0.075, 0);
      guardTip.scale.set(1, 1.25, 1);
    }
    // 细长刀身
    const blade = addMesh(this.wristR, new THREE.CylinderGeometry(0.0, 0.04, 0.98, 4, 1), this.bladeMat, 0, -0.59, 0);
    blade.rotation.y = Math.PI / 4;
    blade.rotation.z = Math.PI;
    blade.scale.set(0.7, 1, 1.3);
    // 血槽红纹
    const rune = addMesh(this.wristR, new THREE.BoxGeometry(0.016, 0.66, 0.036), this.gemMat, 0, -0.44, 0);
    rune.rotation.y = Math.PI / 4;
    rune.castShadow = false;

    this.bladeTip.position.set(0, -1.085, 0);
    this.wristR.add(this.bladeTip);

    this.chargeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: PALETTE.fxCrimson,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.chargeGlow.position.set(0, 0, 0);
    this.chargeGlow.scale.setScalar(0.6);
    this.chargeGlow.renderOrder = 24;
    this.bladeTip.add(this.chargeGlow);

    this.chargeCore = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: PALETTE.fxWhite,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.chargeCore.position.set(0, 0, 0);
    this.chargeCore.scale.setScalar(0.3);
    this.chargeCore.renderOrder = 25;
    this.bladeTip.add(this.chargeCore);

    // ---------------- 空手（本地 +X，屏幕右侧）
    this.shoulderL.position.set(0.225, 0.42, 0);
    this.body.add(this.shoulderL);
    addMesh(this.shoulderL, new THREE.CapsuleGeometry(0.058, 0.14, 3, 6), suitMat, 0, -0.085, 0);
    this.forearmL.position.set(0, -0.175, 0);
    this.shoulderL.add(this.forearmL);
    addMesh(this.forearmL, new THREE.CapsuleGeometry(0.05, 0.12, 3, 6), suitMat, 0, -0.07, 0);
    addMesh(this.forearmL, new THREE.CylinderGeometry(0.056, 0.064, 0.08, 6), bootMat, 0, -0.125, 0);
    addMesh(this.forearmL, new THREE.SphereGeometry(0.06, 6, 5), skinMat, 0, -0.16, 0);
    this.handL.position.set(0, -0.17, 0);
    this.forearmL.add(this.handL);
    for (const [fx, fy, fz, rz] of [
      [-0.04, -0.07, 0.03, 0.25],
      [0.0, -0.085, 0.045, 0.0],
      [0.04, -0.07, 0.03, -0.25],
    ] as const) {
      const finger = addMesh(this.handL, new THREE.ConeGeometry(0.02, 0.14, 4), skinMat, fx, fy, fz);
      finger.rotation.x = Math.PI - 0.35;
      finger.rotation.z = rz;
    }

    enableShadows(this.rig);
  }

  onEvent(ev: EngineEvent): void {
    switch (ev.type) {
      case 'round_start':
        this.vanishAge = -1;
        this.vanishBurstFired = false;
        this.defeatResultTime = 0;
        this.counterFlash = 0;
        this.group.visible = true;
        this.rig.scale.setScalar(1);
        this.rig.rotation.set(0, 0, 0);
        break;
      case 'victory':
        this.vanishAge = 0;
        break;
      case 'counter_success':
        this.counterFlash = 1;
        break;
      case 'sword_combo_hit':
        // 剑斗：硬直中被玩家短刀/盾击命中 → 敌人受击抖动（泛光 + 轻震）
        this.counterFlash = ev.kind === 'bash' ? 1.15 : 1;
        break;
      case 'block_success':
        this.counterFlash = 0.35;
        break;
      default:
        break;
    }
  }

  reset(): void {
    this.vanishAge = -1;
    this.vanishBurstFired = false;
    this.defeatResultTime = 0;
    this.hitReactWeight = 0;
    this.group.visible = true;
    this.rig.scale.setScalar(1);
    this.rig.rotation.set(0, 0, 0);
  }

  /** 剑尖世界坐标（给渲染器释放蓄力粒子用）。 */
  getBladeTip(out: THREE.Vector3): THREE.Vector3 {
    this.group.updateMatrixWorld(true);
    return this.bladeTip.getWorldPosition(out);
  }

  get isCharging(): boolean {
    return this.group.visible && this.chargeOpacity > 0.2;
  }

  private chargeOpacity = 0;

  /** 剑斗受击后仰/击退动画的当前姿态权重（0 = 中性待机，1 = 最大受击姿态）；仅供调试 / e2e 读取。 */
  hitReactWeight = 0;

  update(dt: number, snapshot: GameSnapshot, _rawTime: number): void {
    this.hitReactWeight = 0;
    this.time += dt;
    const t = this.time;
    this.counterFlash = Math.max(0, this.counterFlash - dt * 3.2);

    // 胜利时化作蝙蝠消散
    if (snapshot.phase === 'result' && snapshot.outcome === 'victory' && this.vanishAge >= 0) {
      this.vanishAge += dt;
      const v = clamp01(this.vanishAge / 0.46);
      if (this.vanishAge >= 0.06 && !this.vanishBurstFired) {
        this.vanishBurstFired = true;
        this.onVanish?.();
      }
      this.rig.position.set(0, 0.35 * easeOutCubic(v) + 0.08, -0.15 * v);
      this.rig.rotation.y = v * 5.5;
      this.rig.rotation.z = v * 0.3;
      const s = Math.max(0.001, 1 - easeInCubic(v));
      this.rig.scale.setScalar(s);
      this.group.visible = v < 0.999;
      if (!this.group.visible) return;
    } else if (this.vanishAge >= 0 && snapshot.phase !== 'result') {
      this.vanishAge = -1;
    }

    const phase = snapshot.phase;
    if (phase === 'result' && snapshot.outcome === 'defeat') {
      if (this.lastPhase !== 'result') this.defeatResultTime = 0;
      this.defeatResultTime += dt;
    }
    this.lastPhase = phase;

    // ---------------- 基础待机：优雅地悬浮 + 呼吸 + 披风飘动
    const float = Math.sin(t * 1.9);
    const breathe = Math.sin(t * 1.9 + 0.4);
    let rigY = 0.035 + float * 0.028;
    let rigZ = 0;
    let rigRotX = 0;
    let rigRotZ = 0;
    let bodyX = 0.02 + breathe * 0.012;
    let bodyY = Math.sin(t * 0.8) * 0.06;
    let bodyZ = Math.sin(t * 0.95) * 0.018;
    let headX = -0.02 + breathe * 0.02;
    let headY = Math.sin(t * 0.62 + 1.2) * 0.1;
    let headZ = Math.sin(t * 0.85) * 0.04;

    // 持剑臂：剑尖斜指上方，缓慢划弧
    let shoulderRx = -0.18 + Math.sin(t * 1.9) * 0.04;
    let shoulderRy = 0;
    let shoulderRz = -0.32 - Math.sin(t * 1.2) * 0.03;
    let forearmRx = -0.72 + Math.sin(t * 1.9 + 0.6) * 0.04;
    let wristRx = -2.1 + Math.sin(t * 1.4 + 0.3) * 0.06;

    // 空手：自然下垂、微微张开
    let shoulderLx = 0.08 + Math.sin(t * 1.9 + 1.1) * 0.05;
    let shoulderLz = 0.34 + Math.sin(t * 1.3) * 0.04;
    let forearmLx = -0.35 + Math.sin(t * 1.9 + 1.6) * 0.05;
    let handLx = 0.2;

    // 披风飘动
    let capeRotX = 0.08 + Math.sin(t * 1.7) * 0.05;
    let capeRotZ = Math.sin(t * 1.1 + 0.6) * 0.05;
    let capeScaleX = 1.02 + Math.sin(t * 1.5) * 0.03;
    let collarScale = 1 + Math.sin(t * 1.9 + 0.3) * 0.012;
    let charge = 0;
    let chargeLine = false;
    let chargeColor = PALETTE.fxCrimson;
    let eyeIntensity = 2.8 + Math.sin(t * 3.1) * 0.4;
    let bladeEmissive = 0.4 + Math.sin(t * 2.4) * 0.1;

    const enemy = snapshot.enemy;
    const elapsed = snapshot.elapsed;
    let legBend = 0;

    if (phase === 'playing') {
      if (enemy.state === 'windup' && enemy.attack !== null) {
        const p = clamp01((elapsed - enemy.stateStart) / Math.max(0.001, enemy.hitAt - enemy.stateStart));
        // 快慢刀：慢刀更早举到位并停顿颤抖（举刀停顿再落），快刀动作更短促
        const slow = enemy.variant === 'slow';
        const fast = enemy.variant === 'fast';
        // 举刀/架刀节奏与刺击一致：慢刀更早举到位并停顿颤抖，快刀动作更短促
        const raiseEnd = slow ? 0.45 : fast ? 0.8 : 0.7;
        const w = easeOutCubic(clamp01(p / raiseEnd));
        const trembleStart = slow ? 0.38 : 0.62;
        const tremble =
          p > trembleStart
            ? Math.sin(t * 62) * 0.012 * clamp01((p - trembleStart) / 0.25) * (slow ? 1.35 : 1)
            : 0;

        if (enemy.attack === 'thrust') {
          // 刺击前摇：压低重心、后仰收剑于腰侧、空手指向对手（与高举竖劈形成明显剪影差）
          rigZ = -0.23 * w + tremble * 0.5;
          rigY += -0.045 * w;
          bodyX = lerp(bodyX, -0.25, w);
          bodyY = lerp(bodyY, 0.15, w);
          headX = lerp(headX, 0.17, w);
          headY = lerp(headY, -0.06, w);
          // 剑臂
          shoulderRx = lerp(shoulderRx, 0.74, w) + tremble;
          shoulderRy = lerp(shoulderRy, -0.2, w);
          shoulderRz = lerp(shoulderRz, -0.28, w);
          forearmRx = lerp(forearmRx, -1.74, w);
          wristRx = lerp(wristRx, -0.58, w);
          // 空手向前伸出（像在发号施令）
          shoulderLx = lerp(shoulderLx, -1.48, w);
          shoulderLz = lerp(shoulderLz, 0.1, w);
          forearmLx = lerp(forearmLx, -0.06, w);
          handLx = lerp(handLx, -0.42, w);
          capeRotX = lerp(capeRotX, -0.2, w);
          capeScaleX = lerp(capeScaleX, 1.06, w);
          charge = w;
          chargeLine = true;
          eyeIntensity = lerp(eyeIntensity, 4.6, w);
          bladeEmissive = lerp(bladeEmissive, 2.2, w);
          legBend = 0.2 * w;
        } else if (enemy.attack === 'chop') {
          // 竖劈前摇：高举长剑过顶、披风张开、身体上浮
          rigY += 0.08 * w + tremble;
          rigZ = -0.05 * w;
          bodyX = lerp(bodyX, -0.17, w);
          bodyY = lerp(bodyY, -0.1, w);
          headX = lerp(headX, -0.06, w);
          headY = lerp(headY, 0.05, w);
          shoulderRx = lerp(shoulderRx, -2.82, w) + tremble;
          shoulderRy = lerp(shoulderRy, 0, w);
          shoulderRz = lerp(shoulderRz, -0.12, w);
          forearmRx = lerp(forearmRx, -0.36, w);
          wristRx = lerp(wristRx, 0.22, w);
          shoulderLx = lerp(shoulderLx, 0.45, w);
          shoulderLz = lerp(shoulderLz, 0.95, w);
          forearmLx = lerp(forearmLx, -0.3, w);
          handLx = lerp(handLx, -0.3, w);
          capeRotX = lerp(capeRotX, -0.3, w);
          capeRotZ = Math.sin(t * 20) * 0.03 * w;
          capeScaleX = lerp(capeScaleX, 1.62, w);
          collarScale = lerp(collarScale, 1.08, w);
          charge = w;
          eyeIntensity = lerp(eyeIntensity, 5.2, w);
          bladeEmissive = lerp(bladeEmissive, 2.8, w);
          legBend = 0.2 * w;
        } else if (enemy.attack === 'diagLeft') {
          // 左斜劈（↘）：向屏幕左上侧举剑、身体后仰右拧，蓄势斜斩
          rigY += 0.05 * w;
          rigZ = -0.08 * w;
          rigRotZ = 0.17 * w + tremble * 0.5;
          bodyX = lerp(bodyX, -0.16, w);
          bodyY = lerp(bodyY, 0.36, w);
          headX = lerp(headX, -0.04, w);
          headY = lerp(headY, -0.22, w);
          shoulderRx = lerp(shoulderRx, -2.55, w) + tremble;
          shoulderRy = lerp(shoulderRy, 0.25, w);
          shoulderRz = lerp(shoulderRz, -0.9, w);
          forearmRx = lerp(forearmRx, -0.3, w);
          wristRx = lerp(wristRx, 0.25, w);
          shoulderLx = lerp(shoulderLx, 0.32, w);
          shoulderLz = lerp(shoulderLz, 0.85, w);
          forearmLx = lerp(forearmLx, -0.3, w);
          capeRotX = lerp(capeRotX, -0.26, w);
          capeRotZ = Math.sin(t * 18) * 0.04 * w;
          capeScaleX = lerp(capeScaleX, 1.5, w);
          collarScale = lerp(collarScale, 1.06, w);
          charge = w;
          eyeIntensity = lerp(eyeIntensity, 5.0, w);
          bladeEmissive = lerp(bladeEmissive, 2.6, w);
          legBend = 0.22 * w;
        } else if (enemy.attack === 'diagRight') {
          // 右斜劈（↙）：反手把剑举过屏幕右上侧、身体左拧，准备斜劈向左下
          rigY += 0.05 * w;
          rigZ = -0.08 * w;
          rigRotZ = -0.17 * w + tremble * 0.5;
          bodyX = lerp(bodyX, -0.14, w);
          bodyY = lerp(bodyY, -0.34, w);
          headX = lerp(headX, -0.04, w);
          headY = lerp(headY, 0.24, w);
          shoulderRx = lerp(shoulderRx, -2.2, w) + tremble;
          shoulderRy = lerp(shoulderRy, -0.45, w);
          shoulderRz = lerp(shoulderRz, 0.95, w);
          forearmRx = lerp(forearmRx, -0.55, w);
          wristRx = lerp(wristRx, 0.3, w);
          shoulderLx = lerp(shoulderLx, 0.22, w);
          shoulderLz = lerp(shoulderLz, 0.55, w);
          forearmLx = lerp(forearmLx, -0.35, w);
          capeRotX = lerp(capeRotX, -0.26, w);
          capeRotZ = Math.sin(t * 18) * 0.04 * w;
          capeScaleX = lerp(capeScaleX, 1.5, w);
          collarScale = lerp(collarScale, 1.06, w);
          charge = w;
          eyeIntensity = lerp(eyeIntensity, 5.0, w);
          bladeEmissive = lerp(bladeEmissive, 2.6, w);
          legBend = 0.22 * w;
        } else if (enemy.attack === 'sweepLeft') {
          // 左下斜扫（↙）：压低重心，剑收在左下低位蓄力，向右上斜撩
          rigY += -0.1 * w + tremble * 0.5;
          rigZ = -0.12 * w;
          rigRotZ = 0.1 * w;
          bodyX = lerp(bodyX, 0.32, w);
          bodyY = lerp(bodyY, 0.24, w);
          headX = lerp(headX, -0.12, w);
          headY = lerp(headY, -0.16, w);
          shoulderRx = lerp(shoulderRx, 0.95, w) + tremble;
          shoulderRy = lerp(shoulderRy, -0.1, w);
          shoulderRz = lerp(shoulderRz, -0.55, w);
          forearmRx = lerp(forearmRx, -0.5, w);
          wristRx = lerp(wristRx, -0.2, w);
          shoulderLx = lerp(shoulderLx, -0.35, w);
          shoulderLz = lerp(shoulderLz, 0.9, w);
          forearmLx = lerp(forearmLx, -0.25, w);
          handLx = lerp(handLx, -0.4, w);
          capeRotX = lerp(capeRotX, -0.12, w);
          capeScaleX = lerp(capeScaleX, 1.4, w);
          charge = w;
          chargeLine = true;
          eyeIntensity = lerp(eyeIntensity, 4.8, w);
          bladeEmissive = lerp(bladeEmissive, 2.2, w);
          legBend = 0.42 * w;
        } else {
          // 右下斜扫（↘）：左下斜扫的左右镜像——压低重心，剑收在右下低位蓄力，向左上斜撩
          rigY += -0.1 * w + tremble * 0.5;
          rigZ = -0.12 * w;
          rigRotZ = -0.1 * w;
          bodyX = lerp(bodyX, 0.32, w);
          bodyY = lerp(bodyY, -0.24, w);
          headX = lerp(headX, -0.12, w);
          headY = lerp(headY, 0.16, w);
          shoulderRx = lerp(shoulderRx, 0.95, w) + tremble;
          shoulderRy = lerp(shoulderRy, 0.1, w);
          shoulderRz = lerp(shoulderRz, 0.55, w);
          forearmRx = lerp(forearmRx, -0.5, w);
          wristRx = lerp(wristRx, -0.2, w);
          shoulderLx = lerp(shoulderLx, -0.35, w);
          shoulderLz = lerp(shoulderLz, 0.55, w);
          forearmLx = lerp(forearmLx, -0.25, w);
          handLx = lerp(handLx, -0.4, w);
          capeRotX = lerp(capeRotX, -0.12, w);
          capeScaleX = lerp(capeScaleX, 1.4, w);
          charge = w;
          chargeLine = true;
          eyeIntensity = lerp(eyeIntensity, 4.8, w);
          bladeEmissive = lerp(bladeEmissive, 2.2, w);
          legBend = 0.42 * w;
        }
      } else if (enemy.state === 'recover' && enemy.attack === null && enemy.result === 'countered') {
        // 剑斗：硬直被玩家攻击打断 → 受击后仰 + 被击退（远离玩家，rigZ 为负），短收招后回位。
        // 这里刻意不沿用任何出招姿势，避免看起来像敌人反手打到玩家。
        // 受击动画只占整段 recover 的前 25%（SWORD_HIT_REACT_ANIM_SCALE；普通约 95ms/380ms）：
        // 在 25% 内完成 起 → 保持 → 回位，之后 w = 0 回到中性待机，直到原 recover 结束 / 下一招起手；引擎节奏不变。
        const recoverTotal = Math.max(0.001, enemy.until - enemy.stateStart);
        const reactElapsed = elapsed - enemy.stateStart;
        const bash = snapshot.swordplay?.strike?.kind === 'bash';
        const knock = bash ? 1.18 : 1;
        const w = swordHitReactWeight(reactElapsed, recoverTotal, SWORD_HIT_REACT_ANIM_SCALE);
        this.hitReactWeight = w;
        rigZ = -0.3 * w * knock;
        rigY += 0.07 * w;
        rigRotZ = 0.12 * w * knock;
        bodyX = lerp(bodyX, bash ? -0.52 : -0.42, w);
        bodyY = lerp(bodyY, 0.24, w);
        headX = lerp(headX, -0.38, w);
        headY = lerp(headY, 0.2, w);
        shoulderRx = lerp(shoulderRx, -0.85, w);
        shoulderRz = lerp(shoulderRz, -1.12, w);
        forearmRx = lerp(forearmRx, -0.32, w);
        wristRx = lerp(wristRx, -1.0, w);
        shoulderLx = lerp(shoulderLx, -0.42, w);
        shoulderLz = lerp(shoulderLz, 1.08, w);
        forearmLx = lerp(forearmLx, -0.1, w);
        handLx = lerp(handLx, -0.55, w);
        capeRotX = lerp(capeRotX, 0.62, w);
        capeRotZ = Math.sin(t * 26) * 0.1 * w;
        capeScaleX = lerp(capeScaleX, 1.48, w);
        eyeIntensity = lerp(eyeIntensity, 1.4, w);
        bladeEmissive = lerp(bladeEmissive, 0.15, w);
        legBend = 0.16 * w;
      } else if (enemy.state === 'recover' && enemy.attack !== null) {
        const r = clamp01((elapsed - enemy.stateStart) / Math.max(0.001, enemy.until - enemy.stateStart));
        // 出招后的前冲姿势保持一小段，再平滑收招
        const s = 1 - easeInOutCubic(clamp01((r - 0.22) / 0.78));
        const blocked = enemy.result === 'blocked';
        const bn = blocked ? Math.pow(1 - clamp01(r / 0.8), 2) : 0;

        if (enemy.attack === 'thrust') {
          rigZ = lerp(rigZ, 0.56, s) - 0.12 * bn;
          rigY += 0.02 * s;
          bodyX = lerp(bodyX, 0.3, s);
          bodyY = lerp(bodyY, 0.28, s);
          headX = lerp(headX, -0.1, s);
          headY = lerp(headY, -0.2, s);
          shoulderRx = lerp(shoulderRx, -1.36, s) + bn * 0.05;
          shoulderRy = lerp(shoulderRy, -0.35, s);
          shoulderRz = lerp(shoulderRz, -0.12, s) - 0.28 * bn;
          forearmRx = lerp(forearmRx, -0.04, s);
          wristRx = lerp(wristRx, 0.04, s) + 0.85 * bn;
          shoulderLx = lerp(shoulderLx, 0.52, s);
          shoulderLz = lerp(shoulderLz, 0.62, s);
          forearmLx = lerp(forearmLx, -0.28, s);
          handLx = lerp(handLx, 0.1, s);
          capeRotX = lerp(capeRotX, 0.35, s);
          capeScaleX = lerp(capeScaleX, 1.2, s);
          bladeEmissive = lerp(bladeEmissive, 1.3, s);
          eyeIntensity = lerp(eyeIntensity, 3.8, s);
          legBend = 0.3 * s;
        } else if (enemy.attack === 'chop') {
          // 竖劈落下：前倾、剑从头顶劈到身前下方
          rigZ = lerp(rigZ, 0.44, s);
          rigY = lerp(rigY, 0.02, s);
          bodyX = lerp(bodyX, 0.44, s);
          bodyY = lerp(bodyY, 0.12, s);
          headX = lerp(headX, 0.12, s);
          headY = lerp(headY, 0.0, s);
          shoulderRx = lerp(shoulderRx, -0.55, s);
          shoulderRz = lerp(shoulderRz, -0.08, s);
          forearmRx = lerp(forearmRx, -0.2, s);
          wristRx = lerp(wristRx, -0.35, s);
          shoulderLx = lerp(shoulderLx, 0.55, s);
          shoulderLz = lerp(shoulderLz, 0.75, s);
          forearmLx = lerp(forearmLx, -0.2, s);
          capeRotX = lerp(capeRotX, 0.5, s);
          capeScaleX = lerp(capeScaleX, 1.35, s);
          bladeEmissive = lerp(bladeEmissive, 1.6, s);
          eyeIntensity = lerp(eyeIntensity, 4.4, s);
          legBend = 0.34 * s;
        } else if (enemy.attack === 'diagLeft') {
          // 左斜劈落下：身体右拧、剑斜斩向右下
          rigZ = lerp(rigZ, 0.46, s);
          rigY = lerp(rigY, 0.02, s);
          rigRotZ = lerp(rigRotZ, -0.14, s) - 0.1 * bn;
          bodyX = lerp(bodyX, 0.4, s);
          bodyY = lerp(bodyY, -0.34, s);
          headX = lerp(headX, 0.1, s);
          headY = lerp(headY, 0.2, s);
          shoulderRx = lerp(shoulderRx, -0.6, s);
          shoulderRy = lerp(shoulderRy, -0.3, s);
          shoulderRz = lerp(shoulderRz, 0.55, s);
          forearmRx = lerp(forearmRx, -0.2, s);
          wristRx = lerp(wristRx, -0.35, s);
          shoulderLx = lerp(shoulderLx, 0.5, s);
          shoulderLz = lerp(shoulderLz, 0.7, s);
          forearmLx = lerp(forearmLx, -0.2, s);
          capeRotX = lerp(capeRotX, 0.45, s);
          capeScaleX = lerp(capeScaleX, 1.3, s);
          bladeEmissive = lerp(bladeEmissive, 1.6, s);
          eyeIntensity = lerp(eyeIntensity, 4.4, s);
          legBend = 0.34 * s;
        } else if (enemy.attack === 'diagRight') {
          // 右斜劈落下：身体左拧、剑反手斜斩向左下
          rigZ = lerp(rigZ, 0.46, s);
          rigY = lerp(rigY, 0.02, s);
          rigRotZ = lerp(rigRotZ, 0.14, s) + 0.1 * bn;
          bodyX = lerp(bodyX, 0.4, s);
          bodyY = lerp(bodyY, 0.34, s);
          headX = lerp(headX, 0.1, s);
          headY = lerp(headY, -0.2, s);
          shoulderRx = lerp(shoulderRx, -0.55, s);
          shoulderRy = lerp(shoulderRy, 0.35, s);
          shoulderRz = lerp(shoulderRz, -0.6, s);
          forearmRx = lerp(forearmRx, -0.2, s);
          wristRx = lerp(wristRx, -0.35, s);
          shoulderLx = lerp(shoulderLx, 0.5, s);
          shoulderLz = lerp(shoulderLz, 0.4, s);
          forearmLx = lerp(forearmLx, -0.2, s);
          capeRotX = lerp(capeRotX, 0.45, s);
          capeScaleX = lerp(capeScaleX, 1.3, s);
          bladeEmissive = lerp(bladeEmissive, 1.6, s);
          eyeIntensity = lerp(eyeIntensity, 4.4, s);
          legBend = 0.34 * s;
        } else if (enemy.attack === 'sweepLeft') {
          // 左下斜扫出招：由左下低位向右上斜撩，身体拧向右上
          rigZ = lerp(rigZ, 0.36, s);
          rigY = lerp(rigY, 0.08, s);
          rigRotZ = lerp(rigRotZ, -0.06, s);
          bodyX = lerp(bodyX, 0.16, s);
          bodyY = lerp(bodyY, -0.2, s);
          headX = lerp(headX, -0.06, s);
          headY = lerp(headY, 0.16, s);
          shoulderRx = lerp(shoulderRx, -1.95, s);
          shoulderRy = lerp(shoulderRy, -0.15, s);
          shoulderRz = lerp(shoulderRz, 0.2, s);
          forearmRx = lerp(forearmRx, -0.2, s);
          wristRx = lerp(wristRx, 0.12, s);
          shoulderLx = lerp(shoulderLx, 0.35, s);
          shoulderLz = lerp(shoulderLz, 0.6, s);
          forearmLx = lerp(forearmLx, -0.3, s);
          capeRotX = lerp(capeRotX, 0.3, s);
          capeScaleX = lerp(capeScaleX, 1.25, s);
          bladeEmissive = lerp(bladeEmissive, 1.8, s);
          eyeIntensity = lerp(eyeIntensity, 4.2, s);
          legBend = 0.24 * s;
        } else {
          // 右下斜扫出招：由右下低位向左上斜撩，身体拧向左上（左下斜扫的镜像）
          rigZ = lerp(rigZ, 0.36, s);
          rigY = lerp(rigY, 0.08, s);
          rigRotZ = lerp(rigRotZ, 0.06, s);
          bodyX = lerp(bodyX, 0.16, s);
          bodyY = lerp(bodyY, 0.2, s);
          headX = lerp(headX, -0.06, s);
          headY = lerp(headY, -0.16, s);
          shoulderRx = lerp(shoulderRx, -1.95, s);
          shoulderRy = lerp(shoulderRy, 0.15, s);
          shoulderRz = lerp(shoulderRz, -0.2, s);
          forearmRx = lerp(forearmRx, -0.2, s);
          wristRx = lerp(wristRx, 0.12, s);
          shoulderLx = lerp(shoulderLx, 0.35, s);
          shoulderLz = lerp(shoulderLz, 0.4, s);
          forearmLx = lerp(forearmLx, -0.3, s);
          capeRotX = lerp(capeRotX, 0.3, s);
          capeScaleX = lerp(capeScaleX, 1.25, s);
          bladeEmissive = lerp(bladeEmissive, 1.8, s);
          eyeIntensity = lerp(eyeIntensity, 4.2, s);
          legBend = 0.24 * s;
        }
      } else if (enemy.state === 'staggered') {
        const s = clamp01((elapsed - enemy.stateStart) / Math.max(0.001, enemy.until - enemy.stateStart));
        const w = 1 - easeInOutCubic(clamp01((s - 0.52) / 0.48));
        rigZ = -0.28 * w;
        rigY += 0.06 * w;
        rigRotZ = 0.12 * w;
        bodyX = lerp(bodyX, -0.4, w);
        bodyY = lerp(bodyY, -0.3, w);
        headX = lerp(headX, -0.32, w);
        headY = lerp(headY, -0.2, w);
        shoulderRx = lerp(shoulderRx, -0.75, w);
        shoulderRz = lerp(shoulderRz, -1.05, w);
        forearmRx = lerp(forearmRx, -0.35, w);
        wristRx = lerp(wristRx, -1.05, w);
        shoulderLx = lerp(shoulderLx, -0.35, w);
        shoulderLz = lerp(shoulderLz, 1.05, w);
        forearmLx = lerp(forearmLx, -0.1, w);
        handLx = lerp(handLx, -0.5, w);
        capeRotX = lerp(capeRotX, 0.55, w);
        capeRotZ = Math.sin(t * 22) * 0.12 * w;
        capeScaleX = lerp(capeScaleX, 1.4, w);
        eyeIntensity = lerp(eyeIntensity, 1.6, w);
        bladeEmissive = lerp(bladeEmissive, 0.2, w);
        legBend = 0.15 * w;
      }
    }

    // 受到抢攻的瞬间泛白 / 闪烁
    if (this.counterFlash > 0) {
      bodyX -= 0.08 * this.counterFlash;
      eyeIntensity += 3 * this.counterFlash;
    }

    // 玩家落败后：吸血鬼得意地仰头、张开双臂
    if (phase === 'result' && snapshot.outcome === 'defeat' && this.vanishAge < 0) {
      const k = clamp01(this.defeatResultTime / 0.4);
      const w = easeOutCubic(k);
      const laugh = Math.sin(this.defeatResultTime * 13) * 0.02 * k;
      rigY = 0.05 + Math.max(0, float) * 0.05 + laugh;
      rigZ = lerp(0.3, 0.05, w);
      bodyX = lerp(0.2, -0.14, w);
      bodyY = 0;
      bodyZ = Math.sin(this.defeatResultTime * 6.5) * 0.04 * k;
      headX = lerp(headX, -0.28, w);
      shoulderRx = lerp(shoulderRx, -1.25, w);
      shoulderRz = lerp(shoulderRz, -0.75, w);
      forearmRx = lerp(forearmRx, -0.35, w);
      wristRx = lerp(wristRx, -0.55, w);
      shoulderLx = lerp(shoulderLx, -0.5, w);
      shoulderLz = lerp(shoulderLz, 1.15, w);
      forearmLx = lerp(forearmLx, -0.25, w);
      handLx = lerp(handLx, -0.2, w);
      capeRotX = 0.22 + Math.sin(t * 2.6) * 0.08;
      capeScaleX = 1.28 + Math.sin(t * 2.1) * 0.06;
      collarScale = 1.06;
      bladeEmissive = 1.4 + Math.sin(t * 8) * 0.4;
      eyeIntensity = 4.4 + Math.sin(t * 7) * 0.7;
      charge = 0;
      legBend = 0;
    }

    // ---------------- 应用骨架
    this.rig.position.set(0, rigY, rigZ);
    this.rig.rotation.set(rigRotX, 0, rigRotZ);
    this.body.rotation.set(bodyX, bodyY, bodyZ);
    this.body.position.y = 0.84 - legBend * 0.04;
    this.head.rotation.set(headX, headY, headZ);

    this.cape.rotation.set(capeRotX, 0, capeRotZ);
    this.cape.scale.set(capeScaleX, 1, 1);
    this.collar.scale.setScalar(collarScale);

    this.shoulderR.rotation.set(shoulderRx, shoulderRy, shoulderRz);
    this.forearmR.rotation.x = forearmRx;
    this.wristR.rotation.x = wristRx;

    this.shoulderL.rotation.set(shoulderLx, 0, shoulderLz);
    this.forearmL.rotation.x = forearmLx;
    this.handL.rotation.x = handLx;

    // 双腿随悬浮轻微摆动
    this.legL.rotation.x = 0.06 + Math.sin(t * 1.9 + 0.8) * 0.05 + legBend * 0.6;
    this.legR.rotation.x = 0.06 + Math.sin(t * 1.9 + 1.7) * 0.05 - legBend * 0.35;

    // 发光与蓄力
    this.bladeMat.emissiveIntensity = bladeEmissive;
    this.eyeMat.emissiveIntensity = eyeIntensity;
    this.gemMat.emissiveIntensity = 1.5 + Math.sin(t * 3.1) * 0.35 + charge * 1.4;
    const pulse = 0.86 + Math.sin(t * 38) * 0.14;
    this.chargeOpacity = charge;
    (this.chargeGlow.material as THREE.SpriteMaterial).opacity = charge * 0.82 * pulse;
    (this.chargeGlow.material as THREE.SpriteMaterial).color.set(chargeColor);
    const gs = (charge > 0 ? lerp(0.28, 0.92, charge) : 0.01) * pulse;
    if (chargeLine) {
      // 刺击蓄力：腰部水平拉长的血色剑芒；竖劈蓄力：剑尖圆形血球
      this.chargeGlow.scale.set(gs * 1.55, gs * 0.34, 1);
      this.chargeGlow.material.rotation = 0;
      this.chargeCore.scale.set(gs * 0.9, gs * 0.2, 1);
      this.chargeCore.material.rotation = 0;
    } else {
      this.chargeGlow.scale.setScalar(gs);
      this.chargeGlow.material.rotation = 0;
      this.chargeCore.scale.setScalar(charge * 0.42 * pulse + 0.01);
      this.chargeCore.material.rotation = 0;
    }
    (this.chargeCore.material as THREE.SpriteMaterial).opacity = charge * 0.95 * pulse;

    // 整体受击染色（抢攻瞬间闪红白光）
    if (this.counterFlash > 0) {
      this.rig.position.x = Math.sin(t * 70) * 0.02 * this.counterFlash;
    } else {
      this.rig.position.x = 0;
    }
    void damp;
    void easeOutQuad;
    void smoothstep;
  }
}
