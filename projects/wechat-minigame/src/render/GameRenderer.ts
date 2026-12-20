import * as THREE from 'three';
import { getViewport } from '../platform/env';
import type { EngineEvent, GameSnapshot } from '../../../game/src/game/types';
import { clamp01, damp, lerp, smoothstep } from './easing';
import { EnemyView } from './enemy';
import { Effects } from './effects';
import { LAYOUT } from './layout';
import { PALETTE } from './palette';
import { PlayerView } from './player';
import { createWorld, type WorldView } from './world';

export interface ScreenPoint {
  x: number;
  y: number;
}

/** 负责 three.js 渲染、镜头运动、震动/顿帧冲击感与特效调度。 */
export class GameRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly effects: Effects;
  readonly player: PlayerView;
  readonly enemy: EnemyView;

  private readonly world: WorldView;
  private readonly baseFov = 38;
  private readonly baseTarget = new THREE.Vector3(0, 1.02, -0.08);
  private readonly baseDir = new THREE.Vector3(0, 0.42, 0.907).normalize();
  private readonly camRight = new THREE.Vector3(1, 0, 0);
  private readonly camUp = new THREE.Vector3(0, 0.907, -0.42).normalize();

  private width = 1;
  private height = 1;
  private aspect = 1;
  private time = 0;
  private trauma = 0;
  private punch = 0;
  private menuBlend = 0;
  private resultBlend = 0;
  private chargeAcc = 0;
  private lastSnapshot: GameSnapshot | null = null;

  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();

  constructor(canvas?: HTMLCanvasElement) {
    this.camera = new THREE.PerspectiveCamera(this.baseFov, 1, 0.1, 120);

    // 小游戏：传入 wx.createCanvas() 得到的屏幕主画布；不传时回退 three 默认 canvas（浏览器调试）。
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    const domCanvas = this.renderer.domElement;
    if (
      typeof document !== 'undefined' &&
      document.body &&
      typeof document.body.appendChild === 'function' &&
      !domCanvas.parentNode &&
      !(globalThis as any).__wxMiniGame
    ) {
      document.body.appendChild(domCanvas);
    }
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.effects = new Effects(this.scene, this.camera);
    this.player = new PlayerView();
    this.enemy = new EnemyView(() => {
      const p = new THREE.Vector3(0, 1.15, LAYOUT.enemyZ);
      this.effects.spawnVanishBurst(p, PALETTE.fxViolet);
      this.effects.spawnBats(p, 18);
      this.addTrauma(0.18);
    });
    this.scene.add(this.player.group, this.enemy.group);
    this.world = createWorld(this.scene, this.effects);

    void this.camRight;
    this.resize();
  }

  // ------------------------------------------------------------ 视口与镜头

  resize(): void {
    // 小游戏无 window：统一从平台适配层读取窗口宽高与像素比
    const vp = getViewport();
    const w = Math.max(1, vp.width || 1);
    const h = Math.max(1, vp.height || 1);
    this.width = w;
    this.height = h;
    this.aspect = w / h;

    // 小游戏 GPU 预算：按屏幕像素面积封顶（与主项目同思路），真机 3x 屏可到 ~2.5 倍，避免 1.5 倍在手机上发糊
    const areaCap = Math.sqrt(2_800_000 / Math.max(1, w * h));
    const dpr = Math.max(1, Math.min(vp.dpr || 1, 2.5, areaCap));
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);

    this.camera.aspect = this.aspect;
    // 竖屏保证角色横向不被裁切；横屏使用固定纵向取景
    const visibleHeight = this.aspect >= 1.1 ? 5.3 : Math.max(5.45, 2.95 / this.aspect);
    const dist = visibleHeight / (2 * Math.tan(THREE.MathUtils.degToRad(this.baseFov) / 2));
    this.camera.userData.baseDist = dist;
    this.updateCamera(0, true);
    this.effects.setProjection(this.renderer.domElement.height, this.camera.projectionMatrix.elements[5]);
  }

  private updateCamera(dt: number, force = false): void {
    const snap = this.lastSnapshot;
    const phase = snap?.phase ?? 'menu';
    this.menuBlend = damp(this.menuBlend, phase === 'menu' || phase === 'countdown' ? 1 : 0, 2.4, dt);
    this.resultBlend = damp(this.resultBlend, phase === 'result' ? 1 : 0, 2.8, dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.75);
    this.punch = Math.max(0, this.punch - dt * 5.2);

    const shake = this.trauma * this.trauma;
    const baseDist = (this.camera.userData.baseDist as number) || 8.5;
    const t = this.time;

    // 菜单/倒计时：镜头略低、缓慢横移；对局：稳定居中；结算：轻微推近
    const dist = baseDist * (0.9 + 0.1 * this.menuBlend - 0.045 * this.resultBlend - 0.03 * this.punch);
    const target = this.tmpA.set(
      this.baseTarget.x + Math.sin(t * 0.31) * 0.42 * this.menuBlend,
      this.baseTarget.y + 0.12 * this.menuBlend + 0.02 * Math.sin(t * 0.5) + 0.05 * this.resultBlend,
      this.baseTarget.z,
    );
    const dir = this.tmpB.copy(this.baseDir);
    dir.y += 0.07 * this.menuBlend;

    // 镜头震动：高频伪随机偏移
    const sx = Math.sin(t * 73.1) * 0.6 + Math.sin(t * 41.7 + 1.3) * 0.4;
    const sy = Math.sin(t * 67.3 + 0.8) * 0.6 + Math.sin(t * 37.9 + 2.1) * 0.4;
    const roll = Math.sin(t * 51.1 + 0.4) * 0.55 + Math.sin(t * 31.3) * 0.45;

    this.camera.position
      .copy(target)
      .addScaledVector(dir.normalize(), dist)
      .addScaledVector(this.camRight, sx * 0.085 * shake + Math.sin(t * 0.37) * 0.05 * this.menuBlend)
      .addScaledVector(this.camUp, sy * 0.07 * shake + Math.sin(t * 0.52) * 0.025);

    const look = target.clone();
    look.x += sx * 0.025 * shake;
    look.y += sy * 0.02 * shake;
    this.camera.lookAt(look);
    this.camera.rotation.z += roll * 0.02 * shake + Math.sin(t * 0.24) * 0.006 * this.menuBlend;

    const fov = this.baseFov - this.punch * 1.9;
    if (force || Math.abs(this.camera.fov - fov) > 0.001) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.updateMatrixWorld();
  }

  addTrauma(amount: number): void {
    this.trauma = clamp01(this.trauma + amount);
  }

  addPunch(amount: number): void {
    this.punch = clamp01(Math.max(this.punch, amount));
  }

  /** 世界坐标 → 屏幕百分比（用于飘字定位）。 */
  project(world: THREE.Vector3): ScreenPoint {
    const v = world.clone().project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * 100, y: (-v.y * 0.5 + 0.5) * 100 };
  }

  resetRound(): void {
    this.effects.clear();
    this.player.resetPose();
    this.enemy.reset();
    this.trauma = 0;
    this.punch = 0;
    this.chargeAcc = 0;
    this.resultBlend = 0;
    this.lastSnapshot = null;
  }

  // ------------------------------------------------------------ 事件 → 特效

  handleEvent(ev: EngineEvent, snapshot: GameSnapshot): void {
    this.player.onEvent(ev);
    this.enemy.onEvent(ev);
    switch (ev.type) {
      case 'round_start':
        this.effects.clear();
        break;
      case 'player_thrust_start': {
        // 起步瞬间的一小团尘雾，增强爆发感
        this.effects.spawnSmoke(new THREE.Vector3(0, 0.12, LAYOUT.playerZ - 0.3), {
          count: 3,
          colors: [0x7c89b8, 0x9aa7d6],
          radius: 0.15,
          speed: 0.7,
          alpha: 0.2,
          sizeMin: 0.2,
          sizeMax: 0.4,
          lifeMin: 0.25,
          lifeMax: 0.5,
        });
        break;
      }
      case 'player_thrust_swing': {
        if (!ev.counter) {
          // 刺空：一道朝上的暖色突刺光带
          this.effects.spawnStreak({
            from: new THREE.Vector3(0.22, 0.86, LAYOUT.playerZ - 0.35),
            to: new THREE.Vector3(0.02, 1.12, LAYOUT.clashZ - 0.25),
            color: PALETTE.fxGold,
            width: 0.22,
            duration: 0.17,
            opacity: 0.9,
          });
          this.effects.spawnSlash({
            position: new THREE.Vector3(0.04, 1.02, LAYOUT.clashZ - 0.1),
            color: PALETTE.fxAmber,
            size: 0.55,
            rotation: -0.5,
            sweep: 0.9,
            duration: 0.2,
            opacity: 0.75,
          });
          this.addPunch(0.12);
        }
        break;
      }
      case 'block_success': {
        const contact = this.player.getShieldWorldPosition(this.tmpB.clone());
        contact.x += 0.12;
        contact.y += 0.08;
        contact.z -= 0.12;
        this.effects.blockImpact(contact, true);
        this.addTrauma(0.26);
        this.addPunch(0.62);
        break;
      }
      case 'counter_success': {
        const pos = new THREE.Vector3(0.0, 1.18, LAYOUT.enemyZ + 0.12);
        this.effects.counterImpact(pos, 1);
        this.effects.spawnStreak({
          from: new THREE.Vector3(0.26, 0.9, LAYOUT.playerZ - 0.45),
          to: new THREE.Vector3(0.02, 1.28, LAYOUT.enemyZ + 0.2),
          color: PALETTE.fxGold,
          width: 0.45,
          duration: 0.22,
          opacity: 1,
        });
        this.addTrauma(0.3);
        this.addPunch(0.9);
        break;
      }
      case 'player_hit': {
        const pos = new THREE.Vector3();
        if (ev.reason === 'shield_broken') {
          this.player.getShieldWorldPosition(pos);
          pos.z -= 0.15;
          pos.y += 0.1;
        } else if (ev.reason === 'impaled') {
          pos.set(0.05, 0.95, LAYOUT.playerZ - 0.22);
        } else {
          pos.set(0.05, 1.05, LAYOUT.playerZ - 0.15);
        }
        this.effects.hitImpact(pos, ev.reason);

        // 竖劈的猩红竖直刀光
        if (ev.reason !== 'impaled') {
          const center = new THREE.Vector3(0.02, 1.12, LAYOUT.playerZ - 0.38);
          this.effects.spawnSlash({
            position: center,
            color: PALETTE.fxCrimson,
            coreColor: PALETTE.fxWhite,
            size: 1.16,
            rotation: 0.32,
            sweep: -1.45,
            duration: 0.3,
            opacity: 0.9,
          });
          this.effects.spawnStreak({
            from: new THREE.Vector3(-0.3, 1.95, LAYOUT.playerZ - 0.5),
            to: new THREE.Vector3(0.25, 0.3, LAYOUT.playerZ - 0.25),
            color: PALETTE.fxCrimson,
            width: 0.34,
            duration: 0.26,
          });
          this.effects.spawnSmoke(new THREE.Vector3(0, 0.1, LAYOUT.playerZ - 0.2), {
            count: 7,
            colors: [0x6f5b8f, 0x57467a, 0x9a86c4],
            radius: 0.35,
            speed: 1.3,
            alpha: 0.32,
            sizeMin: 0.35,
            sizeMax: 0.75,
            lifeMin: 0.5,
            lifeMax: 1.0,
          });
        } else {
          // 刺击命中：一道水平贯穿光带
          this.effects.spawnStreak({
            from: new THREE.Vector3(-0.08, 1.0, LAYOUT.enemyZ + 0.45),
            to: new THREE.Vector3(0.05, 0.98, LAYOUT.playerZ - 0.2),
            color: PALETTE.fxCrimson,
            width: 0.26,
            duration: 0.24,
          });
        }
        this.addTrauma(0.62);
        this.addPunch(1);
        break;
      }
      case 'sword_parry': {
        // 剑斗化解：精准 = 金色拼刀火花 + 强顿帧；普通 = 盾面/刀面格挡冲击
        const contact =
          ev.grade === 'perfect'
            ? new THREE.Vector3(0.02, ev.attack === 'thrust' || ev.attack === 'sweepLeft' || ev.attack === 'sweepRight' ? 1.02 : 1.45, LAYOUT.clashZ - 0.18)
            : this.player.getShieldWorldPosition(this.tmpB.clone());
        this.effects.blockImpact(contact, ev.grade === 'perfect');
        this.effects.spawnSparks(contact, {
          count: ev.grade === 'perfect' ? 16 : 8,
          colors:
            ev.grade === 'perfect'
              ? [PALETTE.fxGold, PALETTE.fxAmber, PALETTE.fxWhite]
              : [PALETTE.fxCyan, PALETTE.fxWhite],
          speedMin: 0.6,
          speedMax: ev.grade === 'perfect' ? 3.4 : 2.0,
          gravity: -1.2,
          sizeMin: 0.05,
          sizeMax: ev.grade === 'perfect' ? 0.16 : 0.11,
          lifeMin: 0.2,
          lifeMax: ev.grade === 'perfect' ? 0.6 : 0.4,
          spreadX: 0.16,
          spreadZ: 0.12,
          upBias: 0.4,
        });
        if (ev.grade === 'perfect') {
          this.effects.spawnSparks(contact, {
            count: 12,
            colors: [PALETTE.fxCrimson, 0xffd7a0],
            speedMin: 0.8,
            speedMax: 2.6,
            gravity: -0.6,
            sizeMin: 0.05,
            sizeMax: 0.13,
            lifeMin: 0.2,
            lifeMax: 0.5,
            spreadX: 0.22,
            spreadZ: 0.16,
            upBias: 0.7,
          });
          this.addTrauma(0.34);
          this.addPunch(0.8);
        } else {
          this.addTrauma(0.18);
          this.addPunch(0.42);
        }
        break;
      }
      case 'enemy_staggered': {
        const pos = new THREE.Vector3(0, 1.2, LAYOUT.enemyZ + 0.15);
        this.effects.spawnVanishBurst(pos);
        this.addTrauma(0.14);
        break;
      }
      case 'sword_combo_hit': {
        const pos = new THREE.Vector3(0.0, 1.18, LAYOUT.enemyZ + 0.2);
        if (ev.kind === 'slash') {
          this.effects.spawnStreak({
            from: new THREE.Vector3(0.3, 0.95, LAYOUT.playerZ - 0.4),
            to: new THREE.Vector3(0.02, 1.26, LAYOUT.enemyZ + 0.25),
            color: PALETTE.fxGold,
            width: 0.34,
            duration: 0.18,
            opacity: 0.95,
          });
          this.effects.spawnSlash({
            position: pos,
            color: PALETTE.fxAmber,
            coreColor: PALETTE.fxWhite,
            size: 0.95,
            rotation: -0.6 + ev.hits * 0.5,
            sweep: 1.2,
            duration: 0.22,
            opacity: 0.9,
          });
        } else {
          this.effects.counterImpact(pos, 0.8);
        }
        this.effects.spawnSparks(pos, {
          count: 9,
          colors: [PALETTE.fxCrimson, PALETTE.fxAmber, PALETTE.fxWhite],
          speedMin: 0.6,
          speedMax: 2.4,
          gravity: -1.4,
          sizeMin: 0.05,
          sizeMax: 0.13,
          lifeMin: 0.2,
          lifeMax: 0.45,
          spreadX: 0.2,
          spreadZ: 0.15,
          upBias: 0.6,
        });
        this.addTrauma(0.2);
        this.addPunch(0.55);
        break;
      }
      case 'sword_damage': {
        const pos = new THREE.Vector3(0.05, 1.0, LAYOUT.playerZ - 0.2);
        this.effects.hitImpact(pos, ev.reason);
        this.effects.spawnSlash({
          position: new THREE.Vector3(0.02, 1.05, LAYOUT.playerZ - 0.35),
          color: PALETTE.fxCrimson,
          coreColor: PALETTE.fxWhite,
          size: 0.9,
          rotation: ev.attack === 'diagLeft' ? -0.7 : ev.attack === 'diagRight' ? 0.7 : ev.attack === 'sweepLeft' ? 1.2 : ev.attack === 'sweepRight' ? -1.2 : 0.25,
          sweep: ev.attack === 'sweepLeft' ? 1.4 : ev.attack === 'sweepRight' ? -1.4 : -1.2,
          duration: 0.26,
          opacity: 0.85,
        });
        this.addTrauma(0.5);
        this.addPunch(0.8);
        break;
      }
      case 'victory':
        this.addPunch(0.35);
        this.addTrauma(0.12);
        break;
      case 'defeat':
        this.addTrauma(0.25);
        break;
      default:
        break;
    }
    void snapshot;
  }

  // ------------------------------------------------------------ 每帧更新

  update(dt: number, snapshot: GameSnapshot): void {
    this.time += dt;
    this.lastSnapshot = snapshot;

    this.player.update(dt, snapshot, this.time);
    this.enemy.update(dt, snapshot, this.time);
    this.world.update(dt, this.time, snapshot);

    // 敌人蓄力时剑尖持续冒出血色火星
    if (snapshot.phase === 'playing' && snapshot.enemy.state === 'windup') {
      this.chargeAcc += dt;
      const heavy = snapshot.enemy.attack !== 'thrust';
      const interval = heavy ? 0.045 : 0.06;
      if (this.chargeAcc >= interval) {
        this.chargeAcc = 0;
        const tip = this.enemy.getBladeTip(new THREE.Vector3());
        const power = heavy ? 1.25 : 0.9;
        this.effects.spawnSparks(tip, {
          count: heavy ? 3 : 2,
          colors: [PALETTE.fxCrimson, PALETTE.fxAmber, 0xff9db0],
          speedMin: 0.3,
          speedMax: 1.3,
          gravity: -0.6,
          sizeMin: 0.05,
          sizeMax: 0.12,
          lifeMin: 0.25,
          lifeMax: 0.5,
          spreadX: 0.08,
          spreadZ: 0.08,
          upBias: 0.5,
        });
        void power;
      }
    } else {
      this.chargeAcc = 0;
    }

    // 先更新相机（震动/推镜），再更新粒子投影与渲染
    this.updateCamera(dt);
    this.effects.setProjection(this.renderer.domElement.height, this.camera.projectionMatrix.elements[5]);
    this.effects.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  /** 仅渲染（暂停时使用，保持画面但冻结逻辑动画）。 */
  renderOnly(): void {
    this.updateCamera(0);
    this.renderer.render(this.scene, this.camera);
  }
}
