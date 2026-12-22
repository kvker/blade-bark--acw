/** 抖音小站 Canvas HUD：所有菜单、HUD、结算、暂停遮罩与反馈都画在固定 720×1560 离屏 CanvasTexture 上。 */
import * as THREE from 'three';
import type { GameSnapshot, LossReason, Outcome, Phase, SwordDirection } from '../../../src/game/types';
import { SWORD_ATTACK_DIRECTION, SWORD_ATTACK_WEAPON } from '../../../src/game/types';
import { DIFFICULTY_ORDER, SWORDPLAY_HP_TIERS, swordplayEnemyHpFor, type DifficultyId, type DurationSec, type GameMode } from '../../../src/game/difficulty';
import type { BestRecord } from '../platform/archive';
import { t } from './zh';
import { NOTE_FONT_SIZE, NOTE_LINE_HEIGHT, type UiCircle, type UiLayout, type UiRect } from './layout';
import { LOCKED_MODE, VARIANT, VARIANT_COPY } from '../variant';

export interface Callout {
  kind: 'block' | 'counter' | 'perfect' | 'slash' | 'hit';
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

export interface SwordplayResultView {
  enemyHp: number;
  enemyMaxHp: number;
  hearts: number;
  maxHearts: number;
  parries: number;
  blocks: number;
  strikes: number;
  damageDealt: number;
}

export interface ResultView {
  victory: boolean;
  outcome: Outcome;
  lossReason: LossReason | null;
  /** 经典 / 狂暴：格挡数；剑斗：精准化解数（parries） */
  blocks: number;
  /** 经典 / 狂暴：抢攻数；剑斗：连斩命中数（strikes） */
  counters: number;
  survivedMs: number;
  best: BestRecord;
  improved: boolean;
  difficulty: DifficultyId;
  durationSec: DurationSec;
  mode: GameMode;
  swordplay: SwordplayResultView | null;
  age: number;
}

export interface UiState {
  scene: 'feed' | 'detail';
  phase: Phase;
  layout: UiLayout;
  mode: GameMode;
  difficulty: DifficultyId;
  durationSec: DurationSec;
  snapshot: GameSnapshot;
  /** Feed 钩子阶段：经典 0/1；狂暴=连斩次数；剑斗 0=化解 / 1=破绽出击 */
  feedStage: number;
  countdownNumber: number;
  countdownAge: number;
  countdownGo: boolean;
  goAge: number;
  paused: boolean;
  /** 暂停后继续 / 开局准备的 3-2-1 倒计时（秒，0 = 不显示） */
  resumeCountdown: number;
  resumeCountdownNumber: number;
  resumeCountdownAge: number;
  resultVisible: boolean;
  result: ResultView | null;
  callouts: Callout[];
  flash: FlashState | null;
  damageAge: number | null;
  hintAge: number;
  strikePressed: boolean;
  blockPressed: boolean;
  timeNow: number;
  archiveReady: boolean;
}

const W = 720;
const H = 1560;
const GOLD = '#f8bd62';
const GOLD_LIGHT = '#ffe1a3';
const CYAN = '#8fe6ff';
const NAVY = '#070d20';
const MUTED = '#aeb9dc';
const RED = '#ff7d78';
const FONT_SERIF = 'Georgia, "Times New Roman", "Songti SC", "STSong", "Noto Serif CJK SC", serif';
const FONT_UI = '"Helvetica Neue", Arial, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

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
const DIFF_NAME_KEY: Record<DifficultyId, string> = { easy: 'diffEasy', normal: 'diffNormal', hard: 'diffHard', hell: 'diffHell' };
const TIME_OPTIONS: Array<{ sec: DurationSec; name: string; sub: string }> = [
  { sec: 30, name: 'time30', sub: 'time30Sub' },
  { sec: 60, name: 'time60', sub: 'time60Sub' },
  { sec: 120, name: 'time120', sub: 'time120Sub' },
  { sec: 300, name: 'time300', sub: 'time300Sub' },
];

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

function fillRR(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient, stroke?: string, lw = 2): void {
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
  // 乘上外层 globalAlpha（如结算淡入 fadeK），不被文字覆盖成 1
  ctx.globalAlpha = ctx.globalAlpha * (opts.alpha ?? 1);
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

/** 中文不能出现在行首的标点（避头） */
const NO_LINE_START = /^[，。；：！？、）》」』】)）.·]$/;

/** 按子句边界切分（保留句末标点），用于中文说明/最佳记录换行，避免拆词与孤字。 */
function splitClauses(str: string): string[] {
  return (str.match(/[^，。；：！？]+[，。；：！？]?/g) ?? [str]).map((c) => c.trim()).filter(Boolean);
}

/** 子句贪心拼行：整句优先；单个子句超宽时才逐字换行并避头（数字+单位不拆开）。 */
function wrapClauses(ctx: CanvasRenderingContext2D, segments: string[], maxWidth: number, font: string, separator = ''): string[] {
  ctx.save();
  ctx.font = font;
  const lines: string[] = [];
  let line = '';
  const flush = () => {
    if (line.trim()) lines.push(line.trimEnd());
    line = '';
  };
  for (const raw of segments) {
    const seg = raw.trim();
    if (!seg) continue;
    const candidate = line ? line + separator + seg : seg;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
      continue;
    }
    flush();
    if (ctx.measureText(seg).width <= maxWidth) {
      line = seg;
      continue;
    }
    // 单子句超宽：按「数字/字母串（可带单位）+ 单字」切，行首不放标点
    const parts = seg.match(/[A-Za-z0-9%./+-]+(?:秒|滴血)?|[^A-Za-z0-9%./+-]/g) ?? [seg];
    let cur = '';
    for (const part of parts) {
      if (part === ' ' && !cur) continue;
      const test = cur + part;
      if (cur && ctx.measureText(test).width > maxWidth && !NO_LINE_START.test(part)) {
        flush();
        line = part === ' ' ? '' : part;
        cur = line;
      } else {
        cur = test;
      }
    }
    line = cur;
  }
  flush();
  ctx.restore();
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
  const r = Math.max(c.r + 12, 44 + 12);
  return dx * dx + dy * dy <= r * r;
}

// ---------------- 图标（全部 Canvas 路径绘制，不依赖字体/emoji） ----------------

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
  const shape = () => {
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

function iconHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, filled: boolean): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.bezierCurveTo(-22, -2, -20, -20, -10, -20);
  ctx.bezierCurveTo(-4, -20, 0, -15, 0, -10);
  ctx.bezierCurveTo(0, -15, 4, -20, 10, -20);
  ctx.bezierCurveTo(20, -20, 22, -2, 0, 14);
  ctx.closePath();
  if (filled) {
    const g = ctx.createLinearGradient(0, -18, 0, 14);
    g.addColorStop(0, '#ff9aa0');
    g.addColorStop(1, '#e6455f');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,214,0.85)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(18,26,52,0.7)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,160,200,0.55)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  ctx.restore();
}

