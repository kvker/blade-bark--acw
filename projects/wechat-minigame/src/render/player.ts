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
  shoulderLx: -0.42,
  shoulderLz: 0.34,
  forearmLx: -1.02,
  shoulderRx: -0.22,
  shoulderRz: -0.24,
  forearmRx: -0.72,
  wristRx: -1.95,
};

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
  private readonly shoulderL = new THREE.Group();
  private readonly forearmL = new THREE.Group();
  private readonly shield = new THREE.Group();
  private readonly shoulderR = new THREE.Group();
  private readonly forearmR = new THREE.Group();
  private readonly wristR = new THREE.Group();
  private readonly scarfJoints: THREE.Group[] = [];

  private readonly shieldGlow: THREE.Sprite;
  private readonly daggerGlow: THREE.Sprite;
  private readonly bladeMat: THREE.MeshStandardMaterial;

  private time = 0;
  private blockBlend = 0;
  private blockPulse = 0;
  private hitTimer = 0;
  private victoryTimer = 0;

  constructor() {
    this.group.position.set(0, 0, LAYOUT.playerZ);
    this.group.rotation.y = Math.PI;
    this.group.add(this.rig);

    // 接地阴影
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 1.05),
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

    // ---------------- 腿
    const furMat = flat(PALETTE.fur, { roughness: 0.9 });
    const furLightMat = flat(PALETTE.furLight, { roughness: 0.9 });
    const furDarkMat = flat(PALETTE.furDark, { roughness: 0.92 });
    const tunicMat = flat(PALETTE.tunic, { roughness: 0.85, side: THREE.DoubleSide });
    const leatherMat = flat(PALETTE.leather, { roughness: 0.8 });
    const leatherLightMat = flat(PALETTE.leatherLight, { roughness: 0.8 });
    const brassMat = metal(PALETTE.brass, { roughness: 0.32, metalness: 0.75 });
    const steelMat = metal(PALETTE.steel, { roughness: 0.25, metalness: 0.9, emissive: PALETTE.fxAmber, emissiveIntensity: 0.08 });
    const scarfMat = flat(PALETTE.scarf, { roughness: 0.9, side: THREE.DoubleSide });
    const scarfDarkMat = flat(PALETTE.scarfDark, { roughness: 0.9, side: THREE.DoubleSide });
    const woodMat = flat(PALETTE.shieldWood, { roughness: 0.85 });
    const woodDarkMat = flat(PALETTE.shieldWoodDark, { roughness: 0.9 });
    this.bladeMat = steelMat;

    const legGeo = new THREE.CapsuleGeometry(0.072, 0.2, 3, 6);
    const pawGeo = new THREE.SphereGeometry(0.105, 6, 4);
    for (const [side, leg] of [
      [1, this.legL],
      [-1, this.legR],
    ] as const) {
      leg.position.set(side * 0.135, 0.03, 0);
      addMesh(leg, legGeo, furMat, 0, -0.17, 0);
      const paw = addMesh(leg, pawGeo, furLightMat, 0, -0.34, 0.055);
      paw.scale.set(1, 0.62, 1.35);
      this.hip.add(leg);
    }

    // ---------------- 躯干
    this.hip.add(this.body);
    this.body.position.set(0, 0.08, 0);

    const torso = addMesh(this.body, new THREE.CapsuleGeometry(0.225, 0.2, 4, 8), furMat, 0, 0.27, 0);
    torso.scale.set(1.02, 1, 0.9);

    // 小短袍 / 束腰外衣
    const tunic = addMesh(
      this.body,
      new THREE.CylinderGeometry(0.236, 0.268, 0.33, 9, 1, true),
      tunicMat,
      0,
      0.215,
      0,
    );
    tunic.scale.set(1.02, 1, 0.92);

    // 腰带
    const belt = addMesh(this.body, new THREE.TorusGeometry(0.238, 0.032, 5, 12), leatherMat, 0, 0.12, 0);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.02, 0.92, 1);

    // 背上的小挎包
    const satchel = addGroup(this.body, 0.105, 0.235, -0.225);
    satchel.rotation.set(0.12, -0.18, 0.08);
    const bag = addMesh(satchel, new THREE.BoxGeometry(0.21, 0.18, 0.095), leatherMat, 0, 0, 0);
    bag.scale.set(1, 1, 1);
    const flap = addMesh(satchel, new THREE.BoxGeometry(0.215, 0.09, 0.04), leatherLightMat, 0, 0.055, -0.06);
    flap.rotation.x = -0.18;
    addMesh(satchel, new THREE.SphereGeometry(0.026, 5, 4), brassMat, 0, 0.015, -0.085);

    // 围巾项圈
    const scarfRing = addMesh(this.body, new THREE.TorusGeometry(0.22, 0.058, 6, 12), scarfMat, 0, 0.5, 0.005);
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.scale.set(1, 0.95, 1);

    // 围巾飘带（朝镜头方向，三条关节链）
    for (const [offsetX, offsetY, length, mat, yaw, roll] of [
      [-0.06, 0.49, 0.2, scarfMat, 0.72, 0.42],
      [0.055, 0.495, 0.18, scarfDarkMat, 0.38, 0.18],
    ] as const) {
      let parent: THREE.Object3D = this.body;
      const root = addGroup(parent, offsetX, offsetY, -0.185);
      root.rotation.set(-1.18, yaw, roll);
      const segGeo = new THREE.BoxGeometry(0.088, length * 1.35, 0.03);
      for (let i = 0; i < 3; i++) {
        const joint = addGroup(parent === this.body ? root : parent, 0, i === 0 ? 0 : length * 0.82, 0);
        addMesh(joint, segGeo, mat, 0, length * 0.5, 0);
        this.scarfJoints.push(joint);
        parent = joint;
      }
    }

    // ---------------- 头部
    this.head.position.set(0, 0.55, 0.045);
    this.body.add(this.head);

    const skull = addMesh(this.head, new THREE.SphereGeometry(0.285, 8, 6), furMat, 0, 0.2, 0);
    skull.scale.set(1.04, 0.94, 0.97);
    const muzzle = addMesh(this.head, new THREE.SphereGeometry(0.135, 7, 5), furLightMat, 0, 0.125, 0.235);
    muzzle.scale.set(1.05, 0.8, 1.05);
    addMesh(this.head, new THREE.SphereGeometry(0.052, 6, 4), flat(PALETTE.dogNose, { roughness: 0.5 }), 0, 0.16, 0.365);

    // 眼睛（背影通常看不到，侧转与菜单微摆时可见）
    const eyeMat = flat(PALETTE.dogEye, { roughness: 0.35 });
    for (const side of [1, -1]) {
      const eye = addMesh(this.head, new THREE.SphereGeometry(0.037, 6, 5), eyeMat, side * 0.112, 0.225, 0.243);
      eye.scale.set(0.85, 1.18, 0.6);
      addMesh(this.head, new THREE.SphereGeometry(0.013, 5, 4), flat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.4 }), side * 0.112 + 0.014, 0.245, 0.267);
      const brow = addMesh(this.head, new THREE.BoxGeometry(0.09, 0.028, 0.03), furDarkMat, side * 0.112, 0.298, 0.243);
      brow.rotation.z = side * -0.18;
      // 腮帮绒毛
      const cheek = addMesh(this.head, new THREE.SphereGeometry(0.1, 6, 5), furLightMat, side * 0.205, 0.115, 0.09);
      cheek.scale.set(0.85, 0.82, 0.8);
    }

    // 头顶呆毛
    const tuftMat = furLightMat;
    for (const [tx, ty, tz, rz, h] of [
      [-0.055, 0.47, 0.04, 0.35, 0.15],
      [0.0, 0.49, 0.01, 0.0, 0.17],
      [0.062, 0.47, 0.03, -0.38, 0.14],
    ] as const) {
      const tuft = addMesh(this.head, new THREE.ConeGeometry(0.052, h, 4), tuftMat, tx, ty, tz);
      tuft.rotation.z = rz;
      tuft.rotation.x = -0.2;
    }

    // 耳朵（可摆动）
    const earGeo = new THREE.CapsuleGeometry(0.078, 0.21, 3, 6);
    for (const [side, ear] of [
      [1, this.earL],
      [-1, this.earR],
    ] as const) {
      ear.position.set(side * 0.195, 0.415, -0.025);
      const earMesh = addMesh(ear, earGeo, furDarkMat, 0, -0.165, 0);
      earMesh.scale.set(0.82, 1, 0.5);
      const earTip = addMesh(ear, new THREE.SphereGeometry(0.06, 6, 4), flat(0x8a5532, { roughness: 0.92 }), 0, -0.355, 0);
      earTip.scale.set(0.8, 0.75, 0.48);
      this.head.add(ear);
    }

    // ---------------- 尾巴
    this.tail.position.set(0, 0.12, -0.205);
    this.tail.rotation.set(-0.55, 0, 0);
    this.body.add(this.tail);
    addMesh(this.tail, new THREE.CapsuleGeometry(0.062, 0.14, 3, 6), furMat, 0, 0.105, 0);
    this.tailMid.position.set(0, 0.21, 0);
    this.tailMid.rotation.x = 1.05;
    this.tail.add(this.tailMid);
    addMesh(this.tailMid, new THREE.CapsuleGeometry(0.058, 0.11, 3, 6), furMat, 0, 0.08, 0);
    const tailTip = addMesh(this.tailMid, new THREE.SphereGeometry(0.092, 6, 5), furLightMat, 0, 0.195, 0);
    tailTip.scale.set(1, 1.05, 1);

    // ---------------- 盾牌臂（本地 +X，对应屏幕左侧）
    this.shoulderL.position.set(0.26, 0.44, 0.02);
    this.body.add(this.shoulderL);
    addMesh(this.shoulderL, new THREE.CapsuleGeometry(0.066, 0.13, 3, 6), furMat, 0, -0.095, 0);
    addMesh(this.shoulderL, new THREE.SphereGeometry(0.088, 6, 5), tunicMat, 0, 0.0, 0);

    this.forearmL.position.set(0, -0.19, 0);
    this.shoulderL.add(this.forearmL);
    addMesh(this.forearmL, new THREE.CapsuleGeometry(0.058, 0.11, 3, 6), furMat, 0, -0.075, 0);
    addMesh(this.forearmL, new THREE.SphereGeometry(0.072, 6, 5), furLightMat, 0, -0.165, 0);

    this.shield.position.set(0, -0.17, 0.075);
    this.forearmL.add(this.shield);
    const shieldBody = addMesh(this.shield, new THREE.CylinderGeometry(0.335, 0.335, 0.055, 14, 1), woodMat, 0, 0, 0);
    shieldBody.rotation.x = Math.PI / 2;
    // 背面木板缝
    for (const px of [-0.16, 0, 0.16]) {
      addMesh(this.shield, new THREE.BoxGeometry(0.018, 0.6, 0.012), woodDarkMat, px, 0, -0.031);
    }
    // 金属十字包边与中心盾牌钉（背面）
    addMesh(this.shield, new THREE.BoxGeometry(0.6, 0.06, 0.022), metal(PALETTE.steelShade, { roughness: 0.45, metalness: 0.7 }), 0, 0, -0.036);
    addMesh(this.shield, new THREE.BoxGeometry(0.06, 0.6, 0.022), metal(PALETTE.steelShade, { roughness: 0.45, metalness: 0.7 }), 0, 0, -0.038);
    const boss = addMesh(this.shield, new THREE.CylinderGeometry(0.105, 0.105, 0.055, 8), brassMat, 0, 0, -0.055);
    boss.rotation.x = Math.PI / 2;
    // 正面装饰
    const frontBoss = addMesh(this.shield, new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8), brassMat, 0, 0, 0.05);
    frontBoss.rotation.x = Math.PI / 2;
    const rimGeo = new THREE.TorusGeometry(0.335, 0.043, 6, 16);
    for (const zz of [0.02, -0.02]) {
      addMesh(this.shield, rimGeo, brassMat, 0, 0, zz);
    }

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
    this.shieldGlow.position.set(0, 0, -0.09);
    this.shieldGlow.scale.setScalar(1.25);
    this.shieldGlow.renderOrder = 15;
    this.shield.add(this.shieldGlow);

    // ---------------- 匕首臂（本地 -X，对应屏幕右侧）
    this.shoulderR.position.set(-0.26, 0.44, 0.02);
    this.body.add(this.shoulderR);
    addMesh(this.shoulderR, new THREE.CapsuleGeometry(0.064, 0.12, 3, 6), furMat, 0, -0.09, 0);
    const pauldron = addMesh(this.shoulderR, new THREE.SphereGeometry(0.092, 6, 5), tunicMat, 0, 0.0, 0);
    pauldron.scale.set(1.05, 0.9, 1.05);

    this.forearmR.position.set(0, -0.18, 0);
    this.shoulderR.add(this.forearmR);
    addMesh(this.forearmR, new THREE.CapsuleGeometry(0.055, 0.1, 3, 6), furMat, 0, -0.07, 0);
    addMesh(this.forearmR, new THREE.SphereGeometry(0.068, 6, 5), furLightMat, 0, -0.15, 0);

    this.wristR.position.set(0, -0.155, 0);
    this.forearmR.add(this.wristR);

    addMesh(this.wristR, new THREE.CylinderGeometry(0.027, 0.031, 0.13, 6), leatherMat, 0, 0, 0);
    addMesh(this.wristR, new THREE.BoxGeometry(0.17, 0.036, 0.052), brassMat, 0, -0.06, 0);
    addMesh(this.wristR, new THREE.SphereGeometry(0.04, 6, 5), brassMat, 0, 0.08, 0);
    const blade = addMesh(this.wristR, new THREE.CylinderGeometry(0.0, 0.052, 0.46, 4, 1), steelMat, 0, -0.3, 0);
    blade.rotation.y = Math.PI / 4;
    blade.rotation.z = Math.PI;
    blade.scale.set(0.66, 1, 1.35);
    // 刀脊
    const spine = addMesh(this.wristR, new THREE.BoxGeometry(0.022, 0.3, 0.045), brassMat, 0, -0.22, 0);
    spine.rotation.y = Math.PI / 4;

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
    this.daggerGlow.position.set(0, -0.5, 0);
    this.daggerGlow.scale.setScalar(0.55);
    this.daggerGlow.renderOrder = 16;
    this.wristR.add(this.daggerGlow);

    enableShadows(this.rig);
    this.applyPose(0, 0, 0, 0, 0, 0, 0);
  }

  onEvent(ev: EngineEvent): void {
    switch (ev.type) {
      case 'round_start':
        this.blockPulse = 0;
        this.hitTimer = 0;
        this.victoryTimer = 0;
        this.blockBlend = 0;
        break;
      case 'block_success':
        this.blockPulse = 1;
        break;
      case 'player_hit':
        this.hitTimer = 1;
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
    this.victoryTimer = 0;
    this.blockBlend = 0;
  }

  update(dt: number, snapshot: GameSnapshot, _rawTime: number): void {
    this.time += dt;
    const t = this.time;
    this.blockPulse = Math.max(0, this.blockPulse - dt * 4.2);
    if (this.hitTimer > 0) this.hitTimer = Math.max(0, this.hitTimer - dt / 1.15);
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

    let shoulderLx = REST.shoulderLx + Math.sin(t * 2.2 + 0.5) * 0.018;
    let shoulderLy = 0;
    let shoulderLz = REST.shoulderLz;
    let forearmLx = REST.forearmLx + Math.sin(t * 2.2 + 0.9) * 0.02;
    let shieldTiltX = 0.08;
    let shieldTiltZ = 0.05;

    let shoulderRx = REST.shoulderRx + Math.sin(t * 2.2 + 0.2) * 0.02;
    let shoulderRy = 0;
    let shoulderRz = REST.shoulderRz;
    let forearmRx = REST.forearmRx + Math.sin(t * 2.2 + 0.6) * 0.02;
    let wristRx = REST.wristRx + Math.sin(t * 2.2 + 0.8) * 0.04;

    // 举盾目标
    hipY = lerp(hipY, REST.hipY - 0.085, bb);
    bodyX = lerp(bodyX, 0.16, bb);
    bodyZ = lerp(bodyZ, 0, bb);
    shoulderLx = lerp(shoulderLx, -1.28, bb);
    shoulderLy = lerp(shoulderLy, -0.12, bb);
    shoulderLz = lerp(shoulderLz, 0.02, bb);
    forearmLx = lerp(forearmLx, -0.78, bb);
    shieldTiltX = lerp(shieldTiltX, -0.12, bb);
    shieldTiltZ = lerp(shieldTiltZ, 0.03, bb);
    headX = lerp(headX, 0.1, bb);
    shoulderRx = lerp(shoulderRx, 0.12, bb);
    shoulderRz = lerp(shoulderRz, -0.38, bb);
    forearmRx = lerp(forearmRx, -1.05, bb);
    wristRx = lerp(wristRx, -1.35, bb);

    // 耳朵、尾巴默认值
    let earLz = 0.36 + Math.sin(t * 2.6) * 0.04;
    let earRz = -0.36 - Math.sin(t * 2.6 + 0.4) * 0.04;
    let earRx = 0.08;
    let earRzPitch = 0.08;
    let tailWag = Math.sin(t * 6.5) * 0.26 + Math.sin(t * 1.3) * 0.08;
    let tailLift = -0.55 + Math.sin(t * 2.4) * 0.05;
    let tailMidCurl = 1.05 + Math.sin(t * 3.1) * 0.06;
    let scarfSway = 0;
    let legSwing = 0;

    // 举盾时耳朵略后压
    earRx += bb * 0.22;
    earLz -= bb * 0.1;
    earRz += bb * 0.1;

    // ---------- 刺击动作（覆盖上身与位移）
    let glow = 0.1;
    if (th) {
      const k = th.elapsed;
      const startup = th.startup;
      const activeEnd = th.activeEnd;
      const total = th.total;
      // 出刀前摇收臂 → 极快前刺 → 收招
      const S = [
        [0, REST.shoulderRx],
        [startup * 0.92, 0.6],
        [startup + 0.055, -1.34],
        [activeEnd, -1.36],
        [activeEnd + (total - activeEnd) * 0.45, -1.1],
        [total, REST.shoulderRx],
      ] as const;
      const F = [
        [0, REST.forearmRx],
        [startup * 0.92, -1.42],
        [startup + 0.055, -0.04],
        [activeEnd, -0.04],
        [activeEnd + (total - activeEnd) * 0.45, -0.45],
        [total, REST.forearmRx],
      ] as const;
      const W = [
        [0, REST.wristRx],
        [startup * 0.92, -1.1],
        [startup + 0.055, 0.12],
        [activeEnd, 0.12],
        [activeEnd + (total - activeEnd) * 0.45, -0.8],
        [total, REST.wristRx],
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
        [0, shoulderLx],
        [startup * 0.92, shoulderLx + 0.25],
        [startup + 0.07, -0.08],
        [activeEnd, -0.12],
        [total, shoulderLx],
      ] as const;

      shoulderRx = sampleKeys(S, k);
      shoulderRz = sampleKeys(
        [
          [0, shoulderRz],
          [startup * 0.92, -0.36],
          [startup + 0.055, -0.02],
          [activeEnd, -0.02],
          [total, REST.shoulderRz],
        ] as const,
        k,
      );
      forearmRx = sampleKeys(F, k);
      wristRx = sampleKeys(W, k);
      rigZ = sampleKeys(L, k);
      bodyX = sampleKeys(B, k);
      shoulderLx = sampleKeys(SL, k);
      shoulderLz = lerp(shoulderLz, 0.5, smoothstep(0, startup * 0.9, k) * (1 - smoothstep(activeEnd, total, k)));
      forearmLx = lerp(forearmLx, -0.8, 0.4);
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

    // ---------- 格挡成功的小后坐
    if (this.blockPulse > 0) {
      const pb = this.blockPulse;
      rigZ -= Math.sin((1 - pb) * Math.PI) * 0.08 * pb;
      shieldTiltX += Math.sin((1 - pb) * Math.PI) * 0.14 * pb;
      earRzPitch += pb * 0.2;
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
      shoulderRx = lerp(shoulderRx, -2.35, fall);
      shoulderRz = lerp(shoulderRz, -0.65, fall);
      forearmRx = lerp(forearmRx, -0.15, fall);
      wristRx = lerp(wristRx, -0.7, fall);
      shoulderLx = lerp(shoulderLx, -1.95, fall);
      shoulderLz = lerp(shoulderLz, 0.55, fall);
      forearmLx = lerp(forearmLx, -0.25, fall);
      shieldTiltX = 0;
      headX = lerp(headX, -0.4, fall);
      earRx = lerp(earRx, -0.6, fall);
      earLz = lerp(earLz, 1.0, fall);
      earRz = lerp(earRz, -1.0, fall);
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
      shoulderRx = lerp(shoulderRx, -2.45, raise);
      shoulderRz = lerp(shoulderRz, -0.55, raise);
      forearmRx = lerp(forearmRx, -0.25, raise);
      wristRx = lerp(wristRx, -0.5, raise);
      shoulderLx = lerp(shoulderLx, -2.2, raise);
      shoulderLz = lerp(shoulderLz, 0.5, raise);
      forearmLx = lerp(forearmLx, -0.45, raise);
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
    this.earR.rotation.set(earRx + earRzPitch - 0.08, 0, earRz);

    this.tail.rotation.set(tailLift, tailWag * 0.45, tailWag);
    this.tailMid.rotation.x = tailMidCurl;

    this.shoulderL.rotation.set(shoulderLx, shoulderLy, shoulderLz);
    this.forearmL.rotation.x = forearmLx;
    // 让盾面尽量保持朝前（抵消手臂累计俯仰）
    this.shield.rotation.set(-(shoulderLx + forearmLx) + shieldTiltX, 0.06, shieldTiltZ);

    this.shoulderR.rotation.set(shoulderRx, shoulderRy, shoulderRz);
    this.forearmR.rotation.x = forearmRx;
    this.wristR.rotation.x = wristRx;

    // 围巾飘带：基础摆动 + 刺击前冲后的上扬
    for (let i = 0; i < this.scarfJoints.length; i++) {
      const j = this.scarfJoints[i];
      const phase = t * 3.4 + i * 0.85;
      j.rotation.x = (i % 3 === 0 ? 0.14 : 0.2) + Math.sin(phase) * 0.08 + scarfSway * 0.45;
      j.rotation.z = Math.sin(phase * 0.7 + 1.1) * 0.16;
      j.rotation.y = Math.sin(phase * 0.55 + 0.4) * 0.12;
    }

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
    this.shoulderL.rotation.set(REST.shoulderLx, 0, REST.shoulderLz);
    this.forearmL.rotation.x = REST.forearmLx;
    this.shield.rotation.set(-(REST.shoulderLx + REST.forearmLx) + 0.08, 0.06, 0.05);
    this.shoulderR.rotation.set(REST.shoulderRx, 0, REST.shoulderRz);
    this.forearmR.rotation.x = REST.forearmRx;
    this.wristR.rotation.x = REST.wristRx;
    this.earL.rotation.set(0.08, 0, 0.36);
    this.earR.rotation.set(0.08, 0, -0.36);
  }
}
