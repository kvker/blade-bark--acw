/**
 * 微信小游戏 Canvas HUD：所有菜单、HUD、结算、暂停、飘字与反馈都画在 720×1560 离屏 Canvas 上，
 * 再通过 THREE.CanvasTexture 合成到 Three.js 场景之上（小游戏只有一个屏幕画布，无 DOM 控件）。
 */
import * as THREE from 'three';
import type { GameSnapshot, LossReason, Outcome, Phase, SwordDirection } from '../../../game/src/game/types';
import { SWORD_ATTACK_DIRECTION, SWORD_ATTACK_WEAPON } from '../../../game/src/game/types';
import { DIFFICULTY_ORDER, SWORDPLAY_HP_TIERS, swordplayEnemyHpFor, type DifficultyId, type DurationSec, type GameMode } from '../../../game/src/game/difficulty';
import { getViewport } from '../platform/env';
import { t } from '../platform/i18n';
import type { BestRecord } from '../platform/storage';
import type { UiCircle, UiLayout, UiRect } from './layout';
import { RESUME_COUNTDOWN_SEC, resumeCountdownNumber } from './pause';

export interface Callout {
  kind: 'block' | 'counter' | 'hit' | 'perfect' | 'slash';
  text: string;
  x: number;
  y: number;
  age: number;
  life: number;
}

export interface FlashState {
  kind: 'white' | 'cyan' | 'gold' | 'red';
  age: number;
  duration: number;
}

export interface ResultView {
  victory: boolean;
  outcome: Outcome;
  lossReason: LossReason | null;
  blocks: number;
  counters: number;
  survivedMs: number;
  best: BestRecord;
  improved: boolean;
  difficulty: DifficultyId;
  durationSec: DurationSec;
  mode: GameMode;
  /** 剑斗结算第三格：打掉血量与 BOSS 总血量（非剑斗为 0）。 */
  bloodDealt: number;
  bloodMax: number;
  age: number;
}

export interface ReviveUiState {
  /** 本次失败结算是否提供「观看视频复活」（非胜利、本局未复活过、激励视频已配置）。 */
  available: boolean;
  /** 激励视频请求中（按钮显示加载文案）。 */
  loading: boolean;
  /** 失败提示（如未看完视频）。 */
  note: string | null;
}

export interface UiState {
  phase: Phase;
  layout: UiLayout;
  mode: GameMode;
  difficulty: DifficultyId;
  durationSec: DurationSec;
  snapshot: GameSnapshot;
  countdownNumber: number;
  countdownAge: number;
  countdownGo: boolean;
  goAge: number;
  resultVisible: boolean;
  result: ResultView | null;
  callouts: Callout[];
  flash: FlashState | null;
  damageAge: number | null;
  hintAge: number;
  strikePressed: boolean;
  blockPressed: boolean;
  musicEnabled: boolean;
  /** 游戏更新提醒是否已订阅（菜单底部小按钮文案：更新提醒 / 已订阅更新）。 */
  updateReminderAccepted: boolean;
  paused: boolean;
  /** 继续前的准备倒计时剩余秒数（> 0 时暂停遮罩显示 3 → 2 → 1，引擎仍冻结）。 */
  resumeCountdown: number;
  revive: ReviveUiState;
  timeNow: number;
}

const W = 720;
const H = 1560;
const GOLD = '#f8bd62';
const GOLD_LIGHT = '#ffe1a3';
const CYAN = '#8fe6ff';
const MUTED = '#aeb9dc';
const RED = '#ff7d78';
const FONT_SERIF = 'Georgia, "Times New Roman", "Songti SC", "STSong", "Noto Serif CJK SC", serif';
const FONT_UI = '"Helvetica Neue", Arial, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

const DIFF_NAME_KEY: Record<DifficultyId, 'diffEasy' | 'diffNormal' | 'diffHard' | 'diffHell'> = {
  easy: 'diffEasy',
  normal: 'diffNormal',
  hard: 'diffHard',
  hell: 'diffHell',
};

const DIFF_SUB_KEY: Record<DifficultyId, 'diffEasySub' | 'diffNormalSub' | 'diffHardSub' | 'diffHellSub'> = {
  easy: 'diffEasySub',
  normal: 'diffNormalSub',
  hard: 'diffHardSub',
  hell: 'diffHellSub',
};

