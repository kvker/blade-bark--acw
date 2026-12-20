import * as THREE from 'three';
import type { EngineEvent, GameSnapshot } from '../../../game/src/game/types';
import { clamp01, damp, easeOutCubic, easeOutQuad, lerp, sampleKeys, smoothstep } from './easing';
import { LAYOUT } from './layout';
import { addGroup, addMesh, enableShadows, flat, metal } from './materials';
import { PALETTE } from './palette';
import { getGlowTexture } from './textures';

const REST = {
  hipY: 0.46,
  bodyX: 0.035,
  // 盾牌臂（屏幕右侧 = 本地 -X，对应 BLOCK 按钮）
  shieldShoulderX: -0.42,
  shieldShoulderZ: -0.34,
  shieldForearmX: -1.02,
  // 短刀臂（屏幕左侧 = 本地 +X，对应 STRIKE 按钮）
  bladeShoulderX: -0.22,
  bladeShoulderZ: 0.24,
  bladeForearmX: -0.72,
  bladeWristX: -1.95,
};


/** 柴犬式圆尖立耳：底宽、耳尖磨圆的旋转体；y 从 0（耳根）到 height（耳尖）。 */
function earProfileGeometry(radius: number, height: number, segments = 7): THREE.LatheGeometry {
  const profile: Array<[number, number]> = [
    [1.0, 0.0],
    [1.0, 0.14],
    [0.9, 0.34],
    [0.72, 0.54],
    [0.52, 0.71],
    [0.34, 0.85],
    [0.19, 0.94],
    [0.07, 0.99],
    [0.0, 1.0],
  ];
  const points = profile.map(([r, t]) => new THREE.Vector2(r * radius, t * height));
  return new THREE.LatheGeometry(points, segments);
}

/** 鸢形盾（上圆下方尖）轮廓；hw 半宽，top 顶部 y，bot 底部尖 y。 */
function heaterShape(hw: number, top: number, bot: number): THREE.Shape {
  const h = top - bot;
  const r = hw * 0.35;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, top);
  s.lineTo(hw - r, top);
  s.quadraticCurveTo(hw, top, hw, top - r);
  s.lineTo(hw, top - h * 0.42);
  s.quadraticCurveTo(hw, top - h * 0.68, hw * 0.52, top - h * 0.84);
  s.quadraticCurveTo(hw * 0.22, top - h * 0.95, 0, bot);
  s.quadraticCurveTo(-hw * 0.22, top - h * 0.95, -hw * 0.52, top - h * 0.84);
  s.quadraticCurveTo(-hw, top - h * 0.68, -hw, top - h * 0.42);
  s.lineTo(-hw, top - r);
  s.quadraticCurveTo(-hw, top, -hw + r, top);
  return s;
}

/** 八角星徽：上下左右四角较长、对角四角较短。 */
function starShape(long: number, short: number, inner: number): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const angle = Math.PI / 2 - (i * Math.PI) / 8;
    let radius: number;
    if (i % 2 === 1) radius = inner;
    else radius = (i / 2) % 2 === 0 ? long : short;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

/** 宽刃短刀轮廓：刀柄在 y=0，刀尖朝 -Y。 */
function bladeShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.045, 0);
  s.lineTo(0.05, 0);
  s.lineTo(0.062, -0.1);
  s.quadraticCurveTo(0.088, -0.31, 0.0, -0.56);
  s.quadraticCurveTo(-0.07, -0.34, -0.058, -0.12);
  s.lineTo(-0.045, 0);
  return s;
}

/**
 * 我方刀盾狗：程序化低多边形模型 + 程序化姿态动画。
 * 角色本地朝向 +Z，外层 group 旋转 180°，所以镜头看到的是背影。
 */
export class PlayerView {
  readonly group = new THREE.Group();

  private readonly rig = new THREE.Group();
  private readonly hip = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly earL = new THREE.Group();
  private readonly earR = new THREE.Group();
  private readonly tail = new THREE.Group();
  private readonly tailMid = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private readonly shoulderShield = new THREE.Group();
  private readonly forearmShield = new THREE.Group();
  private readonly shield = new THREE.Group();
  private readonly shoulderBlade = new THREE.Group();
  private readonly forearmBlade = new THREE.Group();
  private readonly wristBlade = new THREE.Group();

  private readonly shieldGlow: THREE.Sprite;
  private readonly daggerGlow: THREE.Sprite;
  private readonly bladeMat: THREE.MeshStandardMaterial;

  private time = 0;
  private blockBlend = 0;
  private blockPulse = 0;
  private hitTimer = 0;
  private flinchTimer = 0;
  private victoryTimer = 0;

