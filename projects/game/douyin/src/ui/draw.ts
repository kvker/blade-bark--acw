/** 抖音小站 Canvas HUD：所有菜单、HUD、结算、反馈都画在固定 720×1560 离屏 CanvasTexture 上。 */
import * as THREE from 'three';
import type { GameSnapshot, LossReason, Outcome, Phase } from '../../../src/game/types';
import type { DifficultyId, DurationSec } from '../../../src/game/difficulty';
import type { BestRecord } from '../platform/archive';
import type { UiCircle, UiLayout, UiRect } from './layout';

export interface Callout {
  kind: 'block' | 'counter' | 'hit';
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
  age: number;
}

export interface UiState {
  scene: 'feed' | 'detail';
  phase: Phase;
  layout: UiLayout;
  difficulty: DifficultyId;
  durationSec: DurationSec;
  snapshot: GameSnapshot;
  feedStage: 0 | 1;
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
const FONT_SERIF = 'Georgia, "Times New Roman", serif';
const FONT_UI = '"Helvetica Neue", Arial, sans-serif';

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

function wrapLines(ctx: CanvasRenderingContext2D, str: string, maxWidth: number): string[] {
  const words = str.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    ctx.font = `600 26px ${FONT_UI}`;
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
      ? `${s.result.victory}:${s.result.blocks}:${s.result.counters}:${s.result.survivedMs.toFixed(0)}:${s.result.improved}:${Math.min(1, Math.round(s.result.age * 12))}`
      : '';
    const progress = snap.duration > 0 ? Math.round((Math.max(0, snap.remaining) / snap.duration) * 100) : 0;
    return [
      s.scene,
      s.phase,
      s.difficulty,
      s.durationSec,
      s.feedStage,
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
    if (s.scene === 'feed') this.drawFeed(ctx, s);
    else if (s.phase === 'menu' || s.snapshot.phase === 'menu') this.drawMenu(ctx, s);
    else if (s.resultVisible && s.result) this.drawResult(ctx, s);
    else if (s.snapshot.phase === 'result') {
      // 胜负已定、结算卡片出现前的短暂定格
      ctx.fillStyle = 'rgba(4,7,20,0.28)';
      ctx.fillRect(0, 0, W, H);
    } else this.drawGameplay(ctx, s);
    this.drawCallouts(ctx, s);
    this.drawFx(ctx, s);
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
    drawVignette(ctx, 0.62);

    // 安全区内加深色柔和面板，保证标题与互动按钮清晰
    const panel = ctx.createLinearGradient(0, safe.y, 0, safe.y + safe.h);
    panel.addColorStop(0, 'rgba(5,10,26,0.5)');
    panel.addColorStop(0.45, 'rgba(5,10,26,0.34)');
    panel.addColorStop(1, 'rgba(5,10,26,0.6)');
    fillRR(ctx, safe.x - 4, safe.y, safe.w + 8, safe.h, 28, panel);

    text(ctx, 'A DUEL UNDER THE BLOOD MOON', cx, l.eyebrowY, { size: 26, weight: '600', color: GOLD, shadow: true });
    this.drawTitle(ctx, 'BLADE & BARK', cx, l.titleY, Math.min(62, safe.w / 8.6));
    text(ctx, 'Read the wind-up. Answer in kind.', cx, l.descY, { size: 26, color: '#e6e2d6', shadow: true });

    const blockTurn = s.feedStage === 0;
    fillRR(ctx, safe.x + 10, l.statusY - 28, safe.w - 20, 56, 28, 'rgba(8,14,36,0.8)', 'rgba(128,150,220,0.38)', 2);
    text(ctx, blockTurn ? 'THRUST INCOMING' : 'CLEAVE INCOMING', cx, l.statusY, {
      size: 26,
      weight: '700',
      color: blockTurn ? CYAN : GOLD_LIGHT,
    });

    // 当前互动按钮：单次点按产生即时反馈（平台主按钮由宿主提供，不在此处绘制）
    const tap = l.tap;
    const border = blockTurn ? 'rgba(143,230,255,0.72)' : 'rgba(248,189,98,0.8)';
    const grad = ctx.createLinearGradient(0, tap.y, 0, tap.y + tap.h);
    grad.addColorStop(0, 'rgba(16,28,60,0.92)');
    grad.addColorStop(1, 'rgba(7,13,32,0.94)');
    fillRR(ctx, tap.x, tap.y, tap.w, tap.h, 26, grad, border, 3);
    this.drawIcon(ctx, blockTurn ? 'shield' : 'dagger', tap.x + 78, tap.y + tap.h / 2, 26, blockTurn ? CYAN : GOLD_LIGHT);
    text(ctx, blockTurn ? 'TAP TO BLOCK' : 'TAP TO STRIKE', tap.x + tap.w / 2 + 28, tap.y + tap.h / 2 - 10, {
      size: 36,
      weight: '800',
      color: blockTurn ? '#e8fbff' : '#fff2d6',
    });
    text(ctx, blockTurn ? 'Raise the shield' : 'Counter during the wind-up', tap.x + tap.w / 2 + 28, tap.y + tap.h / 2 + 27, {
      size: 22,
      color: MUTED,
    });

    text(ctx, 'Full duel inside: Easy · Normal · Hard · Hell', cx, l.footerY, { size: 22, color: 'rgba(190,204,238,0.86)' });
  }

  // ---------------- 菜单 ----------------

  private drawMenu(ctx: CanvasRenderingContext2D, s: UiState): void {
    const m = s.layout.menu;
    const safe = s.layout.safe;
    const cx = safe.x + safe.w / 2;
    const panel = ctx.createLinearGradient(0, safe.y, 0, safe.y + safe.h);
    panel.addColorStop(0, 'rgba(5,10,26,0.52)');
    panel.addColorStop(0.5, 'rgba(5,10,26,0.36)');
    panel.addColorStop(1, 'rgba(5,10,26,0.6)');
    fillRR(ctx, safe.x - 4, safe.y, safe.w + 8, safe.h, 28, panel);

    text(ctx, 'A DUEL UNDER THE BLOOD MOON', cx, m.eyebrowY, { size: 26, color: GOLD, weight: '600', shadow: true });
    this.drawTitle(ctx, 'BLADE & BARK', cx, m.titleY, Math.min(72, safe.w / 7.7));
    text(ctx, 'Read the wind-up. Answer in kind.', cx, m.descY, { size: 25, color: '#ece8dc', shadow: true });

    // 两招规则卡
    const cards = [
      { rect: m.cards[0], a: 'dagger', b: 'shield', title: 'THRUST', sub: 'Hold Shield' },
      { rect: m.cards[1], a: 'sword', b: 'dagger', title: 'CLEAVE', sub: 'Tap Dagger' },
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

    // 难度
    text(ctx, 'DIFFICULTY', cx, m.diffLabelY, { size: 26, weight: '700', color: MUTED });
    const diffs: Array<{ id: DifficultyId; label: string; sub: string }> = [
      { id: 'easy', label: 'EASY', sub: '×2 SLOW' },
      { id: 'normal', label: 'NORMAL', sub: 'STANDARD' },
      { id: 'hard', label: 'HARD', sub: '×0.75 FAST' },
      { id: 'hell', label: 'HELL', sub: '×0.5 FRENZY' },
    ];
    diffs.forEach((d, i) => {
      const r = m.diffButtons[i];
      const active = d.id === s.difficulty;
      const fill = active ? 'rgba(54,42,18,0.88)' : 'rgba(12,20,48,0.78)';
      const stroke = active ? GOLD : 'rgba(126,146,214,0.3)';
      fillRR(ctx, r.x, r.y, r.w, r.h, 18, fill, stroke, active ? 3.5 : 2);
      text(ctx, d.label, r.x + r.w / 2, r.y + r.h * 0.38, { size: 27, weight: '800', color: active ? '#fff3d0' : '#e8e8ee' });
      text(ctx, d.sub, r.x + r.w / 2, r.y + r.h * 0.72, { size: 18, weight: '600', color: active ? GOLD_LIGHT : '#8f9bc0' });
      if (active) fillRR(ctx, r.x + r.w * 0.32, r.y + r.h - 10, r.w * 0.36, 4, 2, GOLD);
    });

    // 时长
    text(ctx, 'ROUND TIME', cx, m.timeLabelY, { size: 26, weight: '700', color: MUTED });
    const times: Array<{ sec: DurationSec; label: string; sub: string }> = [
      { sec: 30, label: '30s', sub: '0:30' },
      { sec: 60, label: '60s', sub: '1:00' },
      { sec: 120, label: '120s', sub: '2:00' },
      { sec: 300, label: '300s', sub: '5:00' },
    ];
    times.forEach((t, i) => {
      const r = m.timeButtons[i];
      const active = t.sec === s.durationSec;
      const fill = active ? 'rgba(16,44,62,0.9)' : 'rgba(12,20,48,0.78)';
      const stroke = active ? CYAN : 'rgba(126,146,214,0.3)';
      fillRR(ctx, r.x, r.y, r.w, r.h, 18, fill, stroke, active ? 3.5 : 2);
      text(ctx, t.label, r.x + r.w / 2, r.y + r.h * 0.38, { size: 28, weight: '800', color: active ? '#eefcff' : '#e8e8ee' });
      text(ctx, t.sub, r.x + r.w / 2, r.y + r.h * 0.72, { size: 18, weight: '600', color: active ? CYAN : '#8f9bc0' });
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
    text(ctx, 'BEGIN THE VIGIL', cx - 14, start.y + start.h / 2 - 1, { size: 34, weight: '800', color: '#1b1409' });
    iconArrow(ctx, start.x + start.w - 64, start.y + start.h / 2, 0.85, '#1b1409');

    text(ctx, '●  One hit ends it all — survive the round.', cx, m.footerY, { size: 22, color: '#d4d7e6' });
  }

  // ---------------- 对局 ----------------

  private drawGameplay(ctx: CanvasRenderingContext2D, s: UiState): void {
    const g = s.layout.gameplay;
    const safe = s.layout.safe;
    const snap = s.snapshot;
    const cx = safe.x + safe.w / 2;
    if (snap.phase === 'countdown') {
      drawVignette(ctx, 0.36);
      const total = Math.max(0.1, s.snapshot.duration > 0 ? 1.5 : 1.5);
      const remaining = Math.max(0, 1.5 - snap.phaseTime);
      const k = Math.max(0, Math.min(1, 1 - (remaining % 0.5) / 0.5));
      const scale = 0.78 + 0.28 * Math.sin(Math.min(1, k) * Math.PI * 0.9);
      ctx.save();
      ctx.translate(cx, safe.y + safe.h * 0.42);
      ctx.scale(scale, scale);
      text(ctx, String(s.countdownNumber), 0, 0, { size: 176, weight: '800', font: FONT_SERIF, color: GOLD_LIGHT, shadow: true });
      ctx.restore();
      void total;
      return;
    }
    drawVignette(ctx, 0.36);

    // 对局顶部 HUD
    const urgent = snap.phase === 'playing' && snap.remaining <= 5;
    fillRR(ctx, g.timer.x, g.timer.y, g.timer.w, g.timer.h, 28, 'rgba(7,13,34,0.82)', 'rgba(126,146,214,0.34)', 2);
    iconMoon(ctx, g.timer.x + 46, g.timer.y + 35, 0.46, GOLD);
    const seconds = Math.max(0, Math.ceil(Math.max(0, snap.remaining) - 0.0001));
    text(ctx, String(seconds), cx - 6, g.timer.y + 34, { size: 45, weight: '800', color: urgent ? '#ffb3ad' : '#fff5df', font: FONT_SERIF });
    text(ctx, 's', cx + 44, g.timer.y + 42, { size: 22, color: MUTED });
    // 进度条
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
    const diffNames: Record<DifficultyId, string> = { easy: 'EASY', normal: 'NORMAL', hard: 'HARD', hell: 'HELL' };
    const chips = [
      { icon: 'shield', label: `BLOCKS ${snap.score.blocks}`, color: CYAN },
      { icon: 'dagger', label: `COUNTERS ${snap.score.counters}`, color: GOLD_LIGHT },
    ] as const;
    chips.forEach((chip, i) => {
      const r = g.chips[i];
      fillRR(ctx, r.x, r.y, r.w, r.h, 18, 'rgba(8,14,36,0.78)', 'rgba(126,146,214,0.3)', 2);
      this.drawIcon(ctx, chip.icon, r.x + 24, r.y + r.h / 2, 11, chip.color);
      text(ctx, chip.label, r.x + 42, r.y + r.h / 2, { size: 20, weight: '700', color: '#f2f0e8', align: 'left' });
    });
    const diffChip = g.chips[2];
    fillRR(ctx, diffChip.x, diffChip.y, diffChip.w, diffChip.h, 18, 'rgba(8,14,36,0.78)', 'rgba(126,146,214,0.3)', 2);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(diffChip.x + 22, diffChip.y + diffChip.h / 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, diffNames[s.difficulty], diffChip.x + diffChip.w / 2 + 10, diffChip.y + diffChip.h / 2, { size: 22, weight: '700', color: '#f2f0e8' });

    // 操作提示
    const hintAlpha = Math.max(0.18, 1 - Math.max(0, s.hintAge - 5.5) * 0.6);
    fillRR(ctx, g.hint.x, g.hint.y, g.hint.w, g.hint.h, g.hint.h / 2, `rgba(7,13,34,${0.64 * hintAlpha})`, `rgba(126,146,214,${0.24 * hintAlpha})`, 1.5);
    text(ctx, 'THRUST → BLOCK  ·  CLEAVE → STRIKE', cx, g.hint.y + g.hint.h / 2, { size: 22, color: '#dbe1f4', alpha: hintAlpha });

    // 底部左右触控按钮：画出与命中同一套圆
    this.drawControl(ctx, g.strike, 'strike', s.strikePressed, snap.player.thrust !== null);
    this.drawControl(ctx, g.block, 'block', s.blockPressed || snap.player.blocking, false);

    // GO! 提示
    if (s.countdownGo) {
      const alpha = Math.max(0, 1 - s.goAge / 0.72);
      text(ctx, 'GO!', cx, safe.y + safe.h * 0.42, { size: 132, weight: '800', font: FONT_SERIF, color: '#ffe2a0', alpha, shadow: true });
    }
  }

  private drawControl(ctx: CanvasRenderingContext2D, c: UiCircle, kind: 'strike' | 'block', pressed: boolean, activePose: boolean): void {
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
    ctx.strokeStyle = pressed || activePose ? '#ffffff' : border;
    ctx.lineWidth = activePose ? 5 : 3;
    ctx.stroke();
    if (pressed) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
    }
    this.drawIcon(ctx, isBlock ? 'shield' : 'dagger', 0, -c.r * 0.2, c.r / 3.4, isBlock ? '#d7f4ff' : '#ffe3ad');
    text(ctx, isBlock ? 'BLOCK' : 'STRIKE', 0, c.r * 0.48, { size: Math.round(c.r * 0.28), weight: '800', color: isBlock ? '#e5f8ff' : '#fff0cf' });
    ctx.restore();
  }

  // ---------------- 结算 ----------------

  private drawResult(ctx: CanvasRenderingContext2D, s: UiState): void {
    const r = s.result!;
    const l = s.layout.result;
    const safe = s.layout.safe;
    const cx = safe.x + safe.w / 2;
    const t = Math.min(1, r.age / 0.28);
    ctx.save();
    ctx.globalAlpha = 0.86;
    ctx.fillStyle = '#040714';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = t;
    const card = l.card;
    fillRR(ctx, card.x, card.y, card.w, card.h, 30, 'rgba(9,15,36,0.9)', r.victory ? 'rgba(248,189,98,0.5)' : 'rgba(180,80,90,0.5)', 2.5);

    text(ctx, r.victory ? 'THE BLOOD MOON FADES' : 'THE NIGHT CLAIMS YOU', cx, l.eyebrowY, { size: 27, weight: '800', color: r.victory ? GOLD : RED });
    this.drawTitle(ctx, r.victory ? 'VIGIL KEPT' : 'DEFEATED', cx, l.titleY, Math.min(64, safe.w / 8), r.victory ? undefined : '#ffd0cc');
    const sub = r.victory
      ? 'You outlasted the blood moon.'
      : r.lossReason === 'impaled'
        ? 'Impaled by the thrust.'
        : r.lossReason === 'shield_broken'
          ? 'Your shield shattered.'
          : 'Cleaved in two.';
    text(ctx, sub, cx, l.subY, { size: 25, color: '#ddd9cd' });

    const stats = [
      { label: 'BLOCKS', value: String(r.blocks) },
      { label: 'COUNTERS', value: String(r.counters) },
      { label: 'SURVIVED', value: `${(r.survivedMs / 1000).toFixed(1)}s` },
    ];
    stats.forEach((st, i) => {
      const sr = l.stats[i];
      fillRR(ctx, sr.x, sr.y, sr.w, sr.h, 20, 'rgba(13,22,50,0.78)', 'rgba(126,146,214,0.3)', 2);
      text(ctx, st.label, sr.x + sr.w / 2, sr.y + 30, { size: 22, weight: '700', color: MUTED });
      text(ctx, st.value, sr.x + sr.w / 2, sr.y + 72, { size: 38, weight: '800', color: '#fff4dc', font: FONT_SERIF });
    });

    const diffNames: Record<DifficultyId, string> = { easy: 'EASY', normal: 'NORMAL', hard: 'HARD', hell: 'HELL' };
    const bestSec = (r.best.survivedMs / 1000).toFixed(1);
    const bestLine = `PERSONAL BEST · ${diffNames[r.difficulty]} · ${r.durationSec}s · BLOCKS ${r.best.blocks} · COUNTERS ${r.best.counters} · ${bestSec}s`;
    ctx.font = `600 24px ${FONT_UI}`;
    const lines = wrapLines(ctx, bestLine, card.w - 60);
    lines.slice(0, 2).forEach((line, i) => {
      text(ctx, line, cx, l.bestY + i * 32, { size: 24, color: MUTED });
    });
    if (r.improved) {
      fillRR(ctx, cx - 72, l.bestY + lines.slice(0, 2).length * 32 + 10, 144, 36, 18, 'rgba(248,189,98,0.18)', GOLD, 2);
      text(ctx, 'NEW BEST', cx, l.bestY + lines.slice(0, 2).length * 32 + 28, { size: 22, weight: '800', color: GOLD_LIGHT });
    }

    // 按钮
    const retry = l.retry;
    const home = l.home;
    const retryGrad = ctx.createLinearGradient(0, retry.y, 0, retry.y + retry.h);
    retryGrad.addColorStop(0, '#ffd98c');
    retryGrad.addColorStop(1, '#ff9e3d');
    fillRR(ctx, retry.x, retry.y, retry.w, retry.h, retry.h / 2, retryGrad, 'rgba(255,242,204,0.6)', 2);
    text(ctx, 'PLAY AGAIN', retry.x + retry.w / 2, retry.y + retry.h / 2, { size: 30, weight: '800', color: '#1b1409' });
    fillRR(ctx, home.x, home.y, home.w, home.h, home.h / 2, 'rgba(12,20,48,0.86)', 'rgba(126,146,214,0.42)', 2);
    text(ctx, 'MAIN MENU', home.x + home.w / 2, home.y + home.h / 2, { size: 30, weight: '800', color: '#e9ecf7' });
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
      const color = c.kind === 'block' ? '#bdf4ff' : c.kind === 'counter' ? '#ffe2a0' : '#ff9a94';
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
      // 竖劈剑：简单直剑 + 护手，风格与匕首相近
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