/** 剑斗方向箭头旋转角（度；iconArrow 默认朝右，屏幕坐标 y 向下）。 */
const SWORD_CUE_ROTATION: Record<SwordDirection, number> = {
  up: -90,
  upRight: -45,
  right: 0,
  downRight: 45,
  down: 90,
  downLeft: 135,
  left: 180,
  upLeft: -135,
};

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function fillRR(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
  stroke?: string,
  lw = 2,
): void {
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function text(
  ctx: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  opts: {
    size: number;
    weight?: string;
    color?: string;
    font?: string;
    align?: CanvasTextAlign;
    baseline?: CanvasTextBaseline;
    alpha?: number;
    shadow?: boolean;
    glow?: string;
    maxWidth?: number;
  },
): void {
  ctx.save();
  ctx.globalAlpha = opts.alpha ?? 1;
  ctx.font = `${opts.weight ?? '600'} ${opts.size}px ${opts.font ?? FONT_UI}`;
  ctx.textAlign = opts.align ?? 'center';
  ctx.textBaseline = opts.baseline ?? 'middle';
  if (opts.shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
  }
  if (opts.glow) {
    ctx.shadowColor = opts.glow;
    ctx.shadowBlur = 22;
  }
  ctx.fillStyle = opts.color ?? '#f4f1e8';
  ctx.fillText(str, x, y, opts.maxWidth);
  ctx.restore();
}

function wrapLines(ctx: CanvasRenderingContext2D, str: string, maxWidth: number, font: string): string[] {
  const tokens = str.split(/\s+/).filter(Boolean);
  ctx.font = font;
  // 中文没有空格：整句超宽时逐字断行
  if (tokens.length === 1 && ctx.measureText(str).width > maxWidth) {
    const out: string[] = [];
    let line = '';
    for (const ch of Array.from(str)) {
      if (line && ctx.measureText(line + ch).width > maxWidth) {
        out.push(line);
        line = ch;
      } else {
        line += ch;
      }
    }
    if (line) out.push(line);
    return out;
  }
  const lines: string[] = [];
  let line = '';
  for (const word of tokens) {
    const test = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(test).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function inRect(r: UiRect, x: number, y: number): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function hitUiRect(r: UiRect, x: number, y: number): boolean {
  return inRect(r, x, y);
}

export function hitCircle(c: UiCircle, x: number, y: number): boolean {
  const dx = x - c.x;
  const dy = y - c.y;
  return dx * dx + dy * dy <= (c.r + 12) * (c.r + 12);
}

// ---------------- 图标（全部 Canvas 路径绘制，不依赖emoji/外部资源） ----------------

function iconDagger(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.lineTo(9, -10);
  ctx.lineTo(5, 10);
  ctx.lineTo(-5, 10);
  ctx.lineTo(-9, -10);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -25);
  ctx.lineTo(5, -9);
  ctx.lineTo(2.5, 8);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  rr(ctx, -17, 10, 34, 7, 3.5);
  ctx.fill();
  rr(ctx, -4, 17, 8, 13, 2.5);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 33, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function iconShield(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  const shape = (): void => {
    ctx.beginPath();
    ctx.moveTo(0, -31);
    ctx.bezierCurveTo(10, -23, 20, -20, 27, -19);
    ctx.bezierCurveTo(27, -1, 21, 18, 0, 32);
    ctx.bezierCurveTo(-21, 18, -27, -1, -27, -19);
    ctx.bezierCurveTo(-20, -20, -10, -23, 0, -31);
    ctx.closePath();
  };
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = color;
  shape();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.4;
  ctx.lineJoin = 'round';
  shape();
  ctx.stroke();
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.lineTo(15, -13);
  ctx.moveTo(0, -19);
  ctx.lineTo(-15, -13);
  ctx.moveTo(0, -19);
  ctx.lineTo(0, 20);
  ctx.moveTo(-15, -13);
  ctx.bezierCurveTo(-14, 2, -9, 12, 0, 21);
  ctx.bezierCurveTo(9, 12, 14, 2, 15, -13);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function iconMoon(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(14, -26);
  ctx.bezierCurveTo(-4, -22, -20, -6, -20, 12);
  ctx.bezierCurveTo(-20, 26, -8, 35, 8, 35);
  ctx.bezierCurveTo(18, 35, 26, 30, 32, 22);
  ctx.bezierCurveTo(24, 26, 14, 25, 6, 18);
  ctx.bezierCurveTo(-5, 9, -4, -9, 8, -20);
  ctx.bezierCurveTo(11, -23, 13, -25, 14, -26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function iconArrow(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.lineTo(24, 0);
  ctx.moveTo(10, -14);
  ctx.lineTo(26, 0);
  ctx.lineTo(10, 14);
  ctx.stroke();
  ctx.restore();
}

function iconHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string, filled: boolean): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size / 32, size / 32);
  ctx.beginPath();
  ctx.moveTo(0, 17);
  ctx.bezierCurveTo(-22, 3, -24, -9, -13, -13);
  ctx.bezierCurveTo(-5, -16, -1, -11, 0, -6);
  ctx.bezierCurveTo(1, -11, 5, -16, 13, -13);
  ctx.bezierCurveTo(24, -9, 22, 3, 0, 17);
  ctx.closePath();
  if (filled) {
    ctx.shadowColor = 'rgba(255,80,110,0.6)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(58,41,71,0.5)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,120,140,0.35)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}

function iconPlay(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-10, -14);
  ctx.lineTo(14, 0);
  ctx.lineTo(-10, 14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawVignette(ctx: CanvasRenderingContext2D, alpha = 0.55): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `rgba(4,7,20,${alpha * 0.85})`);
  g.addColorStop(0.32, 'rgba(4,7,20,0)');
  g.addColorStop(0.68, 'rgba(4,7,20,0)');
  g.addColorStop(1, `rgba(4,7,20,${alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

// ---------------- HUD 渲染器 ----------------

/** 结算卡片淡入时长（秒）与重绘缓存分桶。 */
export const RESULT_FADE_SEC = 0.28;
const RESULT_FADE_BUCKETS = 12;

/**
 * 结算卡片淡入的重绘缓存分桶 0..12。
 * drawResult 用 age / RESULT_FADE_SEC 作为 alpha；缓存 key 必须到 age ≥ RESULT_FADE_SEC 才到达最后一桶（12），
 * 这样最后一次重绘时 alpha 正好是 1，不会停在半透明的淡入中间态（向下取整保证）。
 */
export function resultFadeBucket(age: number): number {
  const safe = Number.isFinite(age) ? age : 0;
  const k = Math.min(1, Math.max(0, safe) / RESULT_FADE_SEC);
  return Math.min(RESULT_FADE_BUCKETS, Math.floor(k * RESULT_FADE_BUCKETS));
}

/** HUD 画布像素倍率：按真机物理宽度 1:1 绘制（720 设计宽 → 1260 物理宽时取 1.75），封顶 2 以控制显存/上传开销。 */
function computeHudScale(): number {
  const vp = getViewport();
  const physicalWidth = Math.max(1, vp.width * (vp.dpr || 1));
  return Math.max(1, Math.min(2, physicalWidth / W));
}

export class HudRenderer {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.OrthographicCamera;
  private lastKey = '';
  private scale = 1;

  constructor() {
    // 小游戏：env shim 的 document.createElement('canvas') 返回 wx.createCanvas() 离屏画布
    this.canvas = document.createElement('canvas');
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('HUD 2D context unavailable');
    this.ctx = ctx as CanvasRenderingContext2D;
    this.applyScale();
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 5);
    this.camera.position.z = 1;
    // toneMapped: false —— 让 HUD 颜色与 2D 画布一致，不被场景的 ACES 色调映射压灰
    const mat = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    mat.name = 'hud_overlay';
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  private applyScale(): void {
    const next = computeHudScale();
    const pw = Math.round(W * next);
    const ph = Math.round(H * next);
    if (this.canvas.width === pw && this.canvas.height === ph) {
      this.scale = next;
      return;
    }
    this.scale = next;
    this.canvas.width = pw;
    this.canvas.height = ph;
    this.lastKey = '';
  }

  /** 视口变化（首次拿到真实安全区/尺寸后）重新对齐 HUD 画布分辨率。 */
  resize(): void {
    this.applyScale();
  }

  private keyOf(s: UiState): string {
    const snap = s.snapshot;
    const calloutKey = s.callouts.map((c) => `${c.kind}:${c.text}@${Math.round(c.age * 20)}/${c.x.toFixed(0)},${c.y.toFixed(0)}`).join('|');
    const flashKey = s.flash ? `${s.flash.kind}:${Math.round(s.flash.age * 30)}` : '';
    const damageKey = s.damageAge === null ? '' : `${Math.round(s.damageAge * 30)}`;
    // 结算卡片淡入分桶：最后一桶（12）只在 age ≥ RESULT_FADE_SEC 时到达，避免停在半透明不再重绘。
    const resultFade = s.result ? resultFadeBucket(s.result.age) : 0;
    const resultKey = s.result
      ? `${s.result.victory}:${s.result.blocks}:${s.result.counters}:${s.result.survivedMs.toFixed(0)}:${s.result.improved}:${resultFade}`
      : '';
    const progress = snap.duration > 0 ? Math.round((Math.max(0, snap.remaining) / snap.duration) * 100) : 0;
    const sw = snap.swordplay;
    // 剑斗：血条 / 心数 / 硬直倒计时 / 出招提示脉冲（前摇与硬直期间按帧重绘）
    const swordKey = sw
      ? [
          sw.enemyHp,
          sw.hearts,
          sw.comboHits,
          Math.round(sw.staggerRemaining * 20),
          snap.enemy.state === 'windup' || snap.enemy.state === 'staggered' ? Math.round(s.timeNow / 70) : 0,
          sw.defense ? Math.round(sw.defense.elapsed * 20) : '',
          sw.strike ? Math.round(sw.strike.elapsed * 20) : '',
        ].join(',')
      : '';
    return [
      s.phase,
      s.mode,
      s.difficulty,
      s.durationSec,
      s.countdownNumber,
      s.countdownGo,
      Math.round(s.countdownAge * 16),
      Math.round(s.goAge * 16),
      s.resultVisible,
      resultKey,
      s.snapshot.phase,
      progress,
      s.snapshot.score.blocks,
      s.snapshot.score.counters,
      s.snapshot.enemy.state,
      s.snapshot.enemy.attack ?? '',
      swordKey,
      // 举盾/出刀动作态：idle → shield(抬盾/举盾/落盾) → idle，动作开始/结束都要重绘按钮表现
      s.snapshot.player.mode,
      s.snapshot.player.blocking,
      s.snapshot.lossReason ?? '',
      s.snapshot.outcome ?? '',
      Math.round(s.hintAge * 10),
      s.strikePressed,
      s.blockPressed,
      s.musicEnabled,
      s.updateReminderAccepted,
      s.paused,
      s.paused ? Math.round(s.resumeCountdown * 30) : 0,
      s.revive.available,
      s.revive.loading,
      s.revive.note ?? '',
      calloutKey,
      flashKey,
      damageKey,
      JSON.stringify(s.layout.safe),
      s.layout.avoid.length,
    ].join(';');
  }

  draw(s: UiState): void {
    const key = this.keyOf(s);
    if (key === this.lastKey) return;
    this.lastKey = key;
    const ctx = this.ctx;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (s.paused) {
      this.drawGameplay(ctx, s);
    } else if (s.phase === 'menu' || s.snapshot.phase === 'menu') {
      this.drawMenu(ctx, s);
    } else if (s.resultVisible && s.result) {
      this.drawResult(ctx, s);
    } else if (s.snapshot.phase === 'result') {
      // 胜负已定、结算卡片出现前的短暂定格
      ctx.fillStyle = 'rgba(4,7,20,0.28)';
      ctx.fillRect(0, 0, W, H);
    } else {
      this.drawGameplay(ctx, s);
    }
    // 对局暂停按钮（三模式通用）：仅在 playing 阶段且未暂停时显示
    if (!s.paused && s.snapshot.phase === 'playing' && s.phase !== 'menu') this.drawPauseButton(ctx, s);
    this.drawCallouts(ctx, s);
    this.drawFx(ctx, s);
    if (s.paused) this.drawPause(ctx, s);
    this.texture.needsUpdate = true;
  }

  composite(renderer: THREE.WebGLRenderer): void {
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = true;
  }

  // ---------------- 菜单 ----------------

  private drawMenu(ctx: CanvasRenderingContext2D, s: UiState): void {
    const m = s.layout.menu;
    const safe = s.layout.safe;
    const cx = safe.x + safe.w / 2;
    // 全屏渐变遮罩（铺满整个画面，不再是从胶囊下沿贴到底部、左右贴边的圆角面板）
    const panel = ctx.createLinearGradient(0, 0, 0, H);
    panel.addColorStop(0, 'rgba(5,10,26,0.68)');
    panel.addColorStop(0.45, 'rgba(5,10,26,0.42)');
    panel.addColorStop(1, 'rgba(5,10,26,0.74)');
    ctx.fillStyle = panel;
    ctx.fillRect(0, 0, W, H);

    text(ctx, t('tagline'), cx, m.eyebrowY, { size: 26, color: GOLD, weight: '600', shadow: true, maxWidth: safe.w - 20 });
    const title = t('logoMain');
    const titleSize = Math.min(64, safe.w / (title.length > 8 ? 9 : 7.7));
    this.drawTitle(ctx, title, cx, m.titleY, titleSize);
    text(ctx, t('menuDesc'), cx, m.descY, { size: 25, color: '#ece8dc', shadow: true, maxWidth: safe.w - 24 });

    const swordMode = s.mode === 'swordplay';
    // 两招规则卡：经典/狂暴（左：竖劈 → 出刀，对应左侧持刀的狗与左下 STRIKE；右：刺击 → 举盾，对应右手盾牌与右下 BLOCK）；
    // 剑斗（左：斜劈/竖劈 → 左滑短刀；右：斜扫/刺击 → 右滑盾牌）。
    const cards = swordMode
      ? [
          { rect: m.cards[0], a: 'sword', b: 'dagger', title: t('swordRule1Main'), sub: t('swordRule1Sub') },
          { rect: m.cards[1], a: 'sword', b: 'shield', title: t('swordRule2Main'), sub: t('swordRule2Sub') },
        ]
      : [
          { rect: m.cards[0], a: 'sword', b: 'dagger', title: t('rule2Main'), sub: t('rule2Sub') },
          { rect: m.cards[1], a: 'dagger', b: 'shield', title: t('rule1Main'), sub: t('rule1Sub') },
        ];
    for (const card of cards) {
      fillRR(ctx, card.rect.x, card.rect.y, card.rect.w, card.rect.h, 22, 'rgba(10,17,42,0.78)', 'rgba(126,146,214,0.34)', 2);
      const midY = card.rect.y + card.rect.h / 2;
      this.drawIcon(ctx, card.a as 'dagger' | 'sword', card.rect.x + 38, midY - 8, 16, card.a === 'shield' ? CYAN : GOLD_LIGHT);
      text(ctx, '→', card.rect.x + 74, midY - 8, { size: 26, color: MUTED });
      this.drawIcon(ctx, card.b as 'shield' | 'dagger', card.rect.x + 110, midY - 8, 16, card.b === 'shield' ? CYAN : GOLD_LIGHT);
      text(ctx, card.title, card.rect.x + card.rect.w - 14, midY - 22, { size: 26, weight: '800', color: '#fff4dc', align: 'right' });
      text(ctx, card.sub, card.rect.x + card.rect.w - 14, midY + 12, { size: 22, color: MUTED, align: 'right' });
    }

    // 玩法模式：经典 / 狂暴 / 剑斗（三选项统一上下结构：标题在上、说明在下）
    text(ctx, t('modeLabel'), cx, m.modeLabelY, { size: 26, weight: '700', color: MUTED });
    const modes: Array<{ id: GameMode; name: string; sub: string }> = [
      { id: 'classic', name: t('modeClassic'), sub: t('modeClassicSub') },
      { id: 'frenzy', name: t('modeFrenzyShort'), sub: t('modeFrenzySub') },
      { id: 'swordplay', name: t('modeSwordplay'), sub: t('modeSwordplaySub') },
    ];
    modes.forEach((md, i) => {
      const r = m.modeButtons[i];
      const active = md.id === s.mode;
      const fill = active ? 'rgba(54,42,18,0.88)' : 'rgba(12,20,48,0.78)';
      const stroke = active ? GOLD : 'rgba(126,146,214,0.3)';
      fillRR(ctx, r.x, r.y, r.w, r.h, 18, fill, stroke, active ? 3.5 : 2);
      text(ctx, md.name, r.x + r.w / 2, r.y + r.h * 0.36, { size: 25, weight: '800', color: active ? '#fff3d0' : '#e8e8ee', maxWidth: r.w - 10 });
      text(ctx, md.sub, r.x + r.w / 2, r.y + r.h * 0.7, { size: 16, weight: '600', color: active ? GOLD_LIGHT : '#8f9bc0', maxWidth: r.w - 8 });
      if (active) fillRR(ctx, r.x + r.w * 0.32, r.y + r.h - 10, r.w * 0.36, 4, 2, GOLD);
    });

    // 难度（三种模式都显示并可切换；默认普通）
    text(ctx, t('difficultyLabel'), cx, m.diffLabelY, { size: 26, weight: '700', color: MUTED });
    const diffs: readonly DifficultyId[] = DIFFICULTY_ORDER;
    diffs.forEach((id, i) => {
      const r = m.diffButtons[i];
      const active = id === s.difficulty;
      const fill = active ? 'rgba(54,42,18,0.88)' : 'rgba(12,20,48,0.78)';
      const stroke = active ? GOLD : 'rgba(126,146,214,0.3)';
      fillRR(ctx, r.x, r.y, r.w, r.h, 18, fill, stroke, active ? 3.5 : 2);
      text(ctx, t(DIFF_NAME_KEY[id]), r.x + r.w / 2, r.y + r.h * 0.38, { size: 27, weight: '800', color: active ? '#fff3d0' : '#e8e8ee', maxWidth: r.w - 8 });
      text(ctx, t(DIFF_SUB_KEY[id]), r.x + r.w / 2, r.y + r.h * 0.72, { size: 18, weight: '600', color: active ? GOLD_LIGHT : '#8f9bc0', maxWidth: r.w - 8 });
      if (active) fillRR(ctx, r.x + r.w * 0.32, r.y + r.h - 10, r.w * 0.36, 4, 2, GOLD);
    });

    // 第二行选择：经典 / 狂暴 = 回合时长（30/60/120/300s）；剑斗 = BOSS 血量档（10/20/40/100 滴血，内部仍按 30/60/120/300s 档存取）
    text(ctx, t(swordMode ? 'durationLabelSwordplay' : 'durationLabel'), cx, m.timeLabelY, { size: 26, weight: '700', color: MUTED });
    const times: Array<{ sec: DurationSec; label: string; sub: string }> = swordMode
      ? [
          { sec: 30, label: String(swordplayEnemyHpFor(30)), sub: t('hpUnit') },
          { sec: 60, label: String(swordplayEnemyHpFor(60)), sub: t('hpUnit') },
          { sec: 120, label: String(swordplayEnemyHpFor(120)), sub: t('hpUnit') },
          { sec: 300, label: String(swordplayEnemyHpFor(300)), sub: t('hpUnit') },
        ]
      : [
          { sec: 30, label: t('time30'), sub: t('time30Sub') },
          { sec: 60, label: t('time60'), sub: t('time60Sub') },
          { sec: 120, label: t('time120'), sub: t('time120Sub') },
          { sec: 300, label: t('time300'), sub: t('time300Sub') },
        ];
    times.forEach((time, i) => {
      const r = m.timeButtons[i];
      const active = time.sec === s.durationSec;
      const fill = active ? 'rgba(16,44,62,0.9)' : 'rgba(12,20,48,0.78)';
      const stroke = active ? CYAN : 'rgba(126,146,214,0.3)';
      fillRR(ctx, r.x, r.y, r.w, r.h, 18, fill, stroke, active ? 3.5 : 2);
      text(ctx, time.label, r.x + r.w / 2, r.y + r.h * 0.38, { size: swordMode ? 30 : 26, weight: '800', color: active ? '#eefcff' : '#e8e8ee', maxWidth: r.w - 8 });
      text(ctx, time.sub, r.x + r.w / 2, r.y + r.h * 0.72, { size: swordMode ? 18 : 18, weight: '600', color: active ? CYAN : '#8f9bc0', maxWidth: r.w - 8 });
      if (active) fillRR(ctx, r.x + r.w * 0.32, r.y + r.h - 10, r.w * 0.36, 4, 2, CYAN);
    });

    // 开始按钮
    const start = m.start;
    const grad = ctx.createLinearGradient(0, start.y, 0, start.y + start.h);
    grad.addColorStop(0, '#ffd98c');
    grad.addColorStop(1, '#ff9e3d');
    ctx.save();
    ctx.shadowColor = 'rgba(255,176,74,0.45)';
    ctx.shadowBlur = 26;
    fillRR(ctx, start.x, start.y, start.w, start.h, start.h / 2, grad, 'rgba(255,242,204,0.7)', 2);
    ctx.restore();
    text(ctx, t('start'), cx - 14, start.y + start.h / 2 - 1, { size: 34, weight: '800', color: '#1b1409', maxWidth: start.w - 120 });
    iconArrow(ctx, start.x + start.w - 64, start.y + start.h / 2, 0.85, '#1b1409');

    const footerRule = swordMode
      ? t('roundRuleSwordplay').replace(/\{hp\}/g, String(swordplayEnemyHpFor(s.durationSec)))
      : t('roundRule');
    text(ctx, `●  ${footerRule}`, cx, m.footerY, { size: 22, color: '#d4d7e6', maxWidth: safe.w - 12 });

    // 底部小按钮行（1.0.5）：更新提醒（长期订阅）/ ♪ 配乐开关 / 游戏圈入口；未启用时 layout 里为屏外 rect
    const chipText = (r: UiRect, label: string, active: boolean, maxWidth: number): void => {
      fillRR(ctx, r.x, r.y, r.w, r.h, r.h / 2, active ? 'rgba(16,44,62,0.86)' : 'rgba(12,20,48,0.7)', active ? 'rgba(143,230,255,0.55)' : 'rgba(126,146,214,0.34)', 2);
      text(ctx, label, r.x + r.w / 2, r.y + r.h / 2, {
        size: 23,
        weight: '700',
        color: active ? '#e5f8ff' : '#c3cdea',
        maxWidth,
      });
    };
    if (m.remindVisible && m.remind.w > 0) {
      const remindOn = s.updateReminderAccepted;
      chipText(m.remind, remindOn ? t('remindOn') : t('remindLabel'), remindOn, m.remind.w - 20);
    }
    if (m.music.w > 0) {
      const musicOn = s.musicEnabled;
      chipText(m.music, `♪  ${t('bgmLabel')} ${t(musicOn ? 'bgmOn' : 'bgmOff')}`, musicOn, m.music.w - 20);
    }
    if (m.clubVisible && m.club.w > 0) {
      chipText(m.club, t('clubLabel'), false, m.club.w - 20);
    }
  }

  // ---------------- 对局 ----------------

  private drawGameplay(ctx: CanvasRenderingContext2D, s: UiState): void {
    const g = s.layout.gameplay;
    const safe = s.layout.safe;
    const snap = s.snapshot;
    const cx = safe.x + safe.w / 2;
    if (snap.phase === 'countdown') {
      drawVignette(ctx, 0.36);
      const total = 1.5;
      const remaining = Math.max(0, total - snap.phaseTime);
      const k = Math.max(0, Math.min(1, 1 - (Math.max(0, total - snap.phaseTime) % 0.5) / 0.5));
      const scale = 0.78 + 0.28 * Math.sin(Math.min(1, k) * Math.PI * 0.9);
      ctx.save();
      ctx.translate(cx, safe.y + safe.h * 0.42);
      ctx.scale(scale, scale);
      text(ctx, String(s.countdownNumber), 0, 0, { size: 176, weight: '800', font: FONT_SERIF, color: GOLD_LIGHT, shadow: true });
      ctx.restore();
      return;
    }
    if (s.mode === 'swordplay' || snap.swordplay) {
      this.drawSwordplayHud(ctx, s);
      return;
    }
    drawVignette(ctx, 0.36);

    // 对局顶部 HUD
    const urgent = snap.phase === 'playing' && snap.remaining <= 5;
    fillRR(ctx, g.timer.x, g.timer.y, g.timer.w, g.timer.h, 28, 'rgba(7,13,34,0.82)', 'rgba(126,146,214,0.34)', 2);
    iconMoon(ctx, g.timer.x + 46, g.timer.y + 35, 0.46, GOLD);
    const seconds = Math.max(0, Math.ceil(Math.max(0, snap.remaining) - 0.0001));
    text(ctx, String(seconds), cx - 12, g.timer.y + 34, { size: 45, weight: '800', color: urgent ? '#ffb3ad' : '#fff5df', font: FONT_SERIF });
    text(ctx, t('resultSeconds'), cx + 50, g.timer.y + 40, { size: 22, color: MUTED });
    const barX = g.timer.x + 20;
    const barY = g.timer.y + 68;
    const barW = g.timer.w - 40;
    fillRR(ctx, barX, barY, barW, 10, 5, 'rgba(255,255,255,0.12)');
    const prog = snap.duration > 0 ? Math.max(0, Math.min(1, snap.remaining / snap.duration)) : 0;
    if (prog > 0.002) {
      const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      if (urgent) {
        barGrad.addColorStop(0, '#ff8c6e');
        barGrad.addColorStop(1, '#ffd07a');
      } else {
        barGrad.addColorStop(0, '#7fe6ff');
        barGrad.addColorStop(1, '#ffc76b');
      }
      fillRR(ctx, barX, barY, Math.max(10, barW * prog), 10, 5, barGrad);
    }

    // 分数/难度 chips
    const chips = [
      { icon: 'shield', label: `${t('hudBlocks')} ${snap.score.blocks}`, color: CYAN },
      { icon: 'dagger', label: `${t('hudCounters')} ${snap.score.counters}`, color: GOLD_LIGHT },
    ] as const;
    chips.forEach((chip, i) => {
      const r = g.chips[i];
      fillRR(ctx, r.x, r.y, r.w, r.h, 18, 'rgba(8,14,36,0.78)', 'rgba(126,146,214,0.3)', 2);
      this.drawIcon(ctx, chip.icon, r.x + 24, r.y + r.h / 2, 11, chip.color);
      text(ctx, chip.label, r.x + 42, r.y + r.h / 2, { size: 20, weight: '700', color: '#f2f0e8', align: 'left', maxWidth: r.w - 50 });
    });
    const diffChip = g.chips[2];
    fillRR(ctx, diffChip.x, diffChip.y, diffChip.w, diffChip.h, 18, 'rgba(8,14,36,0.78)', 'rgba(126,146,214,0.3)', 2);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(diffChip.x + 22, diffChip.y + diffChip.h / 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    const diffLabel = s.mode === 'frenzy' ? `${t('modeFrenzyShort')} · ${t(DIFF_NAME_KEY[s.difficulty])}` : t(DIFF_NAME_KEY[s.difficulty]);
    text(ctx, diffLabel, diffChip.x + diffChip.w / 2 + 10, diffChip.y + diffChip.h / 2, { size: s.mode === 'frenzy' ? 19 : 22, weight: '700', color: '#f2f0e8', maxWidth: diffChip.w - 44 });

    // 操作提示
    const hintAlpha = Math.max(0.18, 1 - Math.max(0, s.hintAge - 5.5) * 0.6);
    fillRR(ctx, g.hint.x, g.hint.y, g.hint.w, g.hint.h, g.hint.h / 2, `rgba(7,13,34,${0.64 * hintAlpha})`, `rgba(126,146,214,${0.24 * hintAlpha})`, 1.5);
    text(ctx, t('hudHint'), cx, g.hint.y + g.hint.h / 2, { size: 22, color: '#dbe1f4', alpha: hintAlpha, maxWidth: safe.w - 16 });

    // 底部左右触控按钮
    this.drawControl(ctx, g.strike, 'strike', s.strikePressed, snap.player.thrust !== null);
    this.drawControl(ctx, g.block, 'block', s.blockPressed, snap.player.shield !== null);

    // GO! 提示
    if (s.countdownGo) {
      const alpha = Math.max(0, 1 - s.goAge / 0.72);
      text(ctx, t('go'), cx, safe.y + safe.h * 0.42, { size: 120, weight: '800', font: FONT_SERIF, color: '#ffe2a0', alpha, shadow: true, maxWidth: safe.w - 20 });
    }
  }

  /** 剑斗 SWORDPLAY 专属 HUD：敌人血条 + 玩家心数 + 出招方向/武器箭头提示 + 硬直「攻击一次」提示 + 键位高亮。 */
  private drawSwordplayHud(ctx: CanvasRenderingContext2D, s: UiState): void {
    const g = s.layout.gameplay;
    const safe = s.layout.safe;
    const snap = s.snapshot;
    const sw = snap.swordplay;
    if (!sw) return;
    const cx = safe.x + safe.w / 2;
    drawVignette(ctx, 0.36);

    // 敌人血条面板（复用计时器矩形）：剑斗不计时、不显示倒计时——只显示 BOSS 血量/血条（10 等分刻度，适配 10/20/40/100 滴血）
    fillRR(ctx, g.timer.x, g.timer.y, g.timer.w, g.timer.h, 28, 'rgba(7,13,34,0.82)', 'rgba(255,150,150,0.34)', 2);
    text(ctx, t('swordEnemyLabel'), g.timer.x + 24, g.timer.y + 28, { size: 24, weight: '800', color: '#ffd9c8', align: 'left' });
    text(ctx, `${sw.enemyHp} / ${sw.enemyMaxHp}`, g.timer.x + g.timer.w - 24, g.timer.y + 28, { size: 24, weight: '800', color: '#ffe9c0', align: 'right', maxWidth: g.timer.w - 150 });
    const barX = g.timer.x + 24;
    const barY = g.timer.y + 54;
    const barW = g.timer.w - 48;
    const barH = 16;
    fillRR(ctx, barX, barY, barW, barH, 8, 'rgba(255,255,255,0.12)', 'rgba(255,150,150,0.35)', 1.5);
    const hpRatio = Math.max(0, Math.min(1, sw.enemyHp / Math.max(1, sw.enemyMaxHp)));
    if (hpRatio > 0.001) {
      const hpGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      hpGrad.addColorStop(0, '#ff4664');
      hpGrad.addColorStop(0.55, '#ff8a5c');
      hpGrad.addColorStop(1, '#ffd27a');
      fillRR(ctx, barX, barY, Math.max(barH, barW * hpRatio), barH, 8, hpGrad);
    }
    // 血条 10 等分刻度（每 10% 一格）
    ctx.save();
    ctx.strokeStyle = 'rgba(7,13,34,0.55)';
    ctx.lineWidth = 1.5;
    for (let i = 1; i < 10; i++) {
      const tx = barX + (barW * i) / 10;
      ctx.beginPath();
      ctx.moveTo(tx, barY + 1);
      ctx.lineTo(tx, barY + barH - 1);
      ctx.stroke();
    }
    ctx.restore();

    // 玩家心数（血条面板下方居中）
    const heartY = g.chips[0].y + g.chips[0].h / 2;
    const heartStep = 54;
    for (let i = 0; i < sw.maxHearts; i++) {
      const hx = cx + (i - (sw.maxHearts - 1) / 2) * heartStep;
      iconHeart(ctx, hx, heartY, 30, '#ff5f7c', i < sw.hearts);
    }

    const playing = snap.phase === 'playing';
    const enemy = snap.enemy;
    const windup = playing && enemy.state === 'windup' && enemy.attack !== null;
    const staggered = playing && enemy.state === 'staggered';
    const pulse = 0.5 + 0.5 * Math.sin(s.timeNow / 70);

    // 出招提示：方向箭头（箭头指向 = 需要滑动的方向）+ 武器提示（短刀·左侧 金 / 盾牌·右侧 青）+ 滑动
    if (windup && enemy.attack) {
      const dir = SWORD_ATTACK_DIRECTION[enemy.attack];
      const weapon = SWORD_ATTACK_WEAPON[enemy.attack];
      const timeToHit = enemy.hitAt - snap.elapsed;
      const urgent = timeToHit <= 0.18;
      const isBlade = weapon === 'blade';
      const color = isBlade ? '#ffd58a' : '#bfe8ff';
      const cueY = safe.y + safe.h * 0.29;
      const cueScale = urgent ? 1 + 0.08 * pulse : 1;
      ctx.save();
      ctx.translate(cx, cueY);
      ctx.scale(cueScale, cueScale);
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.fillStyle = isBlade ? 'rgba(34,20,8,0.72)' : 'rgba(8,22,40,0.72)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = urgent ? '#ffffff' : color;
      ctx.stroke();
      ctx.save();
      ctx.rotate((SWORD_CUE_ROTATION[dir] * Math.PI) / 180);
      iconArrow(ctx, 0, 0, 1.9, urgent ? '#ffffff' : color);
      ctx.restore();
      ctx.restore();

      // 武器提示胶囊
      const label = t(isBlade ? 'swordCueBlade' : 'swordCueShield');
      const pillW = 224;
      const pillH = 46;
      const pillY = cueY + 88;
      fillRR(ctx, cx - pillW / 2, pillY, pillW, pillH, pillH / 2, isBlade ? 'rgba(64,36,12,0.84)' : 'rgba(12,34,56,0.84)', color, 2);
      this.drawIcon(ctx, isBlade ? 'dagger' : 'shield', cx - pillW / 2 + 32, pillY + pillH / 2, 13, color);
      text(ctx, label, cx + 14, pillY + pillH / 2, { size: 22, weight: '800', color, maxWidth: pillW - 74 });
      text(ctx, t('swordCueSwipe'), cx, pillY + pillH + 26, { size: 22, weight: '800', color: '#ffe2b0', shadow: true });
    }

    // 硬直窗口：每次硬直只能攻击 1 次（×1 + 破绽——攻击一次 + 剩余时间条）
    if (staggered) {
      const comboY = safe.y + safe.h * 0.18;
      const bw = 320;
      const bh = 112;
      fillRR(ctx, cx - bw / 2, comboY - bh / 2, bw, bh, 20, 'rgba(20,12,30,0.8)', 'rgba(255,200,120,0.5)', 2);
      text(ctx, '×1', cx, comboY - 20, { size: 46, weight: '800', color: '#fff3d6', font: FONT_SERIF, glow: 'rgba(255,170,80,0.7)' });
      text(ctx, t('swordComboLabel'), cx, comboY + 18, { size: 22, weight: '800', color: '#ffd9a0', maxWidth: bw - 24 });
      const staggerRatio = sw.staggerTotal > 0 ? Math.max(0, Math.min(1, sw.staggerRemaining / sw.staggerTotal)) : 0;
      const tbW = 170;
      const tbY = comboY + 42;
      fillRR(ctx, cx - tbW / 2, tbY, tbW, 6, 3, 'rgba(255,255,255,0.16)');
      if (staggerRatio > 0.001) fillRR(ctx, cx - tbW / 2, tbY, Math.max(6, tbW * staggerRatio), 6, 3, GOLD);
    }

    // 底部左右触控按钮：高亮正确一侧键位（剑招 → 左侧短刀，盾招 → 右侧盾牌）；硬直时可攻击
    const cueWeapon = windup && enemy.attack ? SWORD_ATTACK_WEAPON[enemy.attack] : null;
    const cueLeft = cueWeapon === 'blade' ? 0.5 + 0.5 * pulse : staggered ? 0.45 + 0.35 * pulse : 0;
    const cueRight = cueWeapon === 'shield' ? 0.5 + 0.5 * pulse : staggered ? 0.45 + 0.35 * pulse : 0;
    this.drawControl(ctx, g.strike, 'strike', s.strikePressed, snap.player.thrust !== null, cueLeft);
    this.drawControl(ctx, g.block, 'block', s.blockPressed, snap.player.shield !== null, cueRight);

    // GO! 提示
    if (s.countdownGo) {
      const alpha = Math.max(0, 1 - s.goAge / 0.72);
      text(ctx, t('go'), cx, safe.y + safe.h * 0.42, { size: 120, weight: '800', font: FONT_SERIF, color: '#ffe2a0', alpha, shadow: true, maxWidth: safe.w - 20 });
    }
  }

  private drawControl(
    ctx: CanvasRenderingContext2D,
    c: UiCircle,
    kind: 'strike' | 'block',
    pressed: boolean,
    activePose: boolean,
    cue = 0,
  ): void {
    const isBlock = kind === 'block';
    const base = isBlock ? 'rgba(18,42,72,0.82)' : 'rgba(48,38,28,0.82)';
    const border = isBlock ? 'rgba(143,230,255,0.62)' : 'rgba(248,189,98,0.62)';
    const scale = pressed ? 0.95 : 1;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(scale, scale);
    if (cue > 0) {
      // 剑斗正确键位高亮：呼吸光环
      ctx.beginPath();
      ctx.arc(0, 0, c.r + 12 + cue * 4, 0, Math.PI * 2);
      ctx.strokeStyle = isBlock ? `rgba(160,230,255,${(0.55 + 0.4 * cue).toFixed(3)})` : `rgba(255,205,120,${(0.55 + 0.4 * cue).toFixed(3)})`;
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, c.r, 0, Math.PI * 2);
    const grad = ctx.createRadialGradient(-c.r * 0.25, -c.r * 0.3, c.r * 0.1, 0, 0, c.r);
    grad.addColorStop(0, isBlock ? 'rgba(56,110,160,0.86)' : 'rgba(104,82,52,0.86)');
    grad.addColorStop(1, base);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = pressed || activePose ? '#ffffff' : border;
    ctx.lineWidth = activePose ? 5 : 3;
    ctx.stroke();
    if (pressed) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
    }
    this.drawIcon(ctx, isBlock ? 'shield' : 'dagger', 0, -c.r * 0.2, c.r / 3.4, isBlock ? '#d7f4ff' : '#ffe3ad');
    text(ctx, t(isBlock ? 'controlsBlock' : 'controlsStrike'), 0, c.r * 0.48, {
      size: Math.round(c.r * 0.28),
      weight: '800',
      color: isBlock ? '#e5f8ff' : '#fff0cf',
      maxWidth: c.r * 1.7,
    });
    ctx.restore();
  }

  // ---------------- 结算 ----------------

  private drawResult(ctx: CanvasRenderingContext2D, s: UiState): void {
    const r = s.result!;
    const l = s.layout.result;
    const safe = s.layout.safe;
    const cx = safe.x + safe.w / 2;
    const local = Math.min(1, r.age / RESULT_FADE_SEC);
    ctx.save();
    ctx.globalAlpha = 0.86;
    ctx.fillStyle = '#040714';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = local;
    const card = l.card;
    fillRR(ctx, card.x, card.y, card.w, card.h, 30, 'rgba(9,15,36,0.9)', r.victory ? 'rgba(248,189,98,0.5)' : 'rgba(180,80,90,0.5)', 2.5);

    const swordResult = r.mode === 'swordplay';
    const eyebrow = swordResult
      ? t(r.victory ? 'swordVictoryEyebrow' : 'resultDefeatEyebrow')
      : t(r.victory ? 'resultVictoryEyebrow' : 'resultDefeatEyebrow');
    text(ctx, eyebrow, cx, l.eyebrowY, {
      size: 27,
      weight: '800',
      color: r.victory ? GOLD : RED,
      maxWidth: card.w - 40,
    });
    const title = swordResult ? t(r.victory ? 'swordVictoryTitle' : 'swordDefeatTitle') : t(r.victory ? 'resultVictoryTitle' : 'resultDefeatTitle');
    this.drawTitle(ctx, title, cx, l.titleY, Math.min(64, safe.w / 8), r.victory ? undefined : '#ffd0cc');
    const subKey =
      r.lossReason === 'impaled' ? 'defeatImpaled' : r.lossReason === 'shield_broken' ? 'defeatShieldBroken' : 'defeatSliced';
    const sub = swordResult ? t(r.victory ? 'swordVictorySub' : 'swordDefeatSub') : r.victory ? t('resultVictorySub') : t(subKey);
    text(ctx, sub, cx, l.subY, { size: 25, color: '#ddd9cd', maxWidth: card.w - 40 });

    // 剑斗不计时：第三格不显示存活时间，改为「打掉血量 / BOSS 总血量」（如 0/10、100/100）；经典/狂暴仍为坚持时间
    const stats = [
      { label: t(swordResult ? 'resultParries' : 'resultBlocks'), value: String(r.blocks) },
      { label: t(swordResult ? 'resultStrikes' : 'resultCounters'), value: String(r.counters) },
      swordResult
        ? { label: t('resultBloodDealt'), value: `${r.bloodDealt}/${r.bloodMax}` }
        : { label: t('resultSurvived'), value: `${(r.survivedMs / 1000).toFixed(1)}${t('resultSeconds')}` },
    ];
    stats.forEach((st, i) => {
      const sr = l.stats[i];
      fillRR(ctx, sr.x, sr.y, sr.w, sr.h, 20, 'rgba(13,22,50,0.78)', 'rgba(126,146,214,0.3)', 2);
      text(ctx, st.label, sr.x + sr.w / 2, sr.y + 32, { size: 22, weight: '700', color: MUTED });
      text(ctx, st.value, sr.x + sr.w / 2, sr.y + 76, { size: i === 2 ? 32 : 38, weight: '800', color: '#fff4dc', font: FONT_SERIF, maxWidth: sr.w - 10 });
    });

    const bestSec = (r.best.survivedMs / 1000).toFixed(1);
    const bestLine = swordResult
      ? [
          t('best'),
          t('modeSwordplay'),
          t(DIFF_NAME_KEY[r.difficulty]),
          `${SWORDPLAY_HP_TIERS[r.durationSec]} ${t('hpUnit')}`,
          `${t('resultParries')} ${r.best.blocks} · ${t('resultStrikes')} ${r.best.counters}`,
        ].join(' · ')
      : [
          t('best'),
          `${t(DIFF_NAME_KEY[r.difficulty])} · ${r.durationSec}${t('resultSeconds')}`,
          `${t('resultBlocks')} ${r.best.blocks} · ${t('resultCounters')} ${r.best.counters}`,
          `${t('resultSurvived')} ${bestSec}${t('resultSeconds')}`,
        ].join(' · ');
    const font = `600 24px ${FONT_UI}`;
    const lines = wrapLines(ctx, bestLine, card.w - 80, font).slice(0, 3);
    lines.forEach((line, i) => {
      text(ctx, line, cx, l.bestY + i * 34, { size: 24, color: MUTED });
    });
    if (r.improved) {
      const badgeY = l.bestY + lines.length * 34 + 18;
      fillRR(ctx, cx - 78, badgeY, 156, 40, 20, 'rgba(248,189,98,0.18)', GOLD, 2);
      text(ctx, t('newBest'), cx, badgeY + 20, { size: 22, weight: '800', color: GOLD_LIGHT });
    }

    // 尝试复活按钮（失败结算且激励视频可用时）
    const rv = s.revive;
    if (rv.available || rv.loading) {
      const revive = l.revive;
      const reviveGrad = ctx.createLinearGradient(0, revive.y, 0, revive.y + revive.h);
      reviveGrad.addColorStop(0, '#a9f2cf');
      reviveGrad.addColorStop(1, '#39b985');
      ctx.save();
      ctx.globalAlpha = local * (rv.loading ? 0.72 : 1);
      fillRR(ctx, revive.x, revive.y, revive.w, revive.h, revive.h / 2, reviveGrad, 'rgba(214,255,236,0.65)', 2);
      const label = rv.loading ? t('reviveAdLoading') : t('reviveAd');
      iconPlay(ctx, revive.x + 56, revive.y + revive.h / 2, 0.95, '#0b2418');
      text(ctx, label, revive.x + revive.w / 2 + 12, revive.y + revive.h / 2, { size: 30, weight: '800', color: '#0b2418', maxWidth: revive.w - 130 });
      ctx.restore();
    }
    if (rv.note) {
      text(ctx, rv.note, cx, l.revive.y - 30, { size: 24, weight: '600', color: '#ffd0cc', maxWidth: card.w - 50 });
    }

    // 按钮
    const retry = l.retry;
    const home = l.home;
    const retryGrad = ctx.createLinearGradient(0, retry.y, 0, retry.y + retry.h);
    retryGrad.addColorStop(0, '#ffd98c');
    retryGrad.addColorStop(1, '#ff9e3d');
    fillRR(ctx, retry.x, retry.y, retry.w, retry.h, retry.h / 2, retryGrad, 'rgba(255,242,204,0.6)', 2);
    text(ctx, t('playAgain'), retry.x + retry.w / 2, retry.y + retry.h / 2, { size: 30, weight: '800', color: '#1b1409', maxWidth: retry.w - 24 });
    fillRR(ctx, home.x, home.y, home.w, home.h, home.h / 2, 'rgba(12,20,48,0.86)', 'rgba(126,146,214,0.42)', 2);
    text(ctx, t('backToTitle'), home.x + home.w / 2, home.y + home.h / 2, { size: 30, weight: '800', color: '#e9ecf7', maxWidth: home.w - 24 });
    ctx.restore();
  }

  // ---------------- 暂停 ----------------

  /** 对局右上角暂停按钮：圆角方框 + 暂停「Ⅱ」图标。 */
  private drawPauseButton(ctx: CanvasRenderingContext2D, s: UiState): void {
    const r = s.layout.gameplay.pause;
    fillRR(ctx, r.x, r.y, r.w, r.h, 24, 'rgba(7,13,34,0.78)', 'rgba(126,146,214,0.42)', 2);
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const barW = 12;
    const barH = 38;
    const barGap = 10;
    fillRR(ctx, cx - barGap / 2 - barW, cy - barH / 2, barW, barH, 4, '#ffe3ad');
    fillRR(ctx, cx + barGap / 2, cy - barH / 2, barW, barH, 4, '#ffe3ad');
  }

  private drawPause(ctx: CanvasRenderingContext2D, s: UiState): void {
    const safe = s.layout.safe;
    const cx = safe.x + safe.w / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(4,7,20,0.74)';
    ctx.fillRect(0, 0, W, H);
    // 继续前准备倒计时（3 → 2 → 1，期间对局仍冻结）
    if (s.resumeCountdown > 0) {
      const n = resumeCountdownNumber(s.resumeCountdown);
      const step = RESUME_COUNTDOWN_SEC / 3;
      const k = Math.max(0, Math.min(1, 1 - (s.resumeCountdown % step) / step));
      const scale = 0.78 + 0.28 * Math.sin(k * Math.PI * 0.9);
      text(ctx, t('pauseReady'), cx, safe.y + safe.h * 0.34, { size: 32, weight: '800', color: '#dbe1f4', shadow: true, maxWidth: safe.w - 30 });
      ctx.save();
      ctx.translate(cx, safe.y + safe.h * 0.46);
      ctx.scale(scale, scale);
      text(ctx, String(n), 0, 0, { size: 176, weight: '800', font: FONT_SERIF, color: GOLD_LIGHT, shadow: true });
      ctx.restore();
      ctx.restore();
      return;
    }
    const p = s.layout.pause;
    const card = p.card;
    fillRR(ctx, card.x, card.y, card.w, card.h, 30, 'rgba(9,15,36,0.92)', 'rgba(248,189,98,0.5)', 2.5);
    iconMoon(ctx, cx, card.y + 74, 0.9, GOLD);
    text(ctx, t('pauseTitle'), cx, card.y + 142, { size: 58, weight: '800', font: FONT_SERIF, color: GOLD_LIGHT, shadow: true, maxWidth: card.w - 40 });
    text(ctx, t('pauseHint'), cx, card.y + 194, { size: 24, weight: '600', color: '#dbe1f4', maxWidth: card.w - 40 });
    const res = p.resume;
    const resGrad = ctx.createLinearGradient(res.x, 0, res.x + res.w, 0);
    resGrad.addColorStop(0, '#ffd56b');
    resGrad.addColorStop(1, '#ff9e3d');
    fillRR(ctx, res.x, res.y, res.w, res.h, res.h / 2, resGrad, 'rgba(255,242,204,0.6)', 2);
    text(ctx, t('pauseResume'), res.x + res.w / 2, res.y + res.h / 2, { size: 32, weight: '800', color: '#1b1409', maxWidth: res.w - 24 });
    const rs = p.restart;
    fillRR(ctx, rs.x, rs.y, rs.w, rs.h, rs.h / 2, 'rgba(24,34,72,0.9)', 'rgba(143,230,255,0.5)', 2);
    text(ctx, t('pauseRestart'), rs.x + rs.w / 2, rs.y + rs.h / 2, { size: 30, weight: '800', color: '#e5f8ff', maxWidth: rs.w - 24 });
    const hm = p.home;
    fillRR(ctx, hm.x, hm.y, hm.w, hm.h, hm.h / 2, 'rgba(12,20,48,0.86)', 'rgba(126,146,214,0.42)', 2);
    text(ctx, t('pauseHome'), hm.x + hm.w / 2, hm.y + hm.h / 2, { size: 30, weight: '800', color: '#e9ecf7', maxWidth: hm.w - 24 });
    ctx.restore();
  }

  // ---------------- 飘字与屏幕反馈 ----------------

  private drawCallouts(ctx: CanvasRenderingContext2D, s: UiState): void {
    const safe = s.layout.safe;
    for (const c of s.callouts) {
      const k = Math.max(0, Math.min(1, c.age / c.life));
      const alpha = k < 0.75 ? 1 : Math.max(0, 1 - (k - 0.75) / 0.25);
      const scale = 0.8 + 0.25 * Math.min(1, c.age / 0.12);
      const x = Math.max(safe.x + 80, Math.min(safe.x + safe.w - 80, c.x));
      const y = Math.max(safe.y + 120, Math.min(safe.y + safe.h - 120, c.y - k * 60));
      const color =
        c.kind === 'block'
          ? '#bdf4ff'
          : c.kind === 'counter'
            ? '#ffe2a0'
            : c.kind === 'perfect'
              ? '#ffe6a0'
              : c.kind === 'slash'
                ? '#ffe7b8'
                : '#ff9a94';
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.font = `800 42px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(4,8,20,0.86)';
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = color;
      ctx.fillText(c.text, 0, 0);
      ctx.restore();
    }
  }

  private drawFx(ctx: CanvasRenderingContext2D, s: UiState): void {
    if (s.flash) {
      const k = Math.max(0, Math.min(1, 1 - s.flash.age / s.flash.duration));
      const colors: Record<string, string> = {
        white: '255,255,255',
        cyan: '130,235,255',
        gold: '255,205,110',
        red: '255,90,90',
      };
      ctx.fillStyle = `rgba(${colors[s.flash.kind]},${(0.26 * k).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (s.damageAge !== null) {
      const k = Math.max(0, Math.min(1, 1 - s.damageAge / 0.5));
      if (k > 0) {
        const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.62);
        g.addColorStop(0, 'rgba(180,10,30,0)');
        g.addColorStop(1, `rgba(180,10,30,${(0.5 * k).toFixed(3)})`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
    }
  }

  // ---------------- 通用图形 ----------------

  private drawTitle(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, light = '#ffe3a8'): void {
    ctx.save();
    ctx.font = `800 ${size}px ${FONT_SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.72)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 5;
    const g = ctx.createLinearGradient(0, y - size * 0.55, 0, y + size * 0.5);
    g.addColorStop(0, light);
    g.addColorStop(0.5, '#ffcc74');
    g.addColorStop(1, '#ef9440');
    ctx.fillStyle = g;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  private drawIcon(ctx: CanvasRenderingContext2D, name: 'dagger' | 'shield' | 'sword' | 'moon', x: number, y: number, s: number, color: string): void {
    if (name === 'dagger') iconDagger(ctx, x, y, s / 32, color);
    else if (name === 'shield') iconShield(ctx, x, y, s / 32, color);
    else if (name === 'moon') iconMoon(ctx, x, y, s / 32, color);
    else {
      // 竖劈剑：直剑 + 护手，风格与匕首相近
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s / 32, s / 32);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.lineTo(8, -14);
      ctx.lineTo(5, 10);
      ctx.lineTo(-5, 10);
      ctx.lineTo(-8, -14);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(0, -27);
      ctx.lineTo(4, -13);
      ctx.lineTo(2, 8);
      ctx.lineTo(0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      rr(ctx, -17, 10, 34, 7, 3.5);
      ctx.fill();
      rr(ctx, -4, 17, 8, 13, 2.5);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 33, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