  constructor() {
    this.group.position.set(0, 0, LAYOUT.playerZ);
    this.group.rotation.y = Math.PI;
    this.group.add(this.rig);

    // 接地阴影
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 1.15),
      new THREE.MeshBasicMaterial({
        map: getGlowTexture(),
        color: 0x03050c,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    shadow.renderOrder = 1;
    this.group.add(shadow);

    this.rig.add(this.hip);
    this.hip.position.set(0, REST.hipY, 0);

    // ---------------- 材质（参考图：暖棕短毛 + 奶油色肚皮，无衣物；金属灰盾面 + 金色星徽）
    const furMat = flat(PALETTE.fur, { roughness: 0.93 });
    const creamMat = flat(PALETTE.furLight, { roughness: 0.9 });
    const earInnerMat = flat(PALETTE.earInner, { roughness: 0.9 });
    const noseMat = flat(PALETTE.dogNose, { roughness: 0.42 });
    const eyeMat = flat(PALETTE.dogEye, { roughness: 0.28 });
    const brassMat = metal(PALETTE.brass, { roughness: 0.3, metalness: 0.78 });
    const goldMat = metal(PALETTE.gold, { roughness: 0.32, metalness: 0.72 });
    const darkLeatherMat = flat(PALETTE.leatherDark, { roughness: 0.72 });
    const strapMat = flat(0x3a2c22, { roughness: 0.82 });
    const shieldFaceMat = metal(PALETTE.shieldFace, { roughness: 0.42, metalness: 0.62 });
    const shieldBackMat = flat(PALETTE.shieldBack, { roughness: 0.78, metalness: 0.2 });
    const steelMat = metal(0xc2c8d2, {
      roughness: 0.3,
      metalness: 0.86,
      emissive: PALETTE.fxAmber,
      emissiveIntensity: 0.06,
    });
    this.bladeMat = steelMat;

    // ---------------- 四条短粗腿 + 奶油色脚爪
    const legGeo = new THREE.CapsuleGeometry(0.105, 0.085, 3, 6);
    const pawGeo = new THREE.SphereGeometry(0.115, 7, 5);
    for (const [side, leg] of [
      [1, this.legL],
      [-1, this.legR],
    ] as const) {
      leg.position.set(side * 0.2, -0.11, 0.03);
      addMesh(leg, legGeo, furMat, 0, -0.12, 0);
      const paw = addMesh(leg, pawGeo, creamMat, 0, -0.25, 0.05);
      paw.scale.set(1, 0.62, 1.35);
      this.hip.add(leg);
    }

    // ---------------- 躯干：圆滚滚的土豆身材
    this.hip.add(this.body);
    this.body.position.set(0, 0.08, 0);

    const torso = addMesh(this.body, new THREE.SphereGeometry(0.4, 10, 8), furMat, 0, 0.16, -0.02);
    torso.scale.set(1.04, 0.93, 1.0);
    // 奶油色肚皮 / 胸毛
    const belly = addMesh(this.body, new THREE.SphereGeometry(0.35, 9, 7), creamMat, 0, 0.05, 0.14);
    belly.scale.set(0.84, 0.74, 0.84);
    const chest = addMesh(this.body, new THREE.SphereGeometry(0.22, 8, 6), creamMat, 0, 0.29, 0.26);
    chest.scale.set(0.92, 0.82, 0.68);

    // ---------------- 头部（与身体连成一体，没有脖子）
    this.head.position.set(0, 0.47, 0.2);
    this.body.add(this.head);

    const skull = addMesh(this.head, new THREE.SphereGeometry(0.255, 9, 7), furMat, 0, 0.07, 0);
    skull.scale.set(1.06, 0.93, 0.98);
    // 下半张脸 / 脸颊奶油色
    const faceCream = addMesh(this.head, new THREE.SphereGeometry(0.185, 8, 6), creamMat, 0, -0.012, 0.105);
    faceCream.scale.set(1.03, 0.68, 0.9);
    // 口鼻
    const muzzle = addMesh(this.head, new THREE.SphereGeometry(0.115, 7, 5), creamMat, 0, 0.03, 0.215);
    muzzle.scale.set(1.05, 0.78, 1.0);
    // 黑鼻子
    const nose = addMesh(this.head, new THREE.SphereGeometry(0.052, 6, 5), noseMat, 0, 0.085, 0.315);
    nose.scale.set(1.2, 0.85, 0.9);
    // 嘴线
    const mouth = addMesh(this.head, new THREE.BoxGeometry(0.085, 0.016, 0.02), noseMat, 0, -0.005, 0.305);
    mouth.rotation.x = 0.18;

    // 眼睛（双眼黑亮 + 高光；背影通常看不到，侧转与菜单微摆时可见）
    for (const side of [1, -1]) {
      const eye = addMesh(this.head, new THREE.SphereGeometry(0.036, 6, 5), eyeMat, side * 0.105, 0.145, 0.212);
      eye.scale.set(0.92, 1.05, 0.62);
      addMesh(
        this.head,
        new THREE.SphereGeometry(0.011, 5, 4),
        flat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.5 }),
        side * 0.105 + 0.012,
        0.158,
        0.232,
      );
      // 柴犬式奶油色眉点
      const browDot = addMesh(this.head, new THREE.SphereGeometry(0.036, 6, 4), creamMat, side * 0.09, 0.218, 0.192);
      browDot.scale.set(1.05, 0.68, 0.5);
      // 腮帮绒毛
      const cheek = addMesh(this.head, new THREE.SphereGeometry(0.11, 6, 5), creamMat, side * 0.185, 0.045, 0.085);
      cheek.scale.set(0.9, 0.82, 0.82);
    }