function iconArrow(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string, rotationDeg = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotationDeg * Math.PI) / 180);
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

function drawVignette(ctx: CanvasRenderingContext2D, alpha = 0.55): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `rgba(4,7,20,${alpha * 0.85})`);
  g.addColorStop(0.32, 'rgba(4,7,20,0)');
  g.addColorStop(0.68, 'rgba(4,7,20,0)');
  g.addColorStop(1, `rgba(4,7,20,${alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** 菜单 / Feed 的整屏半透明深色蒙板（覆盖 720×1560 全画布，不再只在安全区里画圆角面板）。 */
function drawScreenMask(ctx: CanvasRenderingContext2D, topAlpha: number, midAlpha: number, bottomAlpha: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `rgba(5,10,26,${topAlpha})`);
  g.addColorStop(0.45, `rgba(5,10,26,${midAlpha})`);
  g.addColorStop(1, `rgba(5,10,26,${bottomAlpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

interface FeedHookView {
  status: string;
  tone: 'cyan' | 'gold';
  icon: 'shield' | 'dagger';
  title: string;
  sub: string;
}

/** Feed 首屏单击钩子（三版各配一个；完整版沿用经典钩子）。 */
export function feedHookView(stage: number): FeedHookView {
  if (VARIANT === 'frenzy') {
    const combo = Math.max(0, Math.floor(stage));
    return {
      status: combo > 0 ? `连段狂潮 ×${combo}` : '连段狂潮',
      tone: 'gold',
      icon: 'dagger',
      title: '点按抢攻',
      sub: combo > 0 ? `连斩 ×${combo} · 越斩越快` : '快刀连斩，以攻止攻',
    };
  }
  if (VARIANT === 'swordplay') {
    if (stage > 0) {
      return { status: '破绽出现！', tone: 'gold', icon: 'dagger', title: '点按出击', sub: '硬直只有一瞬' };
    }
    return { status: '剑招来袭', tone: 'cyan', icon: 'shield', title: '点按化解', sub: '看准剑招，精准化解' };
  }
  return stage === 0
    ? { status: '刺击来袭', tone: 'cyan', icon: 'shield', title: '点按格挡', sub: '举起木盾' }
    : { status: '竖劈来袭', tone: 'gold', icon: 'dagger', title: '点按出刀', sub: '看准竖劈前摇' };
}

// ---------------- HUD 渲染器 ----------------

export class HudRenderer {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.OrthographicCamera;
  private lastKey = '';

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('HUD 2D context unavailable');
    this.ctx = ctx;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 5);
    this.camera.position.z = 1;
    const mat = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false, depthWrite: false });
    mat.name = 'hud_overlay';
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  private keyOf(s: UiState): string {
    const snap = s.snapshot;
    const calloutKey = s.callouts.map((c) => `${c.kind}:${c.text}@${Math.round(c.age * 20)}/${c.x.toFixed(0)},${c.y.toFixed(0)}`).join('|');
    const flashKey = s.flash ? `${s.flash.kind}:${Math.round(s.flash.age * 30)}` : '';
    const damageKey = s.damageAge === null ? '' : `${Math.round(s.damageAge * 30)}`;
    const resultKey = s.result
      ? `${s.result.mode}:${s.result.victory}:${s.result.blocks}:${s.result.counters}:${s.result.survivedMs.toFixed(0)}:${s.result.improved}:${s.result.swordplay?.damageDealt ?? ''}:${Math.min(12, Math.round(Math.min(1, s.result.age / 0.28) * 12))}`
      : '';
    const progress = snap.duration > 0 ? Math.round((Math.max(0, snap.remaining) / snap.duration) * 100) : 0;
    const sw = snap.swordplay;
    const swKey = sw
      ? [
          sw.enemyHp,
          sw.enemyMaxHp,
          sw.hearts,
          Math.round((sw.staggerRemaining ?? 0) * 40),
          Math.round((sw.staggerTotal ?? 0) * 20),
          sw.parries,
          sw.strikes,
        ].join(',')
      : '';
    return [
      s.scene,
      s.phase,
      s.mode,
      s.difficulty,
      s.durationSec,
      s.feedStage,
      s.countdownNumber,
      s.countdownGo,
      Math.round(s.countdownAge * 16),
      Math.round(s.goAge * 16),
      s.paused,
      Math.round(s.resumeCountdown * 24),
      s.resumeCountdownNumber,
      Math.round(s.resumeCountdownAge * 16),
      s.resultVisible,
      resultKey,
      s.snapshot.phase,
      progress,
      Math.round(Math.max(0, s.snapshot.remaining) * 10),
      s.snapshot.score.blocks,
      s.snapshot.score.counters,
      s.snapshot.enemy.state,
      s.snapshot.enemy.attack ?? '',
      s.snapshot.enemy.variant ?? '',
      swKey,
      s.snapshot.lossReason ?? '',
      s.snapshot.outcome ?? '',
      Math.round(s.hintAge * 10),
      s.strikePressed,
      s.blockPressed,
      calloutKey,
      flashKey,
      damageKey,
      JSON.stringify(s.layout.safe),
      s.layout.avoid.length,
      s.archiveReady,
    ].join(';');
  }

  draw(s: UiState): void {
    const key = this.keyOf(s);
    if (key === this.lastKey) return;
    this.lastKey = key;
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (s.scene === 'feed') {
      this.drawFeed(ctx, s);
      this.drawCallouts(ctx, s);
      this.drawFx(ctx, s);
      this.texture.needsUpdate = true;
      return;
    }
    if (s.phase === 'menu' || s.snapshot.phase === 'menu') this.drawMenu(ctx, s);
    else if (s.resultVisible && s.result) this.drawResult(ctx, s);
    else if (s.snapshot.phase === 'result') {
      ctx.fillStyle = 'rgba(4,7,20,0.28)';
      ctx.fillRect(0, 0, W, H);
    } else this.drawGameplay(ctx, s);
    this.drawCallouts(ctx, s);
    this.drawFx(ctx, s);
    if (s.paused && s.scene === 'detail' && (s.phase === 'playing' || s.phase === 'countdown')) this.drawPause(ctx, s);
    this.texture.needsUpdate = true;
  }

  composite(renderer: THREE.WebGLRenderer): void {
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = true;
  }

  // ---------------- Feed ----------------

  private drawFeed(ctx: CanvasRenderingContext2D, s: UiState): void {
    const l = s.layout.feed;
    const safe = s.layout.safe;
    const cx = safe.x + safe.w / 2;
    const copy = LOCKED_MODE ? VARIANT_COPY[LOCKED_MODE] : null;
    drawScreenMask(ctx, 0.7, 0.46, 0.78);

    text(ctx, copy ? copy.eyebrow : t('tagline'), cx, l.eyebrowY, { size: 26, weight: '600', color: GOLD, shadow: true, maxWidth: safe.w - 16 });
    const feedTitle = t('logoMain');
    this.drawTitle(ctx, feedTitle, cx, l.titleY, Math.min(62, safe.w / (feedTitle.length > 8 ? 9 : 8.6)), '#ffe3a8', safe.w - 20);
    text(ctx, copy ? copy.desc : t('menuDesc'), cx, l.descY, { size: 22, color: '#e6e2d6', shadow: true, maxWidth: safe.w - 20 });

    const hook = feedHookView(s.feedStage);
    const accent = hook.tone === 'cyan' ? CYAN : GOLD_LIGHT;
    const border = hook.tone === 'cyan' ? 'rgba(143,230,255,0.72)' : 'rgba(248,189,98,0.8)';
    fillRR(ctx, safe.x + 10, l.statusY - 28, safe.w - 20, 56, 28, 'rgba(8,14,36,0.86)', 'rgba(128,150,220,0.38)', 2);
    text(ctx, hook.status, cx, l.statusY, {
      size: 26,
      weight: '700',
      color: hook.tone === 'cyan' ? CYAN : GOLD_LIGHT,
      maxWidth: safe.w - 40,
    });

    const tap = l.tap;
    const grad = ctx.createLinearGradient(0, tap.y, 0, tap.y + tap.h);
    grad.addColorStop(0, 'rgba(16,28,60,0.92)');
    grad.addColorStop(1, 'rgba(7,13,32,0.94)');
    fillRR(ctx, tap.x, tap.y, tap.w, tap.h, 26, grad, border, 3);
    this.drawIcon(ctx, hook.icon, tap.x + 86, tap.y + tap.h / 2, 28, accent);
    text(ctx, hook.title, tap.x + tap.w / 2 + 32, tap.y + tap.h / 2 - 10, {
      size: 36,
      weight: '800',
      color: hook.tone === 'cyan' ? '#e8fbff' : '#fff2d6',
      maxWidth: tap.w - 170,
    });
    text(ctx, hook.sub, tap.x + tap.w / 2 + 32, tap.y + tap.h / 2 + 27, {
      size: 22,
      color: MUTED,
      maxWidth: tap.w - 170,
    });
    text(ctx, copy ? copy.footer : '完整对决：经典 · 狂暴 · 剑斗', cx, l.footerY, { size: 22, color: 'rgba(190,204,238,0.86)' });
  }

  // ---------------- 菜单 ----------------

  private drawMenu(ctx: CanvasRenderingContext2D, s: UiState): void {
    const m = s.layout.menu;
    const safe = s.layout.safe;
    const cx = safe.x + safe.w / 2;
    const k = Math.max(0.72, Math.min(1, safe.h / 880));
    const sword = s.mode === 'swordplay';
    const copy = LOCKED_MODE ? VARIANT_COPY[LOCKED_MODE] : null;
    // 整屏半透明深色蒙板（不再只是安全区内的圆角面板）
    drawScreenMask(ctx, 0.66, 0.44, 0.74);

    text(ctx, copy ? copy.eyebrow : t('tagline'), cx, m.eyebrowY, { size: 24 * k + 2, color: GOLD, weight: '600', shadow: true, maxWidth: safe.w - 16 });
    const menuTitle = t('logoMain');
    this.drawTitle(ctx, menuTitle, cx, m.titleY, Math.min(66 * k, safe.w / (menuTitle.length > 8 ? 9 : 8)), '#ffe3a8', safe.w - 20);
    text(ctx, copy ? copy.desc : t('menuDesc'), cx, m.descY, { size: 21 * k + 1, color: '#ece8dc', shadow: true, maxWidth: safe.w - 20 });

    // 规则卡（对齐核心版）：顺序左「竖劈/点按出刀」右「刺击/点按举盾」（剑斗为左侧短刀/右侧盾牌），
    // 图标是「敌人招式圆徽章 → 你的应对圆徽章」：竖劈=剑尖朝下，刺击=横剑，应对=匕首/盾牌。
    const ruleCards = sword
      ? [
          { rect: m.cards[0], enemy: 'chop' as const, hero: 'strike' as const, title: t('swordRule1Main'), sub: t('swordRule1Sub'), border: 'rgba(255,200,120,0.26)' },
          { rect: m.cards[1], enemy: 'thrust' as const, hero: 'block' as const, title: t('swordRule2Main'), sub: t('swordRule2Sub'), border: 'rgba(150,215,255,0.24)' },
        ]
      : [
          { rect: m.cards[0], enemy: 'chop' as const, hero: 'strike' as const, title: t('rule2Main'), sub: t('rule2Sub'), border: 'rgba(255,200,120,0.26)' },
          { rect: m.cards[1], enemy: 'thrust' as const, hero: 'block' as const, title: t('rule1Main'), sub: t('rule1Sub'), border: 'rgba(150,215,255,0.24)' },
        ];
    for (const card of ruleCards) {
      fillRR(ctx, card.rect.x, card.rect.y, card.rect.w, card.rect.h, 20, 'rgba(10,17,42,0.88)', card.border, 2);
      const midY = card.rect.y + card.rect.h / 2;
      const r = Math.max(14, Math.min(18, card.rect.h * 0.21));
      const bx = card.rect.x + 12 + r;
      const heroX = bx + 2 * r + 26;
      this.drawBadge(ctx, bx, midY, r, 'enemy', card.enemy);
      iconArrow(ctx, (bx + heroX) / 2, midY, 0.4, 'rgba(200,212,255,0.55)');
      this.drawBadge(ctx, heroX, midY, r, 'hero', card.hero);
      const tx = heroX + r + 10;
      const tw = Math.max(40, card.rect.x + card.rect.w - 10 - tx);
      text(ctx, card.title, tx, midY - 12, { size: Math.min(23, tw / 4.6), weight: '800', color: '#fff4dc', align: 'left', maxWidth: tw });
      text(ctx, card.sub, tx, midY + 14, { size: Math.min(17, tw / 6.2), weight: '600', color: MUTED, align: 'left', maxWidth: tw });
    }

    // 首页玩法说明（单模式版补回；完整版无此行）
    if (m.noteLines > 0) {
      const noteText = sword ? t('swordRuleNote') : t('ruleNote');
      const lines = wrapClauses(ctx, splitClauses(noteText), safe.w - 28, `500 ${NOTE_FONT_SIZE}px ${FONT_UI}`);
      const startY = m.noteY + Math.max(0, (m.noteLines - lines.length) * NOTE_LINE_HEIGHT) / 2;
      lines.forEach((line, i) => {
        text(ctx, line, cx, startY + (i + 0.5) * NOTE_LINE_HEIGHT, { size: NOTE_FONT_SIZE, weight: '500', color: '#c3cae4', maxWidth: safe.w - 20 });
      });
    }

    // 玩法模式：仅完整版显示（单模式版已锁定，不画这一行）
    if (m.modeButtons.length > 0) {
      text(ctx, t('modeLabel'), cx, m.modeLabelY, { size: 23 * k + 2, weight: '700', color: MUTED });
      const modes: Array<{ id: GameMode; label: string; sub: string }> = [
        { id: 'classic', label: t('modeClassic'), sub: t('modeClassicSub') },
        { id: 'frenzy', label: t('modeFrenzyShort'), sub: t('modeFrenzySub') },
        { id: 'swordplay', label: t('modeSwordplay'), sub: t('modeSwordplaySub') },
      ];
      modes.forEach((mode, i) => {
        const r = m.modeButtons[i];
        const active = mode.id === s.mode;
        const accent = mode.id === 'frenzy' ? '#ff9a8a' : mode.id === 'swordplay' ? '#c9a6ff' : GOLD;
        const fill = active ? 'rgba(44,34,62,0.92)' : 'rgba(12,20,48,0.78)';
        const stroke = active ? accent : 'rgba(126,146,214,0.3)';
        fillRR(ctx, r.x, r.y, r.w, r.h, 18, fill, stroke, active ? 3.5 : 2);
        text(ctx, mode.label, r.x + r.w / 2, r.y + r.h * 0.38, { size: 23 * k + 2, weight: '800', color: active ? '#fff3d0' : '#e8e8ee', maxWidth: r.w - 8 });
        text(ctx, mode.sub, r.x + r.w / 2, r.y + r.h * 0.72, { size: 14 * k + 3, weight: '600', color: active ? '#ffe6b0' : '#8f9bc0', maxWidth: r.w - 8 });
        if (active) fillRR(ctx, r.x + r.w * 0.3, r.y + r.h - 10, r.w * 0.4, 4, 2, accent);
      });
    }

    // 难度
    text(ctx, t('difficultyLabel'), cx, m.diffLabelY, { size: 23 * k + 2, weight: '700', color: MUTED });
    const diffs: Array<{ id: DifficultyId; label: string; sub: string }> = [
      { id: 'easy', label: t('diffEasy'), sub: t('diffEasySub') },
      { id: 'normal', label: t('diffNormal'), sub: t('diffNormalSub') },
      { id: 'hard', label: t('diffHard'), sub: t('diffHardSub') },
      { id: 'hell', label: t('diffHell'), sub: t('diffHellSub') },
    ];
    diffs.forEach((d, i) => {
      const r = m.diffButtons[i];
      const active = d.id === s.difficulty;
      const fill = active ? 'rgba(54,42,18,0.88)' : 'rgba(12,20,48,0.78)';
      const stroke = active ? GOLD : 'rgba(126,146,214,0.3)';
      fillRR(ctx, r.x, r.y, r.w, r.h, 18, fill, stroke, active ? 3.5 : 2);
      text(ctx, d.label, r.x + r.w / 2, r.y + r.h * 0.38, { size: 22 * k + 3, weight: '800', color: active ? '#fff3d0' : '#e8e8ee' });
      text(ctx, d.sub, r.x + r.w / 2, r.y + r.h * 0.72, { size: 14 * k + 3, weight: '600', color: active ? GOLD_LIGHT : '#8f9bc0', maxWidth: r.w - 6 });
      if (active) fillRR(ctx, r.x + r.w * 0.32, r.y + r.h - 10, r.w * 0.36, 4, 2, GOLD);
    });

    // 第二行：经典/狂暴 = 回合时长；剑斗 = BOSS 血量（10/20/40/100 滴血）
    text(ctx, sword ? t('durationLabelSwordplay') : t('durationLabel'), cx, m.timeLabelY, { size: 23 * k + 2, weight: '700', color: MUTED });
    TIME_OPTIONS.forEach((opt, i) => {
      const r = m.timeButtons[i];
      const active = opt.sec === s.durationSec;
      const fill = active ? (sword ? 'rgba(52,26,58,0.9)' : 'rgba(16,44,62,0.9)') : 'rgba(12,20,48,0.78)';
      const stroke = active ? (sword ? '#ff9aa8' : CYAN) : 'rgba(126,146,214,0.3)';
      fillRR(ctx, r.x, r.y, r.w, r.h, 18, fill, stroke, active ? 3.5 : 2);
      const label = sword ? String(swordplayEnemyHpFor(opt.sec)) : t(opt.name);
      const sub = sword ? t('hpUnit') : t(opt.sub);
      text(ctx, label, r.x + r.w / 2, r.y + r.h * 0.38, { size: 24 * k + 3, weight: '800', color: active ? '#eefcff' : '#e8e8ee' });
      text(ctx, sub, r.x + r.w / 2, r.y + r.h * 0.72, { size: 14 * k + 3, weight: '600', color: active ? (sword ? '#ffc2c8' : CYAN) : '#8f9bc0' });
      if (active) fillRR(ctx, r.x + r.w * 0.32, r.y + r.h - 10, r.w * 0.36, 4, 2, sword ? '#ff9aa8' : CYAN);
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
    text(ctx, t('start'), cx - 14, start.y + start.h / 2 - 1, { size: 32, weight: '800', color: '#1b1409' });
    iconArrow(ctx, start.x + start.w - 64, start.y + start.h / 2, 0.85, '#1b1409');

    // 规则行：剑斗写明当前 BOSS 血量档与「不计时、至死方休」
    const hp = swordplayEnemyHpFor(s.durationSec);
    const rule = sword ? t('roundRuleSwordplay').replace('{hp}', String(hp)) : t('roundRule');
    text(ctx, rule, cx, m.footerY, { size: 19, color: '#d4d7e6', maxWidth: safe.w });
  }

  // ---------------- 暂停遮罩 ----------------

  private drawPause(ctx: CanvasRenderingContext2D, s: UiState): void {
    const p = s.layout.pause;
    const cx = s.layout.safe.x + s.layout.safe.w / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(4,7,20,0.82)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    fillRR(ctx, p.card.x, p.card.y, p.card.w, p.card.h, 30, 'rgba(9,15,36,0.94)', 'rgba(248,189,98,0.4)', 2.5);
    text(ctx, t('pauseTitle'), cx, p.titleY, { size: 56, weight: '800', font: FONT_SERIF, color: GOLD_LIGHT, shadow: true, maxWidth: p.card.w - 40 });
    text(ctx, t('pauseHint'), cx, p.hintY, { size: 23, color: '#d6d9e6', maxWidth: p.card.w - 40 });

    const resume = p.resume;
    const rg = ctx.createLinearGradient(0, resume.y, 0, resume.y + resume.h);
    rg.addColorStop(0, '#ffd98c');
    rg.addColorStop(1, '#ff9e3d');
    fillRR(ctx, resume.x, resume.y, resume.w, resume.h, resume.h / 2, rg, 'rgba(255,242,204,0.6)', 2);
    text(ctx, t('pauseResume'), resume.x + resume.w / 2, resume.y + resume.h / 2, { size: 32, weight: '800', color: '#1b1409' });

    fillRR(ctx, p.restart.x, p.restart.y, p.restart.w, p.restart.h, p.restart.h / 2, 'rgba(16,26,58,0.9)', 'rgba(126,146,214,0.45)', 2);
    text(ctx, t('pauseRestart'), p.restart.x + p.restart.w / 2, p.restart.y + p.restart.h / 2, { size: 29, weight: '800', color: '#e9ecf7' });

    fillRR(ctx, p.home.x, p.home.y, p.home.w, p.home.h, p.home.h / 2, 'rgba(12,20,48,0.86)', 'rgba(126,146,214,0.42)', 2);
    text(ctx, t('backToTitle'), p.home.x + p.home.w / 2, p.home.y + p.home.h / 2, { size: 29, weight: '800', color: '#e9ecf7' });
  }

  // ---------------- 对局 ----------------

  private drawPauseButton(ctx: CanvasRenderingContext2D, c: UiCircle): void {
    ctx.save();
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8,14,36,0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(126,146,214,0.42)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#f2f0e8';
    const bw = c.r * 0.2;
    const bh = c.r * 0.62;
    fillRR(ctx, c.x - bw * 1.15, c.y - bh / 2, bw, bh, 3, '#f2f0e8');
    fillRR(ctx, c.x + bw * 0.15, c.y - bh / 2, bw, bh, 3, '#f2f0e8');
    ctx.restore();
  }

  private drawGameplay(ctx: CanvasRenderingContext2D, s: UiState): void {
    const g = s.layout.gameplay;
    const safe = s.layout.safe;
    const snap = s.snapshot;
    const cx = safe.x + safe.w / 2;
    const sword = s.mode === 'swordplay' && !!snap.swordplay;
    drawVignette(ctx, 0.36);
    this.drawPauseButton(ctx, g.pause);

    // 暂停后继续 / 准备倒计时：冻结对局，只显示 3-2-1 大数字
    if (s.resumeCountdown > 0) {
      const total = Math.max(0.1, 1.5);
      const k = Math.max(0, Math.min(1, 1 - ((s.resumeCountdown % 0.5) || 0.5) / 0.5));
      void total;
      const scale = 0.78 + 0.28 * Math.sin(Math.min(1, k) * Math.PI * 0.9);
      ctx.save();
      ctx.translate(cx, safe.y + safe.h * 0.42);
      ctx.scale(scale, scale);
      text(ctx, String(s.resumeCountdownNumber), 0, 0, { size: 176, weight: '800', font: FONT_SERIF, color: GOLD_LIGHT, shadow: true });
      ctx.restore();
      return;
    }

    if (snap.phase === 'countdown') {
      const remaining = Math.max(0, 1.5 - snap.phaseTime);
      const k = Math.max(0, Math.min(1, 1 - (remaining % 0.5) / 0.5));
      const scale = 0.78 + 0.28 * Math.sin(Math.min(1, k) * Math.PI * 0.9);
      ctx.save();
      ctx.translate(cx, safe.y + safe.h * 0.42);
      ctx.scale(scale, scale);
      text(ctx, String(s.countdownNumber), 0, 0, { size: 176, weight: '800', font: FONT_SERIF, color: GOLD_LIGHT, shadow: true });
      ctx.restore();
      return;
    }

    if (sword) this.drawSwordplayHud(ctx, s);
    else this.drawClassicHud(ctx, s);

    // 开始！提示
    if (s.countdownGo) {
      const alpha = Math.max(0, 1 - s.goAge / 0.72);
      text(ctx, t('go'), cx, safe.y + safe.h * 0.42, { size: 120, weight: '800', font: FONT_SERIF, color: '#ffe2a0', alpha, shadow: true, maxWidth: safe.w - 20 });
    }
  }

  private drawClassicHud(ctx: CanvasRenderingContext2D, s: UiState): void {
    const g = s.layout.gameplay;
    const safe = s.layout.safe;
    const snap = s.snapshot;
    const cx = safe.x + safe.w / 2;

    // 顶部倒计时
    const urgent = snap.phase === 'playing' && snap.remaining <= 5;
    fillRR(ctx, g.timer.x, g.timer.y, g.timer.w, g.timer.h, 28, 'rgba(7,13,34,0.82)', 'rgba(126,146,214,0.34)', 2);
    iconMoon(ctx, g.timer.x + 46, g.timer.y + 34, 0.46, GOLD);
    const seconds = Math.max(0, Math.ceil(Math.max(0, snap.remaining) - 0.0001));
    text(ctx, String(seconds), cx - 10, g.timer.y + 33, { size: 44, weight: '800', color: urgent ? '#ffb3ad' : '#fff5df', font: FONT_SERIF });
    text(ctx, t('resultSeconds'), cx + 46, g.timer.y + 40, { size: 22, color: MUTED });
    const barX = g.timer.x + 20;
    const barY = g.timer.y + 66;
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

    // 分数 chips
    const chips = [
      { icon: 'shield', label: `${t('hudBlocks')} ${snap.score.blocks}`, color: CYAN },
      { icon: 'dagger', label: `${t('hudCounters')} ${snap.score.counters}`, color: GOLD_LIGHT },
    ] as const;
    chips.forEach((chip, i) => {
      const r = g.chips[i];
      fillRR(ctx, r.x, r.y, r.w, r.h, 18, 'rgba(8,14,36,0.78)', 'rgba(126,146,214,0.3)', 2);
      this.drawIcon(ctx, chip.icon, r.x + 24, r.y + r.h / 2, 11, chip.color);
      text(ctx, chip.label, r.x + 42, r.y + r.h / 2, { size: 19, weight: '700', color: '#f2f0e8', align: 'left', maxWidth: r.w - 48 });
    });
    const diffChip = g.chips[2];
    fillRR(ctx, diffChip.x, diffChip.y, diffChip.w, diffChip.h, 18, 'rgba(8,14,36,0.78)', 'rgba(126,146,214,0.3)', 2);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(diffChip.x + 22, diffChip.y + diffChip.h / 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    const diffLabel = s.mode === 'frenzy' ? `${t('modeFrenzyShort')} · ${t(DIFF_NAME_KEY[s.difficulty])}` : t(DIFF_NAME_KEY[s.difficulty]);
    text(ctx, diffLabel, diffChip.x + diffChip.w / 2 + 10, diffChip.y + diffChip.h / 2, { size: 18, weight: '700', color: '#f2f0e8', maxWidth: diffChip.w - 34 });

    // 操作提示
    const hintAlpha = Math.max(0.18, 1 - Math.max(0, s.hintAge - 5.5) * 0.6);
    fillRR(ctx, g.hint.x, g.hint.y, g.hint.w, g.hint.h, g.hint.h / 2, `rgba(7,13,34,${0.64 * hintAlpha})`, `rgba(126,146,214,${0.24 * hintAlpha})`, 1.5);
    text(ctx, t('hudHint'), cx, g.hint.y + g.hint.h / 2, { size: 21, color: '#dbe1f4', alpha: hintAlpha, maxWidth: g.hint.w - 10 });

    // 底部左右两键（中心位于 25% / 75%）
    this.drawControl(ctx, g.strike, 'strike', s.strikePressed, snap.player.thrust !== null, false);
    this.drawControl(ctx, g.block, 'block', s.blockPressed || snap.player.blocking, false, false);
  }

  private drawSwordplayHud(ctx: CanvasRenderingContext2D, s: UiState): void {
    const g = s.layout.gameplay;
    const safe = s.layout.safe;
    const snap = s.snapshot;
    const sw = snap.swordplay!;
    const cx = safe.x + safe.w / 2;
    const hpRect = g.swordHp;

    // BOSS 血量面板：THE VAMPIRE + 数字 + 带 10 等分刻度的血条（不计时）
    fillRR(ctx, hpRect.x, hpRect.y, hpRect.w, hpRect.h, 26, 'rgba(7,13,34,0.84)', 'rgba(248,189,98,0.34)', 2);
    text(ctx, t('swordEnemyLabel'), hpRect.x + 20, hpRect.y + 24, { size: 21, weight: '800', color: GOLD, align: 'left' });
    text(ctx, `${sw.enemyHp} / ${sw.enemyMaxHp}`, hpRect.x + hpRect.w - 20, hpRect.y + 24, { size: 22, weight: '800', color: '#fff1dc', align: 'right' });
    const barX = hpRect.x + 18;
    const barY = hpRect.y + 44;
    const barW = hpRect.w - 36;
    const barH = 26;
    fillRR(ctx, barX, barY, barW, barH, 9, 'rgba(255,255,255,0.1)');
    const ratio = sw.enemyMaxHp > 0 ? Math.max(0, Math.min(1, sw.enemyHp / sw.enemyMaxHp)) : 0;
    if (ratio > 0.001) {
      const hg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      hg.addColorStop(0, '#ff7d6a');
      hg.addColorStop(0.55, '#ff9d4d');
      hg.addColorStop(1, '#ffd27a');
      fillRR(ctx, barX, barY, Math.max(8, barW * ratio), barH, 9, hg);
    }
    // 10 等分刻度
    ctx.save();
    for (let i = 1; i < 10; i++) {
      const tx = barX + (barW * i) / 10;
      ctx.strokeStyle = 'rgba(6,10,24,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx, barY + 3);
      ctx.lineTo(tx, barY + barH - 3);
      ctx.stroke();
    }
    ctx.restore();

    // 心数（固定 3 颗，被打掉变空心）
    const hearts = g.swordHearts;
    for (let i = 0; i < sw.maxHearts; i++) {
      const hx = hearts.x + 24 + i * 40;
      iconHeart(ctx, hx, hearts.y + hearts.h / 2 + 2, 1.0, i < sw.hearts);
    }

    // 出招方向提示（剑 / 盾 + 箭头 + 对应键位高亮）
    const enemy = snap.enemy;
    let cueShown = false;
    let cueWeapon: 'blade' | 'shield' | null = null;
    let cueUrgent = false;
    if (snap.phase === 'playing' && enemy.state === 'windup' && enemy.attack) {
      cueShown = true;
      const dir = SWORD_ATTACK_DIRECTION[enemy.attack];
      const weapon = SWORD_ATTACK_WEAPON[enemy.attack];
      cueWeapon = weapon;
      cueUrgent = enemy.hitAt - snap.elapsed <= 0.18;
      const c = g.swordCue;
      const isBlade = weapon === 'blade';
      const tint = isBlade ? GOLD_LIGHT : CYAN;
      const border = isBlade ? 'rgba(248,189,98,0.72)' : 'rgba(143,230,255,0.72)';
      fillRR(ctx, c.x, c.y, c.w, c.h, 22, cueUrgent ? 'rgba(40,20,12,0.88)' : 'rgba(8,14,36,0.82)', border, cueUrgent ? 4 : 2.5);
      // 箭头
      ctx.save();
      ctx.shadowColor = isBlade ? 'rgba(255,190,90,0.8)' : 'rgba(120,205,255,0.8)';
      ctx.shadowBlur = 18;
      iconArrow(ctx, c.x + 62, c.y + c.h / 2, 1.35, tint, SWORD_CUE_ROTATION[dir]);
      ctx.restore();
      // 武器提示
      const wIcon = isBlade ? 'dagger' : 'shield';
      this.drawIcon(ctx, wIcon as 'dagger' | 'shield', c.x + 158, c.y + 32, 13, tint);
      text(ctx, t(isBlade ? 'swordCueBlade' : 'swordCueShield'), c.x + c.w - 24, c.y + 33, { size: 20, weight: '800', color: tint, align: 'right', maxWidth: 150 });
      text(ctx, t('swordCueSwipe'), c.x + c.w - 98, c.y + 74, { size: 23, weight: '800', color: '#eef0fa', align: 'center' });
    }

    // 硬直破绽面板：STAGGER — 1 HIT! ×1 + 剩余时间条
    if (snap.phase === 'playing' && enemy.state === 'staggered') {
      const c = g.swordCombo;
      fillRR(ctx, c.x, c.y, c.w, c.h, 22, 'rgba(46,24,10,0.9)', 'rgba(255,215,130,0.86)', 3);
      text(ctx, t('swordComboLabel'), c.x + 22, c.y + 34, { size: 22, weight: '800', color: '#ffe9bd', align: 'left', maxWidth: c.w - 92 });
      text(ctx, '×1', c.x + c.w - 24, c.y + 34, { size: 32, weight: '800', color: '#fff6df', font: FONT_SERIF, align: 'right' });
      const sBarX = c.x + 26;
      const sBarY = c.y + 62;
      const sBarW = c.w - 52;
      fillRR(ctx, sBarX, sBarY, sBarW, 12, 6, 'rgba(255,255,255,0.14)');
      const sRatio = sw.staggerTotal > 0 ? Math.max(0, Math.min(1, sw.staggerRemaining / sw.staggerTotal)) : 0;
      if (sRatio > 0.002) {
        const sg = ctx.createLinearGradient(sBarX, 0, sBarX + sBarW, 0);
        sg.addColorStop(0, '#ffe9a8');
        sg.addColorStop(1, '#ff8f4d');
        fillRR(ctx, sBarX, sBarY, Math.max(8, sBarW * sRatio), 12, 6, sg);
      }
    }

    // 底部两键：剑斗时左=短刀键区、右=盾牌键区；出招提示时高亮对应一侧
    this.drawControl(ctx, g.strike, 'strike', s.strikePressed, snap.player.thrust !== null && !cueShown, cueWeapon === 'blade' && cueUrgent, cueShown && cueWeapon === 'blade');
    this.drawControl(ctx, g.block, 'block', s.blockPressed, false, cueWeapon === 'shield' && cueUrgent, cueShown && cueWeapon === 'shield');
  }

  private drawControl(ctx: CanvasRenderingContext2D, c: UiCircle, kind: 'strike' | 'block', pressed: boolean, activePose: boolean, urgent = false, cue = false): void {
    const isBlock = kind === 'block';
    const base = isBlock ? 'rgba(18,42,72,0.82)' : 'rgba(48,38,28,0.82)';
    const border = isBlock ? 'rgba(143,230,255,0.62)' : 'rgba(248,189,98,0.62)';
    const scale = pressed ? 0.95 : 1;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.arc(0, 0, c.r, 0, Math.PI * 2);
    const grad = ctx.createRadialGradient(-c.r * 0.25, -c.r * 0.3, c.r * 0.1, 0, 0, c.r);
    grad.addColorStop(0, isBlock ? 'rgba(56,110,160,0.86)' : 'rgba(104,82,52,0.86)');
    grad.addColorStop(1, base);
    ctx.fillStyle = grad;
    ctx.fill();
    if (cue) {
      ctx.save();
      ctx.shadowColor = isBlock ? 'rgba(140,215,255,0.9)' : 'rgba(255,200,110,0.9)';
      ctx.shadowBlur = urgent ? 34 : 18;
      ctx.strokeStyle = urgent ? '#ffffff' : isBlock ? 'rgba(190,236,255,0.92)' : 'rgba(255,224,170,0.92)';
      ctx.lineWidth = urgent ? 6 : 4;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = pressed || activePose ? '#ffffff' : border;
      ctx.lineWidth = activePose ? 5 : 3;
      ctx.stroke();
    }
    if (pressed) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
    }
    this.drawIcon(ctx, isBlock ? 'shield' : 'dagger', 0, -c.r * 0.2, c.r / 3.4, isBlock ? '#d7f4ff' : '#ffe3ad');
    text(ctx, t(isBlock ? 'controlsBlock' : 'controlsStrike'), 0, c.r * 0.48, { size: Math.round(c.r * 0.28), weight: '800', color: isBlock ? '#e5f8ff' : '#fff0cf' });
    ctx.restore();
  }

  // ---------------- 结算 ----------------

  private drawResult(ctx: CanvasRenderingContext2D, s: UiState): void {
    const r = s.result!;
    const l = s.layout.result;
    const safe = s.layout.safe;
    const cx = safe.x + safe.w / 2;
    const fadeK = Math.min(1, r.age / 0.28);
    const sword = r.mode === 'swordplay';
    ctx.save();
    ctx.globalAlpha = 0.86;
    ctx.fillStyle = '#040714';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = fadeK;
    const card = l.card;
    fillRR(ctx, card.x, card.y, card.w, card.h, 30, 'rgba(9,15,36,0.9)', r.victory ? 'rgba(248,189,98,0.5)' : 'rgba(180,80,90,0.5)', 2.5);

    const eyebrow = sword
      ? r.victory
        ? t('swordVictoryEyebrow')
        : t('resultDefeatEyebrow')
      : r.victory
        ? t('resultVictoryEyebrow')
        : t('resultDefeatEyebrow');
    text(ctx, eyebrow, cx, l.eyebrowY, { size: 26, weight: '800', color: r.victory ? GOLD : RED, maxWidth: card.w - 40 });
    const title = sword
      ? t(r.victory ? 'swordVictoryTitle' : 'swordDefeatTitle')
      : t(r.victory ? 'resultVictoryTitle' : 'resultDefeatTitle');
    this.drawTitle(ctx, title, cx, l.titleY, Math.min(64, safe.w / 8), r.victory ? undefined : '#ffd0cc', card.w - 40);
    const subKey = r.lossReason === 'impaled' ? 'defeatImpaled' : r.lossReason === 'shield_broken' ? 'defeatShieldBroken' : 'defeatSliced';
    const sub = sword
      ? t(r.victory ? 'swordVictorySub' : 'swordDefeatSub')
      : r.victory
        ? t('resultVictorySub')
        : t(subKey);
    text(ctx, sub, cx, l.subY, { size: 24, color: '#ddd9cd', maxWidth: card.w - 40 });

    const sw = r.swordplay;
    const stats = sword
      ? [
          { label: t('resultParries'), value: String(sw ? sw.parries : r.blocks) },
          { label: t('resultStrikes'), value: String(sw ? sw.strikes : r.counters) },
          { label: t('resultBloodDealt'), value: `${sw ? sw.damageDealt : 0}/${sw ? sw.enemyMaxHp : SWORDPLAY_HP_TIERS[r.durationSec]}` },
        ]
      : [
          { label: t('resultBlocks'), value: String(r.blocks) },
          { label: t('resultCounters'), value: String(r.counters) },
          { label: t('resultSurvived'), value: `${(r.survivedMs / 1000).toFixed(1)}${t('resultSeconds')}` },
        ];
    stats.forEach((st, i) => {
      const sr = l.stats[i];
      fillRR(ctx, sr.x, sr.y, sr.w, sr.h, 20, 'rgba(13,22,50,0.78)', 'rgba(126,146,214,0.3)', 2);
      text(ctx, st.label, sr.x + sr.w / 2, sr.y + 28, { size: 19, weight: '700', color: MUTED, maxWidth: sr.w - 8 });
      text(ctx, st.value, sr.x + sr.w / 2, sr.y + 70, { size: i === 2 && sword ? 32 : 34, weight: '800', color: '#fff4dc', font: FONT_SERIF, maxWidth: sr.w - 8 });
    });

    // 最佳记录行：按模式分桶（中文文案对齐微信版）
    const bestSec = (r.best.survivedMs / 1000).toFixed(1);
    const bestSegments = sword
      ? [
          t('best'),
          t('modeSwordplay'),
          t(DIFF_NAME_KEY[r.difficulty]),
          `${SWORDPLAY_HP_TIERS[r.durationSec]} ${t('hpUnit')}`,
          `${t('resultParries')} ${r.best.blocks}`,
          `${t('resultStrikes')} ${r.best.counters}`,
        ]
      : [
          t('best'),
          r.mode === 'frenzy'
            ? `${t('modeFrenzyShort')} · ${t(DIFF_NAME_KEY[r.difficulty])} · ${r.durationSec}${t('resultSeconds')}`
            : `${t(DIFF_NAME_KEY[r.difficulty])} · ${r.durationSec}${t('resultSeconds')}`,
          `${t('resultBlocks')} ${r.best.blocks}`,
          `${t('resultCounters')} ${r.best.counters}`,
          `${t('resultSurvived')} ${bestSec}${t('resultSeconds')}`,
        ];
    const bestFont = `600 23px ${FONT_UI}`;
    // 按「·」分段拼行：数字与单位（1.7秒/10 滴血）不拆开，不再出现孤字「秒」
    const lines = wrapClauses(ctx, bestSegments, card.w - 48, bestFont, ' · ').slice(0, 3);
    lines.forEach((line, i) => {
      text(ctx, line, cx, l.bestY - (lines.length - 1) * 14 + i * 29, { size: 22, color: MUTED, maxWidth: card.w - 24 });
    });
    if (r.improved) {
      const badgeY = l.bestY + lines.length * 30 + 6;
      fillRR(ctx, cx - 78, badgeY, 156, 38, 19, 'rgba(248,189,98,0.18)', GOLD, 2);
      text(ctx, t('newBest'), cx, badgeY + 20, { size: 21, weight: '800', color: GOLD_LIGHT });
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
    text(ctx, t('backToTitle'), home.x + home.w / 2, home.y + home.h / 2, { size: 28, weight: '800', color: '#e9ecf7', maxWidth: home.w - 24 });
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
      const color = c.kind === 'block' ? '#bdf4ff' : c.kind === 'counter' ? '#ffe2a0' : c.kind === 'perfect' ? '#ffe6a0' : c.kind === 'slash' ? '#fff0cf' : '#ff9a94';
      const size = c.kind === 'perfect' || c.kind === 'slash' ? 48 : 42;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.font = `800 ${size}px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(4,8,20,0.86)';
      ctx.strokeText(c.text, 0, 0);
      if (c.kind === 'perfect') {
        ctx.shadowColor = 'rgba(255,190,90,0.85)';
        ctx.shadowBlur = 22;
      }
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

  private drawTitle(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, light = '#ffe3a8', maxWidth = Infinity): void {
    ctx.save();
    let fs = size;
    ctx.font = `800 ${fs}px ${FONT_SERIF}`;
    const measured = ctx.measureText(str).width;
    if (measured > maxWidth) {
      fs = Math.max(12, (fs * maxWidth) / measured);
      ctx.font = `800 ${fs}px ${FONT_SERIF}`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.72)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 5;
    const g = ctx.createLinearGradient(0, y - fs * 0.55, 0, y + fs * 0.5);
    g.addColorStop(0, light);
    g.addColorStop(0.5, '#ffcc74');
    g.addColorStop(1, '#ef9440');
    ctx.fillStyle = g;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  /** 规则卡圆徽章（对齐核心 .badge：敌人=红底长剑，应对=金/蓝底匕首或盾牌）。 */
  private drawBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, side: 'enemy' | 'hero', kind: 'chop' | 'thrust' | 'strike' | 'block'): void {
    const enemy = side === 'enemy';
    const palette = enemy
      ? { ring: 'rgba(255,110,135,0.48)', fill: 'rgba(58,14,26,0.92)', hi: 'rgba(255,100,130,0.24)', color: '#ff9aac' }
      : kind === 'block'
        ? { ring: 'rgba(160,222,255,0.48)', fill: 'rgba(10,26,44,0.92)', hi: 'rgba(150,220,255,0.22)', color: '#c9efff' }
        : { ring: 'rgba(255,196,110,0.48)', fill: 'rgba(40,22,12,0.92)', hi: 'rgba(255,190,100,0.22)', color: '#ffe0a8' };
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = palette.fill;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - r * 0.22, cy - r * 0.26, r * 0.6, 0, Math.PI * 2);
    ctx.fillStyle = palette.hi;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = palette.ring;
    ctx.lineWidth = Math.max(1.8, r * 0.11);
    ctx.stroke();
    ctx.restore();
    const s = r * 0.95;
    if (enemy) {
      // 竖劈 = 剑尖朝下（180°）；刺击 = 横剑（90°），与核心徽章一致
      this.drawIcon(ctx, 'sword', cx, cy, s, palette.color, kind === 'thrust' ? 90 : 180);
    } else {
      this.drawIcon(ctx, kind === 'block' ? 'shield' : 'dagger', cx, cy, s, palette.color);
    }
  }

  private drawIcon(ctx: CanvasRenderingContext2D, name: 'dagger' | 'shield' | 'sword' | 'moon', x: number, y: number, s: number, color: string, rotationDeg = 0): void {
    if (name === 'dagger') iconDagger(ctx, x, y, s / 32, color);
    else if (name === 'shield') iconShield(ctx, x, y, s / 32, color);
    else if (name === 'moon') iconMoon(ctx, x, y, s / 32, color);
    else {
      // 长剑（对齐核心 ico-sword）：长直剑身 + 弧形护手，与匕首明显区分
      ctx.save();
      ctx.translate(x, y);
      if (rotationDeg) ctx.rotate((rotationDeg * Math.PI) / 180);
      ctx.scale(s / 32, s / 32);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(8, -18);
      ctx.lineTo(6, 3);
      ctx.lineTo(-6, 3);
      ctx.lineTo(-8, -18);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(4.2, -16);
      ctx.lineTo(3, 1);
      ctx.lineTo(0, 1);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-18, 3);
      ctx.quadraticCurveTo(0, 10.5, 18, 3);
      ctx.lineTo(17, 8.5);
      ctx.quadraticCurveTo(0, 16, -17, 8.5);
      ctx.closePath();
      ctx.fill();
      rr(ctx, -3.2, 15, 6.4, 12, 2.4);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 30, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