    // 头顶一小撮呆毛
    for (const [tx, ty, tz, rz, h] of [
      [-0.05, 0.3, 0.06, 0.42, 0.1],
      [0.0, 0.315, 0.03, 0.0, 0.12],
      [0.055, 0.3, 0.05, -0.45, 0.1],
    ] as const) {
      const tuft = addMesh(this.head, new THREE.ConeGeometry(0.042, h, 4), furMat, tx, ty, tz);
      tuft.rotation.z = rz;
      tuft.rotation.x = -0.25;
    }

    // 耳朵：柴犬式圆尖立耳（短而宽、耳尖磨圆，不像猫耳那么尖）；网格沿 +Y 竖起，耳根在挂点
    const earGeo = earProfileGeometry(0.125, 0.185, 7);
    const earInnerGeo = earProfileGeometry(0.074, 0.125, 7);
    for (const [side, ear] of [
      [1, this.earL],
      [-1, this.earR],
    ] as const) {
      ear.position.set(side * 0.145, 0.225, 0.015);
      const earMesh = addMesh(ear, earGeo, furMat, 0, 0, 0);
      earMesh.scale.set(0.98, 1, 0.56);
      const earInner = addMesh(ear, earInnerGeo, earInnerMat, 0, 0.014, 0.034);
      earInner.scale.set(0.98, 1, 0.4);
      this.head.add(ear);
    }

    // ---------------- 尾巴：屁股靠下位置的一小团毛球（不是长尾巴）
    this.tail.position.set(0, 0.0, -0.34);
    this.tail.rotation.set(-0.55, 0, 0);
    this.body.add(this.tail);
    const tailBall = addMesh(this.tail, new THREE.SphereGeometry(0.11, 7, 6), furMat, 0, 0, -0.05);
    tailBall.scale.set(1.08, 1.0, 0.95);
    this.tailMid.position.set(0, 0, 0);
    this.tail.add(this.tailMid);

    // ---------------- 盾牌臂（本地 -X，对应屏幕右侧 BLOCK 按钮）
    this.shoulderShield.position.set(-0.35, 0.37, 0.05);
    this.body.add(this.shoulderShield);
    addMesh(this.shoulderShield, new THREE.SphereGeometry(0.118, 7, 5), furMat, 0, 0.0, 0);
    addMesh(this.shoulderShield, new THREE.CapsuleGeometry(0.082, 0.065, 3, 6), furMat, 0, -0.085, 0);

    this.forearmShield.position.set(0, -0.155, 0);
    this.shoulderShield.add(this.forearmShield);
    addMesh(this.forearmShield, new THREE.CapsuleGeometry(0.075, 0.05, 3, 6), furMat, 0, -0.05, 0);
    addMesh(this.forearmShield, new THREE.SphereGeometry(0.092, 7, 5), creamMat, 0, -0.135, 0.005);

    this.shield.position.set(0, -0.2, 0.08);
    this.forearmShield.add(this.shield);

    // 盾牌：鸢形（上圆下方尖）金属灰盾面 + 金色包边 + 八角星徽
    const rim = addMesh(
      this.shield,
      new THREE.ExtrudeGeometry(heaterShape(0.31, 0.35, -0.43), {
        depth: 0.05,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 1,
      }),
      goldMat,
      0,
      0,
      -0.025,
    );
    rim.castShadow = true;
    const face = addMesh(
      this.shield,
      new THREE.ExtrudeGeometry(heaterShape(0.25, 0.288, -0.34), {
        depth: 0.03,
        bevelEnabled: true,
        bevelThickness: 0.005,
        bevelSize: 0.005,
        bevelSegments: 1,
      }),
      shieldFaceMat,
      0,
      0,
      0.0,
    );
    face.castShadow = true;
    // 正面八角星徽 + 中心圆钉
    const star = addMesh(
      this.shield,
      new THREE.ExtrudeGeometry(starShape(0.215, 0.125, 0.055), {
        depth: 0.02,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 1,
      }),
      goldMat,
      0,
      -0.01,
      0.035,
    );
    star.rotation.z = 0;
    const frontBoss = addMesh(this.shield, new THREE.CylinderGeometry(0.062, 0.07, 0.05, 10), brassMat, 0, -0.01, 0.058);
    frontBoss.rotation.x = Math.PI / 2;
    // 盾背（镜头常看到的一面）：金属背板 + 两条皮带 + 握把
    const backPlate = addMesh(
      this.shield,
      new THREE.ExtrudeGeometry(heaterShape(0.255, 0.293, -0.35), {
        depth: 0.02,
        bevelEnabled: false,
      }),
      shieldBackMat,
      0,
      0,
      -0.045,
    );
    backPlate.castShadow = true;
    for (const yy of [0.09, -0.09]) {
      addMesh(this.shield, new THREE.BoxGeometry(0.36, 0.055, 0.022), strapMat, 0, yy, -0.056);
      addMesh(this.shield, new THREE.SphereGeometry(0.02, 5, 4), brassMat, 0.15, yy, -0.066);
      addMesh(this.shield, new THREE.SphereGeometry(0.02, 5, 4), brassMat, -0.15, yy, -0.066);
    }
    addMesh(this.shield, new THREE.BoxGeometry(0.06, 0.24, 0.03), darkLeatherMat, 0, 0, -0.066);

    this.shieldGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: PALETTE.fxCyan,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.shieldGlow.position.set(0, -0.02, -0.1);
    this.shieldGlow.scale.setScalar(1.25);
    this.shieldGlow.renderOrder = 15;
    this.shield.add(this.shieldGlow);

    // ---------------- 短刀臂（本地 +X，对应屏幕左侧 STRIKE 按钮）
    this.shoulderBlade.position.set(0.35, 0.37, 0.05);
    this.body.add(this.shoulderBlade);
    addMesh(this.shoulderBlade, new THREE.SphereGeometry(0.118, 7, 5), furMat, 0, 0.0, 0);
    addMesh(this.shoulderBlade, new THREE.CapsuleGeometry(0.08, 0.06, 3, 6), furMat, 0, -0.08, 0);

    this.forearmBlade.position.set(0, -0.15, 0);
    this.shoulderBlade.add(this.forearmBlade);
    addMesh(this.forearmBlade, new THREE.CapsuleGeometry(0.073, 0.045, 3, 6), furMat, 0, -0.045, 0);
    addMesh(this.forearmBlade, new THREE.SphereGeometry(0.09, 7, 5), creamMat, 0, -0.12, 0.005);

    this.wristBlade.position.set(0, -0.12, 0);
    this.forearmBlade.add(this.wristBlade);

    // 短刀：乌木色皮柄 + 黄铜护手/柄头/铆钉 + 宽刃短刀（叶形刀身）
    addMesh(this.wristBlade, new THREE.CylinderGeometry(0.037, 0.041, 0.15, 8), darkLeatherMat, 0, 0.005, 0);
    addMesh(this.wristBlade, new THREE.BoxGeometry(0.155, 0.034, 0.062), brassMat, 0, -0.075, 0);
    addMesh(this.wristBlade, new THREE.SphereGeometry(0.044, 7, 5), brassMat, 0, 0.092, 0);
    for (const yy of [0.045, -0.01]) {
      for (const zz of [0.039, -0.039]) {
        addMesh(this.wristBlade, new THREE.SphereGeometry(0.016, 5, 4), brassMat, 0, yy, zz);
      }
    }
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape(), {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 1,
    });
    bladeGeo.translate(0, 0, -0.013);
    const blade = addMesh(this.wristBlade, bladeGeo, steelMat, 0, -0.09, 0);
    blade.castShadow = true;
    // 刀脊金线装饰（参考图刀身中脊）
    addMesh(this.wristBlade, new THREE.BoxGeometry(0.012, 0.3, 0.036), brassMat, 0, -0.27, 0);

    this.daggerGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: PALETTE.fxAmber,
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.daggerGlow.position.set(0, -0.55, 0);
    this.daggerGlow.scale.setScalar(0.55);
    this.daggerGlow.renderOrder = 16;
    this.wristBlade.add(this.daggerGlow);

    enableShadows(this.rig);
    this.applyPose(0, 0, 0, 0, 0, 0, 0);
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

    // ---------- 基础待机 + 举盾混合
    const breathe = Math.sin(t * 2.2);
    let rigY = 0;
    let rigZ = 0;
    let rigRotX = 0;
    let hipY = REST.hipY + breathe * 0.012;
    let bodyX = REST.bodyX + breathe * 0.015;
    let bodyZ = Math.sin(t * 1.1) * 0.02;
    let bodyY = Math.sin(t * 0.6) * 0.025;
    let headY = Math.sin(t * 0.72) * 0.09;
    let headX = -0.03 + Math.sin(t * 2.2 + 0.4) * 0.025;
    let headZ = 0;

    let shieldShoulderX = REST.shieldShoulderX + Math.sin(t * 2.2 + 0.5) * 0.018;
    let shieldShoulderY = 0;
    let shieldShoulderZ = REST.shieldShoulderZ;
    let shieldForearmX = REST.shieldForearmX + Math.sin(t * 2.2 + 0.9) * 0.02;
    let shieldTiltX = 0.08;
    let shieldTiltZ = -0.05;

    let bladeShoulderX = REST.bladeShoulderX + Math.sin(t * 2.2 + 0.2) * 0.02;
    let bladeShoulderY = 0;
    let bladeShoulderZ = REST.bladeShoulderZ;
    let bladeForearmX = REST.bladeForearmX + Math.sin(t * 2.2 + 0.6) * 0.02;
    let bladeWristX = REST.bladeWristX + Math.sin(t * 2.2 + 0.8) * 0.04;

    // 举盾目标
    hipY = lerp(hipY, REST.hipY - 0.085, bb);
    bodyX = lerp(bodyX, 0.16, bb);
    bodyZ = lerp(bodyZ, 0, bb);
    shieldShoulderX = lerp(shieldShoulderX, -1.28, bb);
    shieldShoulderY = lerp(shieldShoulderY, 0.12, bb);
    shieldShoulderZ = lerp(shieldShoulderZ, -0.02, bb);
    shieldForearmX = lerp(shieldForearmX, -0.78, bb);
    shieldTiltX = lerp(shieldTiltX, -0.12, bb);
    shieldTiltZ = lerp(shieldTiltZ, -0.03, bb);
    headX = lerp(headX, 0.1, bb);
    bladeShoulderX = lerp(bladeShoulderX, 0.12, bb);
    bladeShoulderZ = lerp(bladeShoulderZ, 0.38, bb);
    bladeForearmX = lerp(bladeForearmX, -1.05, bb);
    bladeWristX = lerp(bladeWristX, -1.35, bb);

    // 耳朵、尾巴默认值
    let earLz = -0.3 - Math.sin(t * 2.6) * 0.04;
    let earRz = 0.3 + Math.sin(t * 2.6 + 0.4) * 0.04;
    let earRx = -0.06;
    let tailWag = Math.sin(t * 6.5) * 0.26 + Math.sin(t * 1.3) * 0.08;
    let tailLift = -0.55 + Math.sin(t * 2.4) * 0.05;
    let tailMidCurl = 1.05 + Math.sin(t * 3.1) * 0.06;
    let scarfSway = 0;
    let legSwing = 0;

    // 举盾时耳朵略后压
    earRx -= bb * 0.26;
    earLz += bb * 0.14;
    earRz -= bb * 0.14;

    // ---------- 刺击动作（覆盖上身与位移）
    let glow = 0.1;
    if (th) {
      const k = th.elapsed;
      const startup = th.startup;
      const activeEnd = th.activeEnd;
      const total = th.total;
      // 出刀前摇收臂 → 极快前刺 → 收招
      const S = [
        [0, REST.bladeShoulderX],
        [startup * 0.92, 0.6],
        [startup + 0.055, -1.34],
        [activeEnd, -1.36],
        [activeEnd + (total - activeEnd) * 0.45, -1.1],
        [total, REST.bladeShoulderX],
      ] as const;
      const F = [
        [0, REST.bladeForearmX],
        [startup * 0.92, -1.42],
        [startup + 0.055, -0.04],
        [activeEnd, -0.04],
        [activeEnd + (total - activeEnd) * 0.45, -0.45],
        [total, REST.bladeForearmX],
      ] as const;
      const W = [
        [0, REST.bladeWristX],
        [startup * 0.92, -1.1],
        [startup + 0.055, 0.12],
        [activeEnd, 0.12],
        [activeEnd + (total - activeEnd) * 0.45, -0.8],
        [total, REST.bladeWristX],
      ] as const;
      const L = [
        [0, 0],
        [startup * 0.92, -0.075],
        [startup + 0.07, 0.43],
        [activeEnd, 0.35],
        [activeEnd + (total - activeEnd) * 0.5, 0.16],
        [total, 0],
      ] as const;
      const B = [
        [0, REST.bodyX],
        [startup * 0.92, -0.1],
        [startup + 0.07, 0.31],
        [activeEnd, 0.25],
        [total, REST.bodyX],
      ] as const;
      const SL = [
        [0, shieldShoulderX],
        [startup * 0.92, shieldShoulderX + 0.25],
        [startup + 0.07, -0.08],
        [activeEnd, -0.12],
        [total, shieldShoulderX],
      ] as const;

      bladeShoulderX = sampleKeys(S, k);
      bladeShoulderZ = sampleKeys(
        [
          [0, bladeShoulderZ],
          [startup * 0.92, 0.36],
          [startup + 0.055, 0.02],
          [activeEnd, 0.02],
          [total, REST.bladeShoulderZ],
        ] as const,
        k,
      );
      bladeForearmX = sampleKeys(F, k);
      bladeWristX = sampleKeys(W, k);
      rigZ = sampleKeys(L, k);
      bodyX = sampleKeys(B, k);
      shieldShoulderX = sampleKeys(SL, k);
      shieldShoulderZ = lerp(shieldShoulderZ, -0.5, smoothstep(0, startup * 0.9, k) * (1 - smoothstep(activeEnd, total, k)));
      shieldForearmX = lerp(shieldForearmX, -0.8, 0.4);
      hipY -= 0.035 * Math.sin(clamp01(k / total) * Math.PI);
      bodyZ *= 0.35;
      headX = -bodyX * 0.45;
      headY *= 0.2;
      legSwing = clamp01(rigZ * 2.2) * 0.55;
      // 耳朵/围巾/尾巴的惯性
      earRx += sampleKeys(
        [
          [0, 0],
          [startup * 0.92, 0.35],
          [startup + 0.06, -0.4],
          [activeEnd, -0.1],
          [total, 0],
        ] as const,
        k,
      );
      tailWag = sampleKeys(
        [
          [0, tailWag],
          [startup + 0.06, 0.5],
          [activeEnd, -0.3],
          [total, tailWag],
        ] as const,
        k,
      );
      scarfSway = sampleKeys(
        [
          [0, 0.25],
          [startup + 0.07, -0.75],
          [activeEnd, -0.35],
          [total, 0.25],
        ] as const,
        k,
      );
      // 判定窗内刀身发光
      const inWindow = k >= startup - 0.02 && k < activeEnd + 0.05;
      glow = inWindow ? 1 : lerp(0.1, 0.45, 1 - Math.abs((k - startup) / Math.max(0.01, startup)));
      glow = clamp01(glow);
    }

    // ---------- 剑斗方向化解动作（短刀拼刀 / 盾格挡方向）
    const def = playing ? snapshot.swordplay?.defense ?? null : null;
    if (def && def.elapsed < def.total) {
      const k = clamp01(def.elapsed / Math.max(0.01, def.total));
      const w = Math.sin(Math.min(1, k * 2.2) * Math.PI * 0.5) * (1 - smoothstep(0.68, 1, k));
      if (def.kind === 'parry') {
        if (def.direction === 'up') {
          // 竖劈（朝上滑）：高举短刀过顶架刀
          bladeShoulderX = lerp(bladeShoulderX, -2.35, w);
          bladeShoulderZ = lerp(bladeShoulderZ, 0.18, w);
          bladeForearmX = lerp(bladeForearmX, -0.3, w);
          bladeWristX = lerp(bladeWristX, 0.12, w);
        } else {
          // 斜劈（朝左上 / 右上滑）：刀臂向对应斜上方架起
          const side = def.direction === 'upLeft' ? 1 : -1;
          bladeShoulderX = lerp(bladeShoulderX, -1.82, w);
          bladeShoulderZ = lerp(bladeShoulderZ, 0.4 + side * 0.58, w);
          bladeForearmX = lerp(bladeForearmX, -0.45, w);
          bladeWristX = lerp(bladeWristX, 0.36, w);
          bodyZ += side * 0.14 * w;
        }
        glow = Math.max(glow, 0.65 * w);
      } else {
        shieldShoulderX = lerp(shieldShoulderX, -1.36, w);
        // 盾牌朝起手方向偏斜：左下 ↙ / 右下 ↘ 斜扫各偏一侧，水平 → 刺击正面倾斜
        const shieldSide = def.direction === 'downLeft' ? 1 : def.direction === 'downRight' ? -1 : 0;
        shieldTiltZ += (shieldSide !== 0 ? shieldSide * 0.46 : 0.55) * w;
        if (shieldSide !== 0) bodyZ += shieldSide * 0.08 * w;
        if (def.grade === 'miss') {
          // 空挥/方向错：化解动作带一点晃动
          rigZ += Math.sin(k * Math.PI) * 0.04 * w;
        }
      }
    }

    // ---------- 剑斗盾击（硬直内右键）：后拉蓄力 → 盾牌向前猛撞 → 收回
    // 短刀攻击（slash）走上面的 thrust 动画（前刺短刀），这里只负责右键盾击的前冲表现。
    const strike = playing ? snapshot.swordplay?.strike ?? null : null;
    if (strike && strike.kind === 'bash') {
      const k = clamp01(strike.elapsed / Math.max(0.01, strike.total));
      const wind = smoothstep(0, 0.16, k) * (1 - smoothstep(0.24, 0.42, k));
      const shove = smoothstep(0.16, 0.38, k) * (1 - smoothstep(0.62, 1, k));
      rigZ += -0.12 * wind + 0.42 * shove;
      hipY -= 0.05 * shove;
      bodyX = lerp(bodyX, -0.14, wind);
      bodyX = lerp(bodyX, 0.34, shove);
      shieldShoulderX = lerp(shieldShoulderX, -0.72, wind);
      shieldShoulderX = lerp(shieldShoulderX, -1.52, shove);
      shieldShoulderZ = lerp(shieldShoulderZ, -0.06, shove);
      shieldForearmX = lerp(shieldForearmX, -1.25, wind);
      shieldForearmX = lerp(shieldForearmX, -0.32, shove);
      shieldTiltX += 0.34 * shove - 0.12 * wind;
      headX = lerp(headX, 0.16, shove);
      headY *= 0.25;
      earRx += 0.32 * wind - 0.4 * shove;
      tailWag = lerp(tailWag, 0.55, shove);
      legSwing = Math.max(legSwing, 0.45 * shove);
      glow = Math.max(glow, 0.35 * wind);
    }

    // ---------- 剑斗受击轻踉跄（掉 1 心，不倒地）
    if (this.flinchTimer > 0) {
      const f = Math.sin((1 - this.flinchTimer) * Math.PI) * this.flinchTimer;
      rigZ -= 0.12 * f;
      bodyX -= 0.26 * f;
      headX -= 0.2 * f;
      earRx -= 0.3 * f;
      shieldShoulderX -= 0.25 * f;
      bladeShoulderX += 0.2 * f;
    }

    // ---------- 格挡成功的小后坐
    if (this.blockPulse > 0) {
      const pb = this.blockPulse;
      rigZ -= Math.sin((1 - pb) * Math.PI) * 0.08 * pb;
      shieldTiltX += Math.sin((1 - pb) * Math.PI) * 0.14 * pb;
      earRx -= pb * 0.2;
    }

    // ---------- 受击倒地
    if (this.hitTimer > 0) {
      const hk = 1 - this.hitTimer; // 0 → 1
      const fall = easeOutCubic(clamp01(hk / 0.42));
      const bounce = hk < 0.42 ? Math.sin((hk / 0.42) * Math.PI) * 0.14 : 0;
      rigRotX = -0.8 * fall;
      rigZ = -0.15 * easeOutQuad(fall);
      rigY = bounce + 0.03 * fall;
      bodyX = lerp(0.05, -0.25, fall);
      bladeShoulderX = lerp(bladeShoulderX, -2.35, fall);
      bladeShoulderZ = lerp(bladeShoulderZ, 0.65, fall);
      bladeForearmX = lerp(bladeForearmX, -0.15, fall);
      bladeWristX = lerp(bladeWristX, -0.7, fall);
      shieldShoulderX = lerp(shieldShoulderX, -1.95, fall);
      shieldShoulderZ = lerp(shieldShoulderZ, -0.55, fall);
      shieldForearmX = lerp(shieldForearmX, -0.25, fall);
      shieldTiltX = 0;
      headX = lerp(headX, -0.4, fall);
      earRx = lerp(earRx, -0.85, fall);
      earLz = lerp(earLz, -0.95, fall);
      earRz = lerp(earRz, 0.95, fall);
      tailWag = 0;
      tailLift = lerp(tailLift, 0.2, fall);
      legSwing = 0;
      this.legL.rotation.x = lerp(0.05, 0.7, fall);
      this.legR.rotation.x = lerp(0.05, 0.45, fall);
    } else {
      this.legL.rotation.x = 0.03 - legSwing * 0.8;
      this.legR.rotation.x = -0.03 + legSwing;
    }

    // ---------- 胜利欢呼
    if (this.victoryTimer > 0) {
      const vk = 1 - this.victoryTimer; // 0 → 1
      const hop = Math.abs(Math.sin(vk * Math.PI * 2.6)) * 0.3 * Math.pow(1 - vk, 0.4);
      rigY += hop;
      const raise = smoothstep(0, 0.12, vk) * (1 - smoothstep(0.86, 1, vk));
      bodyX = lerp(bodyX, -0.12 + Math.sin(vk * 20) * 0.02, raise);
      bladeShoulderX = lerp(bladeShoulderX, -2.45, raise);
      bladeShoulderZ = lerp(bladeShoulderZ, 0.55, raise);
      bladeForearmX = lerp(bladeForearmX, -0.25, raise);
      bladeWristX = lerp(bladeWristX, -0.5, raise);
      shieldShoulderX = lerp(shieldShoulderX, -2.2, raise);
      shieldShoulderZ = lerp(shieldShoulderZ, -0.5, raise);
      shieldForearmX = lerp(shieldForearmX, -0.45, raise);
      shieldTiltX = lerp(shieldTiltX, -0.2, raise);
      headX = lerp(headX, -0.18 + Math.sin(vk * 22) * 0.03, raise);
      earRx -= Math.abs(hop) * 0.8;
      tailWag = Math.sin(t * 24) * 0.55;
      bodyZ = Math.sin(vk * 19) * 0.06;
      scarfSway = -0.3 + Math.sin(vk * 16) * 0.25;
    }

    // ---------- 落地与晃动
    if (this.hitTimer > 0) {
      // 已经单独设置过腿部，保持倒地姿势
    }

    // ---------- 应用到骨架
    this.rig.position.set(0, rigY, rigZ);
    this.rig.rotation.x = rigRotX;
    this.hip.position.y = hipY;
    this.body.rotation.set(bodyX, bodyY, bodyZ);

    this.head.rotation.set(headX, headY, headZ);
    this.earL.rotation.set(earRx, 0, earLz);
    this.earR.rotation.set(earRx, 0, earRz);

    this.tail.rotation.set(tailLift, tailWag * 0.45, tailWag);
    this.tailMid.rotation.x = tailMidCurl;

    this.shoulderShield.rotation.set(shieldShoulderX, shieldShoulderY, shieldShoulderZ);
    this.forearmShield.rotation.x = shieldForearmX;
    // 让盾面尽量保持朝前（抵消手臂累计俯仰）
    this.shield.rotation.set(-(shieldShoulderX + shieldForearmX) + shieldTiltX, -0.06, shieldTiltZ);

    this.shoulderBlade.rotation.set(bladeShoulderX, bladeShoulderY, bladeShoulderZ);
    this.forearmBlade.rotation.x = bladeForearmX;
    this.wristBlade.rotation.x = bladeWristX;

    void scarfSway;

    // 发光反馈
    const shieldGlowColor = new THREE.Color(PALETTE.fxCyan).lerp(new THREE.Color(PALETTE.fxGold), this.blockPulse);
    (this.shieldGlow.material as THREE.SpriteMaterial).color.copy(shieldGlowColor);
    (this.shieldGlow.material as THREE.SpriteMaterial).opacity = 0.03 + bb * (0.08 + 0.03 * Math.sin(t * 8)) + this.blockPulse * 0.1;
    (this.shieldGlow.material as THREE.SpriteMaterial).rotation = t * 0.6;
    this.shieldGlow.scale.setScalar(0.54 + bb * 0.05 + this.blockPulse * 0.07);

    (this.daggerGlow.material as THREE.SpriteMaterial).opacity = 0.1 + glow * 0.85 + this.victoryTimer * 0.2;
    this.daggerGlow.scale.setScalar(0.45 + glow * 0.55);
    this.bladeMat.emissiveIntensity = 0.08 + glow * 1.8;

    // 确保使用过的时间参数（避免未使用告警）
    void easeOutCubic;
  }

  /** 盾牌中心的世界坐标（用于格挡火花与破防特效定位）。 */
  getShieldWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.group.updateMatrixWorld(true);
    return this.shield.getWorldPosition(out);
  }

  private applyPose(_a: number, _b: number, _c: number, _d: number, _e: number, _f: number, _g: number): void {
    this.rig.position.set(0, 0, 0);
    this.body.rotation.set(REST.bodyX, 0, 0);
    this.shoulderShield.rotation.set(REST.shieldShoulderX, 0, REST.shieldShoulderZ);
    this.forearmShield.rotation.x = REST.shieldForearmX;
    this.shield.rotation.set(-(REST.shieldShoulderX + REST.shieldForearmX) + 0.08, -0.06, -0.05);
    this.shoulderBlade.rotation.set(REST.bladeShoulderX, 0, REST.bladeShoulderZ);
    this.forearmBlade.rotation.x = REST.bladeForearmX;
    this.wristBlade.rotation.x = REST.bladeWristX;
    this.earL.rotation.set(-0.06, 0, -0.3);
    this.earR.rotation.set(-0.06, 0, 0.3);
  }
}
